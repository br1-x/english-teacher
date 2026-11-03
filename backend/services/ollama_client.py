"""
LLM (Ollama, Groq yoki Mistral API) bilan ishlash uchun async klient.

Nega `/api/chat` va `/api/generate` ikkalasi ham?
  - `/api/chat`  — ko'p bosqichli suhbat uchun (rollar: system/user/assistant).
                   Bizning repetitor shu orqali ishlaydi, chunki u o'quvchi
                   tarixini eslab qolishi kerak.
  - `/api/generate` — bitta yakka so'rov (masalan, matnni qayta ishlash).
                   Sizning talabingizda ko'rsatilgan, shuning uchun qoldirdik.

Streaming formati:
  - Ollama: NDJSON (har bir qatorda bitta JSON obyekt)
  - Groq/Mistral (OpenAI-compatible): Server-Sent Events (`data: {...}`)
"""

from __future__ import annotations

import json
import logging
from collections.abc import AsyncIterator
from typing import Any

import httpx

from config import settings

logger = logging.getLogger(__name__)


class OllamaError(RuntimeError):
    """LLM (Ollama, Groq yoki Mistral) bilan aloqada yuz bergan xatolik."""


class OllamaClient:
    """Ollama, Groq va Mistral API serveriga async klient."""

    def __init__(self, base_url: str | None = None, timeout: float | None = None) -> None:
        self.base_url = (base_url or settings.ollama_base_url).rstrip("/")
        self.timeout = timeout or settings.ollama_timeout

    @property
    def is_groq(self) -> bool:
        return settings.llm_provider.lower() == "groq"

    @property
    def is_remote(self) -> bool:
        """API kaliti yo'q bo'lsa ham tanlangan provayder o'zgarmaydi."""
        return settings.llm_provider.lower() in {"groq", "mistral"}

    @property
    def provider_label(self) -> str:
        return "Mistral" if settings.llm_provider.lower() == "mistral" else "Groq"

    @property
    def api_base_url(self) -> str:
        url = settings.mistral_base_url if settings.llm_provider.lower() == "mistral" else settings.groq_base_url
        return url.rstrip("/")

    def _api_headers(self) -> dict[str, str]:
        key = settings.mistral_api_key if settings.llm_provider.lower() == "mistral" else settings.groq_api_key
        if not key.strip():
            variable = "MISTRAL_API_KEY" if settings.llm_provider.lower() == "mistral" else "GROQ_API_KEY"
            raise OllamaError(f"{self.provider_label}: {variable} kiritilmagan. .env faylida sozlang.")
        return {"Authorization": f"Bearer {key.strip()}", "Content-Type": "application/json"}

    def _api_error(self, response: httpx.Response, body: str) -> str:
        if response.status_code == 429:
            wait = response.headers.get("retry-after")
            retry = f" {wait} soniyadan keyin qayta urinib ko'ring." if wait and wait.isdigit() else " Birozdan keyin qayta urinib ko'ring yoki hisob limitini tekshiring."
            return f"{self.provider_label} API limiti tugadi (429)." + retry
        return f"{self.provider_label} API {response.status_code}: {body[:400]}"

    # ------------------------------------------------------------------ Utils
    def _timeout(self) -> httpx.Timeout:
        """
        Sekin model uchun to'g'ri timeout taqsimoti:
          - connect: tez
          - read:    saxiy (7B lokal model CPU'da 1 daqiqagacha o'ylashi mumkin)
        """
        return httpx.Timeout(
            connect=10.0,
            read=self.timeout,
            write=30.0,
            pool=10.0,
        )

    @staticmethod
    def _options(
        temperature: float | None = None,
        num_ctx: int | None = None,
        num_predict: int | None = None,
        top_p: float | None = None,
        stop: list[str] | None = None,
    ) -> dict[str, Any]:
        """Ollama `options` blokini yig'adi (None qiymatlar tashlanadi)."""
        raw = {
            "temperature": temperature if temperature is not None else settings.ollama_temperature,
            "num_ctx": num_ctx or settings.ollama_num_ctx,
            "num_predict": num_predict,
            "top_p": top_p,
            "stop": stop,
        }
        return {k: v for k, v in raw.items() if v is not None}

    # ----------------------------------------------------------------- Health
    async def health(self) -> dict[str, Any]:
        """
        Server tirikmi va kerakli model bormi — tekshiradi.
        Mistral, Groq yoki Ollama holatini qaytaradi.
        Xato tashlamaydi, natijani har doim qaytaradi (UI uchun qulay).
        """
        if self.is_remote:
            result: dict[str, Any] = {
                "reachable": False,
                "provider": settings.llm_provider.lower(),
                "model": settings.active_model,
                "model_available": False,
                "available_models": [],
                "error": None,
            }
            try:
                async with httpx.AsyncClient(timeout=httpx.Timeout(10.0)) as client:
                    resp = await client.get(
                        f"{self.api_base_url}/models",
                        headers=self._api_headers(),
                    )
                    resp.raise_for_status()
                    models_data = resp.json().get("data", [])
                    names = [m.get("id", "") for m in models_data]
                    result["reachable"] = True
                    result["available_models"] = names
                    result["model_available"] = settings.active_model in names
            except Exception as exc:
                logger.warning("%s API ga ulanib bo'lmadi: %s", self.provider_label, exc)
                result["error"] = f"{type(exc).__name__}: {exc}"
            return result

        result = {
            "reachable": False,
            "provider": "ollama",
            "model": settings.active_model,
            "model_available": False,
            "available_models": [],
            "error": None,
        }
        try:
            async with httpx.AsyncClient(timeout=self._timeout()) as client:
                resp = await client.get(f"{self.base_url}/api/tags")
                resp.raise_for_status()
                tags = resp.json().get("models", [])
        except Exception as exc:
            logger.warning("Ollama'ga ulanib bo'lmadi: %s", exc)
            result["error"] = f"{type(exc).__name__}: {exc}"
            return result

        names = [m.get("name", "") for m in tags]
        result["reachable"] = True
        result["available_models"] = names
        wanted = settings.ollama_model
        result["model_available"] = any(
            n == wanted or n.split(":")[0] == wanted.split(":")[0] for n in names
        )
        return result

    async def list_models(self) -> list[dict[str, Any]]:
        """Mavjud modellar ro'yxati (nom, hajm, o'zgartirilgan sana)."""
        if self.is_remote:
            try:
                async with httpx.AsyncClient(timeout=httpx.Timeout(10.0)) as client:
                    resp = await client.get(
                        f"{self.api_base_url}/models",
                        headers=self._api_headers(),
                    )
                    resp.raise_for_status()
                    return resp.json().get("data", [])
            except Exception as exc:
                logger.warning("%s modellarini olib bo'lmadi: %s", self.provider_label, exc)
                return []

        async with httpx.AsyncClient(timeout=self._timeout()) as client:
            resp = await client.get(f"{self.base_url}/api/tags")
            resp.raise_for_status()
            return resp.json().get("models", [])

    # ------------------------------------------------------------------- Pull
    async def pull_model(self, name: str | None = None) -> AsyncIterator[dict[str, Any]]:
        """
        Modelni yuklab oladi va jarayonni bosqichma-bosqich qaytaradi.
        Bulut provayderlari uchun bu shart emas, model allaqachon tayyor.
        """
        if self.is_remote:
            yield {
                "status": f"{self.provider_label} bulut modeli tayyor ({settings.active_model})",
                "completed": 1,
                "total": 1,
            }
            return

        model = name or settings.ollama_model
        payload = {"name": model, "stream": True}
        # Yuklab olish uzoq davom etadi — read timeout'ni o'chiramiz.
        pull_timeout = httpx.Timeout(connect=10.0, read=None, write=30.0, pool=10.0)
        async with httpx.AsyncClient(timeout=pull_timeout) as client:
            async with client.stream(
                "POST", f"{self.base_url}/api/pull", json=payload
            ) as resp:
                resp.raise_for_status()
                async for line in resp.aiter_lines():
                    if line.strip():
                        yield json.loads(line)

    # --------------------------------------------------------------- Chat API
    async def chat_stream(
        self,
        messages: list[dict[str, str]],
        *,
        temperature: float | None = None,
        num_predict: int | None = None,
        stop: list[str] | None = None,
    ) -> AsyncIterator[str]:
        """
        Suhbatni oqim (stream) sifatida yuritadi va FAQAT matn bo'laklarini
        qaytaradi. Bu — asosiy repetitor yo'li: foydalanuvchi so'zlar
        yozilayotganini real vaqtda ko'radi.
        """
        if self.is_remote:
            payload: dict[str, Any] = {
                "model": settings.active_model,
                "messages": messages,
                "stream": True,
                "temperature": temperature if temperature is not None else settings.ollama_temperature,
            }
            if num_predict is not None:
                payload["max_tokens"] = num_predict
            if stop:
                payload["stop"] = stop

            try:
                timeout = httpx.Timeout(connect=10.0, read=90.0, write=15.0, pool=10.0)
                async with httpx.AsyncClient(timeout=timeout) as client:
                    async with client.stream(
                        "POST",
                        f"{self.api_base_url}/chat/completions",
                        json=payload,
                        headers=self._api_headers(),
                    ) as resp:
                        if resp.status_code >= 400:
                            body = (await resp.aread()).decode("utf-8", "replace")
                            raise OllamaError(self._api_error(resp, body))
                        async for line in resp.aiter_lines():
                            line = line.strip()
                            if not line or not line.startswith("data:"):
                                continue
                            if line[5:].strip() == "[DONE]":
                                break
                            try:
                                chunk = json.loads(line[5:].strip())
                                if chunk.get("error"):
                                    raise OllamaError(f"{self.provider_label} oqim xatosi: {chunk['error']}")
                                choices = chunk.get("choices", [])
                                if choices:
                                    delta = choices[0].get("delta", {})
                                    piece = delta.get("content", "")
                                    if piece:
                                        yield piece
                            except json.JSONDecodeError:
                                continue
            except httpx.RequestError as exc:
                raise OllamaError(f"{self.provider_label} API bilan aloqa uzildi: {exc}") from exc
            return

        payload = {
            "model": settings.ollama_model,
            "messages": messages,
            "stream": True,
            "keep_alive": settings.ollama_keep_alive,
            "options": self._options(
                temperature=temperature, num_predict=num_predict, stop=stop
            ),
        }

        try:
            async with httpx.AsyncClient(timeout=self._timeout()) as client:
                async with client.stream(
                    "POST", f"{self.base_url}/api/chat", json=payload
                ) as resp:
                    if resp.status_code >= 400:
                        body = (await resp.aread()).decode("utf-8", "replace")
                        raise OllamaError(
                            f"Ollama {resp.status_code}: {body[:400]}"
                        )
                    async for line in resp.aiter_lines():
                        if not line.strip():
                            continue
                        chunk = json.loads(line)
                        if err := chunk.get("error"):
                            raise OllamaError(str(err))
                        piece = chunk.get("message", {}).get("content", "")
                        if piece:
                            yield piece
                        if chunk.get("done"):
                            break
        except httpx.RequestError as exc:
            raise OllamaError(
                f"Ollama serveriga ulanib bo'lmadi ({self.base_url}). "
                f"Server ishlayaptimi? Xato: {exc}"
            ) from exc

    async def chat(
        self,
        messages: list[dict[str, str]],
        *,
        temperature: float | None = None,
        num_predict: int | None = None,
        stop: list[str] | None = None,
    ) -> str:
        """Oqimsiz (blocking) suhbat — to'liq javobni bir yo'la qaytaradi.

        Test generatsiyasi va javoblarni tekshirish uchun ishlatiladi:
        u yerda JSON butun bo'lishi shart, bo'lak-bo'lak kerak emas.
        """
        if self.is_remote:
            payload: dict[str, Any] = {
                "model": settings.active_model,
                "messages": messages,
                "stream": False,
                "temperature": temperature if temperature is not None else settings.ollama_temperature,
            }
            if num_predict is not None:
                payload["max_tokens"] = num_predict
            if stop:
                payload["stop"] = stop

            try:
                timeout = httpx.Timeout(connect=10.0, read=90.0, write=15.0, pool=10.0)
                async with httpx.AsyncClient(timeout=timeout) as client:
                    resp = await client.post(
                        f"{self.api_base_url}/chat/completions",
                        json=payload,
                        headers=self._api_headers(),
                    )
                    if resp.status_code >= 400:
                        raise OllamaError(self._api_error(resp, resp.text))
                    data = resp.json()
                    choices = data.get("choices", [])
                    if not choices:
                        return ""
                    return choices[0].get("message", {}).get("content", "")
            except httpx.RequestError as exc:
                raise OllamaError(f"{self.provider_label} API ga ulanib bo'lmadi: {exc}") from exc

        payload = {
            "model": settings.ollama_model,
            "messages": messages,
            "stream": False,
            "keep_alive": settings.ollama_keep_alive,
            "options": self._options(
                temperature=temperature, num_predict=num_predict, stop=stop
            ),
        }
        try:
            async with httpx.AsyncClient(timeout=self._timeout()) as client:
                resp = await client.post(f"{self.base_url}/api/chat", json=payload)
                if resp.status_code >= 400:
                    raise OllamaError(f"Ollama {resp.status_code}: {resp.text[:400]}")
                data = resp.json()
                if err := data.get("error"):
                    raise OllamaError(str(err))
                return data.get("message", {}).get("content", "")
        except httpx.RequestError as exc:
            raise OllamaError(
                f"Ollama serveriga ulanib bo'lmadi ({self.base_url}): {exc}"
            ) from exc

    # ----------------------------------------------------------- Generate API
    async def generate(
        self,
        prompt: str,
        *,
        system: str | None = None,
        temperature: float | None = None,
        num_predict: int | None = None,
        stop: list[str] | None = None,
    ) -> str:
        """Yakka so'rov (`/api/generate`) — tarixsiz, bir martalik vazifalar."""
        if self.is_remote:
            messages: list[dict[str, str]] = []
            if system:
                messages.append({"role": "system", "content": system})
            messages.append({"role": "user", "content": prompt})
            return await self.chat(
                messages,
                temperature=temperature,
                num_predict=num_predict,
                stop=stop,
            )

        payload: dict[str, Any] = {
            "model": settings.ollama_model,
            "prompt": prompt,
            "stream": False,
            "keep_alive": settings.ollama_keep_alive,
            "options": self._options(
                temperature=temperature, num_predict=num_predict, stop=stop
            ),
        }
        if system:
            payload["system"] = system

        try:
            async with httpx.AsyncClient(timeout=self._timeout()) as client:
                resp = await client.post(f"{self.base_url}/api/generate", json=payload)
                if resp.status_code >= 400:
                    raise OllamaError(f"Ollama {resp.status_code}: {resp.text[:400]}")
                return resp.json().get("response", "")
        except httpx.RequestError as exc:
            raise OllamaError(
                f"Ollama serveriga ulanib bo'lmadi ({self.base_url}): {exc}"
            ) from exc


# Yagona umumiy nusxa — har bir so'rovda yangi klient yaratmaslik uchun.
ollama = OllamaClient()
