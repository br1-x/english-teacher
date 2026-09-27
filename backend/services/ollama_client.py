"""
Ollama REST API bilan ishlash uchun async klient.

Nega `/api/chat` va `/api/generate` ikkalasi ham?
  - `/api/chat`  — ko'p bosqichli suhbat uchun (rollar: system/user/assistant).
                   Bizning repetitor shu orqali ishlaydi, chunki u o'quvchi
                   tarixini eslab qolishi kerak.
  - `/api/generate` — bitta yakka so'rov (masalan, matnni qayta ishlash).
                   Sizning talabingizda ko'rsatilgan, shuning uchun qoldirdik.

Ollama streaming formati — NDJSON (har bir qatorda bitta JSON obyekt):
    {"message":{"role":"assistant","content":"Sa"},"done":false}
    {"message":{"role":"assistant","content":"lom"},"done":false}
    {"message":{"role":"assistant","content":""},"done":true, ...}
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
    """Ollama bilan aloqada yuz bergan xatolik."""


class OllamaClient:
    """Ollama serveriga yupqa, async o'ram (wrapper)."""

    def __init__(self, base_url: str | None = None, timeout: float | None = None) -> None:
        self.base_url = (base_url or settings.ollama_base_url).rstrip("/")
        self.timeout = timeout or settings.ollama_timeout

    # ------------------------------------------------------------------ Utils
    def _timeout(self) -> httpx.Timeout:
        """
        Sekin model uchun to'g'ri timeout taqsimoti:
          - connect: tez (server lokal)
          - read:    saxiy (7B model CPU'da 1 daqiqagacha o'ylashi mumkin)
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
        Xato tashlamaydi, natijani har doim qaytaradi (UI uchun qulay).
        """
        result: dict[str, Any] = {
            "reachable": False,
            "model": settings.ollama_model,
            "model_available": False,
            "available_models": [],
            "error": None,
        }
        try:
            async with httpx.AsyncClient(timeout=self._timeout()) as client:
                resp = await client.get(f"{self.base_url}/api/tags")
                resp.raise_for_status()
                tags = resp.json().get("models", [])
        except Exception as exc:  # noqa: BLE001 — UI'ga har qanday xatoni yetkazamiz
            logger.warning("Ollama'ga ulanib bo'lmadi: %s", exc)
            result["error"] = f"{type(exc).__name__}: {exc}"
            return result

        names = [m.get("name", "") for m in tags]
        result["reachable"] = True
        result["available_models"] = names
        # Ollama ba'zan "qwen2.5:7b-instruct" ni "qwen2.5:7b-instruct" deb,
        # ba'zan oxiriga ":latest" qo'shib qaytaradi — ikkalasini ham tekshiramiz.
        wanted = settings.ollama_model
        result["model_available"] = any(
            n == wanted or n.split(":")[0] == wanted.split(":")[0] for n in names
        )
        return result

    async def list_models(self) -> list[dict[str, Any]]:
        """Mavjud modellar ro'yxati (nom, hajm, o'zgartirilgan sana)."""
        async with httpx.AsyncClient(timeout=self._timeout()) as client:
            resp = await client.get(f"{self.base_url}/api/tags")
            resp.raise_for_status()
            return resp.json().get("models", [])

    # ------------------------------------------------------------------- Pull
    async def pull_model(self, name: str | None = None) -> AsyncIterator[dict[str, Any]]:
        """
        Modelni yuklab oladi va jarayonni bosqichma-bosqich qaytaradi.
        Har bir element: {"status": "...", "completed": int, "total": int}
        """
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
# httpx.AsyncClient har chaqiruvda ochiladi/yopiladi, shuning uchun bu xavfsiz.
ollama = OllamaClient()
