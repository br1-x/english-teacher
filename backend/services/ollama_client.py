"""
LLM (Ollama, Groq, Mistral, OpenRouter yoki Dahl) uchun async klient.

Nega `/api/chat` va `/api/generate` ikkalasi ham?
  - `/api/chat`  — ko'p bosqichli suhbat uchun (rollar: system/user/assistant).
                   Bizning repetitor shu orqali ishlaydi, chunki u o'quvchi
                   tarixini eslab qolishi kerak.
  - `/api/generate` — bitta yakka so'rov (masalan, matnni qayta ishlash).
                   Sizning talabingizda ko'rsatilgan, shuning uchun qoldirdik.

Streaming formati:
  - Ollama: NDJSON (har bir qatorda bitta JSON obyekt)
  - Groq/Mistral/OpenRouter/Dahl: Server-Sent Events (`data: {...}`)
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
import time
from urllib.parse import urljoin
from collections.abc import AsyncIterator
from typing import Any

import httpx

from config import settings

logger = logging.getLogger(__name__)

_RETRYABLE_HTTP_STATUS = {502, 503, 529}
_RETRY_DELAY = 1.5
_THINK_BLOCK = re.compile(r'<think>.*?</think>', re.DOTALL)
_FALLBACK_COOLDOWN = 30.0  # when a rate limit gives no Retry-After
_MAX_WAIT_FOR_PROVIDER = 10.0
BUSY_MESSAGE = "AI hozir juda band. Bir daqiqadan so'ng qayta urinib ko'ring."


def _retry_after(response: httpx.Response) -> float | None:
    value = response.headers.get('retry-after', '')
    try:
        return max(0.0, float(value))
    except ValueError:
        return None


class OllamaError(RuntimeError):
    """Tanlangan LLM provayderi bilan aloqa xatosi."""

    def __init__(self, message: str, *, status: int | None = None, transient: bool = False,
                 retry_after: float | None = None) -> None:
        super().__init__(message)
        self.status = status
        self.retry_after = retry_after
        # Rate limits, gateway errors and dropped connections: worth trying another provider.
        self.transient = transient or status == 429 or (status is not None and status >= 500)


class _ThinkFilter:
    """Remove inline reasoning tags, including tags split across SSE chunks."""

    def __init__(self):
        self.buffer = ''
        self.inside = False

    def feed(self, text: str) -> str:
        self.buffer += text
        output = ''
        while self.buffer:
            marker = '</think>' if self.inside else '<think>'
            position = self.buffer.find(marker)
            if position >= 0:
                if not self.inside:
                    output += self.buffer[:position]
                self.buffer = self.buffer[position + len(marker):]
                self.inside = not self.inside
                continue
            keep = max((size for size in range(1, len(marker))
                        if self.buffer.endswith(marker[:size])), default=0)
            ready = self.buffer[:-keep] if keep else self.buffer
            if not self.inside:
                output += ready
            self.buffer = self.buffer[-keep:] if keep else ''
            break
        return output

    def finish(self) -> str:
        output = '' if self.inside else self.buffer
        self.buffer = ''
        return output


class OllamaClient:
    """Ollama, Groq, Mistral, OpenRouter, Dahl va Intern uchun yagona klient."""

    def __init__(self, base_url: str | None = None, timeout: float | None = None,
                 provider: str | None = None) -> None:
        self.base_url = (base_url or settings.ollama_base_url).rstrip("/")
        self.timeout = timeout or settings.ollama_timeout
        self._provider = provider

    @property
    def provider(self) -> str:
        """Pinned provider, or the configured one (read live so settings changes apply)."""
        return (self._provider or settings.llm_provider).lower()

    @property
    def model(self) -> str:
        if self.provider in {"groq", "mistral", "openrouter", "dahl", "intern"}:
            return getattr(settings, f"{self.provider}_model")
        return settings.ollama_model

    @property
    def is_groq(self) -> bool:
        return self.provider == "groq"

    @property
    def is_remote(self) -> bool:
        """API kaliti yo'q bo'lsa ham tanlangan provayder o'zgarmaydi."""
        return self.provider in {"groq", "mistral", "openrouter", 'dahl', 'intern'}

    @property
    def provider_label(self) -> str:
        return {'mistral': 'Mistral', 'groq': 'Groq', 'openrouter': 'OpenRouter', 'dahl': 'Dahl', 'intern': 'Intern InkStone'}.get(self.provider, 'Ollama')

    @property
    def api_base_url(self) -> str:
        if self.provider == 'intern':
            return settings.intern_base_url.rstrip('/')
        if self.provider == 'dahl':
            return settings.dahl_base_url.rstrip('/')
        if self.provider == 'openrouter':
            return settings.openrouter_base_url.rstrip('/')
        url = settings.mistral_base_url if self.provider == "mistral" else settings.groq_base_url
        return url.rstrip("/")

    def _api_headers(self) -> dict[str, str]:
        provider = self.provider
        key = getattr(settings, f'{provider}_api_key')
        if not key.strip():
            variable = provider.upper() + '_API_KEY'
            raise OllamaError(f"{self.provider_label}: {variable} kiritilmagan. .env faylida sozlang.")
        headers = {"Authorization": f"Bearer {key.strip()}", "Content-Type": "application/json"}
        if provider == 'openrouter':
            headers['X-OpenRouter-Title'] = 'SelfENG'
        return headers

    def _model_options(self) -> dict[str, Any]:
        if self.provider == 'intern' and self.model.lower().startswith('deepseek-'):
            return {'thinking': {'type': 'enabled' if settings.intern_thinking_enabled else 'disabled'}}
        return {}

    def _api_error(self, response: httpx.Response, body: str) -> str:
        if self.provider == 'dahl' and response.status_code == 402:
            return 'Dahl kalitidagi tokenlar tugagan yoki ajratilmagan (402). Account → API keys → Allocate tokens bo‘limini tekshiring.'
        if response.status_code == 429:
            wait = response.headers.get("retry-after")
            retry = f" {wait} soniyadan keyin qayta urinib ko'ring." if wait and wait.isdigit() else " Birozdan keyin qayta urinib ko'ring yoki hisob limitini tekshiring."
            if self.provider == 'dahl':
                return 'Dahl modeli band yoki parallel so‘rovlar limiti (429).' + retry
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
        Tanlangan provayder va model holatini qaytaradi.
        Xato tashlamaydi, natijani har doim qaytaradi (UI uchun qulay).
        """
        if self.is_remote:
            result: dict[str, Any] = {
                "reachable": False,
                "provider": self.provider,
                "model": self.model,
                "model_available": False,
                "available_models": [],
                "error": None,
            }
            try:
                async with httpx.AsyncClient(timeout=httpx.Timeout(10.0)) as client:
                    if self.provider == 'openrouter':
                        # Its model catalogue is public, so check the key itself
                        # before reporting the configured provider as ready.
                        key_response = await client.get(f'{self.api_base_url}/key', headers=self._api_headers())
                        key_response.raise_for_status()
                    if self.provider == 'dahl':
                        balance_response = await client.get(urljoin(self.api_base_url, '/tokens/current'), headers=self._api_headers())
                        balance_response.raise_for_status()
                        balance = balance_response.json()['available_tokens']
                        result['available_tokens'] = balance
                        if not isinstance(balance, (int, float)) or balance <= 0:
                            raise OllamaError('Dahl kalitiga token ajratilmagan. Account → API keys → Allocate tokens bo‘limini tekshiring.')
                    resp = await client.get(
                        f"{self.api_base_url}/models",
                        headers=self._api_headers(),
                    )
                    resp.raise_for_status()
                    models_data = resp.json().get("data", [])
                    names = [m.get("id", "") for m in models_data]
                    result["reachable"] = True
                    result["available_models"] = names
                    result["model_available"] = self.model in names
            except Exception as exc:
                logger.warning("%s API ga ulanib bo'lmadi: %s", self.provider_label, exc)
                result["error"] = f"{type(exc).__name__}: {exc}"
            return result

        result = {
            "reachable": False,
            "provider": "ollama",
            "model": self.model,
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
                "status": f"{self.provider_label} bulut modeli tayyor ({self.model})",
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
                "model": self.model,
                "messages": messages,
                "stream": True,
                "temperature": temperature if temperature is not None else settings.ollama_temperature,
                **self._model_options(),
            }
            if num_predict is not None:
                payload["max_tokens"] = num_predict
            if stop:
                payload["stop"] = stop

            reasoning_filter = _ThinkFilter() if self.provider in {'dahl', 'groq'} else None
            try:
                timeout = httpx.Timeout(connect=10.0, read=self.timeout if self.provider in {'dahl', 'intern'} else 90.0, write=15.0, pool=10.0)
                async with httpx.AsyncClient(timeout=timeout) as client:
                    async with client.stream(
                        "POST",
                        f"{self.api_base_url}/chat/completions",
                        json=payload,
                        headers=self._api_headers(),
                    ) as resp:
                        if resp.status_code >= 400:
                            body = (await resp.aread()).decode("utf-8", "replace")
                            raise OllamaError(self._api_error(resp, body), status=resp.status_code, retry_after=_retry_after(resp))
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
                                        visible = reasoning_filter.feed(piece) if reasoning_filter else piece
                                        if visible:
                                            yield visible
                            except json.JSONDecodeError:
                                continue
                        if reasoning_filter:
                            remaining = reasoning_filter.finish()
                            if remaining:
                                yield remaining
            except httpx.RequestError as exc:
                raise OllamaError(f"{self.provider_label} API bilan aloqa uzildi ({type(exc).__name__}): {exc}", transient=True) from exc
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
        if self.provider in {'dahl', 'intern'}:
            # Use the gateway's SSE transport even for JSON callers. It keeps
            # the connection active while a reasoning model prepares a reply.
            return ''.join([piece async for piece in OllamaClient.chat_stream(self, 
                messages, temperature=temperature, num_predict=num_predict, stop=stop)]).strip()
        if self.is_remote:
            payload: dict[str, Any] = {
                "model": self.model,
                "messages": messages,
                "stream": False,
                "temperature": temperature if temperature is not None else settings.ollama_temperature,
                **self._model_options(),
            }
            if num_predict is not None:
                payload["max_tokens"] = num_predict
            if stop:
                payload["stop"] = stop

            timeout = httpx.Timeout(connect=10.0, read=90.0, write=15.0, pool=10.0)
            last_exc: Exception | None = None
            for _attempt in range(2):
                try:
                    async with httpx.AsyncClient(timeout=timeout) as client:
                        resp = await client.post(
                            f"{self.api_base_url}/chat/completions",
                            json=payload,
                            headers=self._api_headers(),
                        )
                        if resp.status_code >= 400:
                            if resp.status_code in _RETRYABLE_HTTP_STATUS and _attempt == 0:
                                logger.warning("%s %s, %.1fs dan so'ng qayta urinilmoqda", self.provider_label, resp.status_code, _RETRY_DELAY)
                                await asyncio.sleep(_RETRY_DELAY)
                                continue
                            raise OllamaError(self._api_error(resp, resp.text), status=resp.status_code, retry_after=_retry_after(resp))
                        data = resp.json()
                        if data.get('error'):
                            raise OllamaError(f"{self.provider_label} API xatosi: {str(data['error'])[:400]}")
                        choices = data.get("choices", [])
                        if not choices:
                            return ""
                        return _THINK_BLOCK.sub('', choices[0].get("message", {}).get("content", "") or '').strip()
                except httpx.RequestError as exc:
                    last_exc = exc
                    if _attempt == 0:
                        logger.warning("%s tarmoq xatosi, %.1fs dan so'ng qayta urinilmoqda: %s", self.provider_label, _RETRY_DELAY, exc)
                        await asyncio.sleep(_RETRY_DELAY)
                    else:
                        raise OllamaError(f"{self.provider_label} API ga ulanib bo'lmadi ({type(exc).__name__}): {exc}", transient=True) from exc
            raise OllamaError(f"{self.provider_label} API ga ulanib bo'lmadi: {last_exc}", transient=True)

        payload = {
            "model": settings.ollama_model,
            "messages": messages,
            "stream": False,
            "keep_alive": settings.ollama_keep_alive,
            "options": self._options(
                temperature=temperature, num_predict=num_predict, stop=stop
            ),
        }
        last_exc = None
        for _attempt in range(2):
            try:
                async with httpx.AsyncClient(timeout=self._timeout()) as client:
                    resp = await client.post(f"{self.base_url}/api/chat", json=payload)
                    if resp.status_code >= 400:
                        if resp.status_code in _RETRYABLE_HTTP_STATUS and _attempt == 0:
                            logger.warning("Ollama %s, %.1fs dan so'ng qayta urinilmoqda", resp.status_code, _RETRY_DELAY)
                            await asyncio.sleep(_RETRY_DELAY)
                            continue
                        raise OllamaError(f"Ollama {resp.status_code}: {resp.text[:400]}")
                    data = resp.json()
                    if err := data.get("error"):
                        raise OllamaError(str(err))
                    return data.get("message", {}).get("content", "")
            except httpx.RequestError as exc:
                last_exc = exc
                if _attempt == 0:
                    logger.warning("Ollama tarmoq xatosi, qayta urinilmoqda: %s", exc)
                    await asyncio.sleep(_RETRY_DELAY)
                else:
                    raise OllamaError(f"Ollama serveriga ulanib bo'lmadi ({self.base_url}): {exc}") from exc
        raise OllamaError(f"Ollama serveriga ulanib bo'lmadi: {last_exc}")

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


class FallbackClient(OllamaClient):
    """Every configured provider is tried before a learner sees an error.

    A provider that rate-limits is deprioritised only for as long as it asked (Retry-After),
    never skipped outright: when the backup is also busy, the primary is tried again.
    """

    def __init__(self) -> None:
        super().__init__()
        self._busy_until: dict[str, float] = {}

    def fallback(self) -> OllamaClient | None:
        name = (settings.llm_fallback_provider or '').strip().lower()
        if not name or name == self.provider:
            return None
        if name != 'ollama' and not str(getattr(settings, f'{name}_api_key', '') or '').strip():
            return None
        return OllamaClient(provider=name)

    def _clients(self) -> list[OllamaClient]:
        """Primary and backup, the ones not known to be rate-limited first."""
        clients: list[OllamaClient] = [self]
        backup = self.fallback()
        if backup:
            clients.append(backup)
        now = time.monotonic()
        return sorted(clients, key=lambda c: (self._busy_until.get(c.provider, 0.0) > now,
                                              self._busy_until.get(c.provider, 0.0)))

    def _note_failure(self, client: OllamaClient, exc: OllamaError) -> None:
        if exc.transient:
            wait = exc.retry_after if exc.retry_after is not None else _FALLBACK_COOLDOWN
            self._busy_until[client.provider] = time.monotonic() + wait
        logger.warning("%s ishlamadi (%s); keyingi provayder sinab ko'riladi", client.provider_label, exc)

    def _wait_before_retry(self, errors: list[OllamaError]) -> float | None:
        """Seconds until the soonest provider is free again, if short enough to wait."""
        waits = [e.retry_after for e in errors if e.transient and e.retry_after is not None]
        if len(errors) < 2 or len(waits) != len(errors):
            return None
        soonest = min(waits)
        return soonest if soonest <= _MAX_WAIT_FOR_PROVIDER else None

    @staticmethod
    def _final_error(errors: list[OllamaError]) -> OllamaError:
        last = errors[-1]
        if len(errors) > 1 and all(e.transient for e in errors):
            return OllamaError(BUSY_MESSAGE, status=last.status, transient=True, retry_after=last.retry_after)
        return last

    async def chat(self, messages, **kwargs) -> str:
        errors: list[OllamaError] = []
        for round_ in range(2):
            for client in self._clients():
                try:
                    if client is self:
                        return await OllamaClient.chat(self, messages, **kwargs)
                    return await client.chat(messages, **kwargs)
                except OllamaError as exc:
                    errors.append(exc)
                    self._note_failure(client, exc)
            wait = self._wait_before_retry(errors[-len(self._clients()):]) if round_ == 0 else None
            if wait is None:
                break
            await asyncio.sleep(wait)
        raise self._final_error(errors)

    async def chat_stream(self, messages, **kwargs) -> AsyncIterator[str]:
        errors: list[OllamaError] = []
        for round_ in range(2):
            for client in self._clients():
                started = False
                try:
                    stream = OllamaClient.chat_stream(self, messages, **kwargs) if client is self \
                        else client.chat_stream(messages, **kwargs)
                    async for piece in stream:
                        started = True
                        yield piece
                    return
                except OllamaError as exc:
                    # Once text reached the learner, switching models mid-answer would garble it.
                    if started:
                        raise
                    errors.append(exc)
                    self._note_failure(client, exc)
            wait = self._wait_before_retry(errors[-len(self._clients()):]) if round_ == 0 else None
            if wait is None:
                break
            await asyncio.sleep(wait)
        raise self._final_error(errors)


# Yagona umumiy nusxa — har bir so'rovda yangi klient yaratmaslik uchun.
ollama = FallbackClient()
