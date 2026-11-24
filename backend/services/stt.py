"""
STT (Speech-to-Text) — nutqni matnga aylantirish.

`faster-whisper` ishlatiladi: bu OpenAI Whisper'ning CTranslate2 ustidagi
qayta yozilgan versiyasi.
  - CPU'da oddiy whisper'dan ~4x tez
  - ~2x kam RAM
  - Audio dekodlash PyAV orqali -> tizim ffmpeg'i SHART EMAS
    (brauzerdan keladigan webm/ogg fayllarni ham o'qiydi)

Model birinchi chaqiruvda yuklanadi va xotirada saqlanadi (global singleton).

Default provider is Groq's hosted Whisper API (`STT_PROVIDER=groq` plus
`GROQ_API_KEY`). Any Groq failure (network, timeout, 5xx, 429, 401/403,
malformed JSON) falls back transparently to the local faster-whisper model,
which is then loaded lazily on first use. 429 starts a cooldown (Retry-After
or 60 s); 401/403 disables Groq for one hour. The API key is never logged.
"""

from __future__ import annotations

import asyncio
import logging
import math
import time
from pathlib import Path
from typing import Any

import httpx
from starlette.concurrency import run_in_threadpool

from config import settings

logger = logging.getLogger(__name__)

# Whisper til kodlari -> o'qish uchun qulay nom (UI'da ko'rsatiladi).
LANGUAGE_NAMES: dict[str, str] = {
    "en": "English",
    "uz": "O'zbekcha",
    "ru": "Русский",
    "tr": "Türkçe",
    "ar": "العربية",
    "de": "Deutsch",
    "fr": "Français",
    "es": "Español",
    "zh": "中文",
}

# Groq returns full lowercase English language names ("english"); map them back
# to ISO-639-1 codes so callers see the same values as the local path.
_LANGUAGE_CODES: dict[str, str] = {
    "english": "en",
    "uzbek": "uz",
    "russian": "ru",
    "turkish": "tr",
    "arabic": "ar",
    "german": "de",
    "french": "fr",
    "spanish": "es",
    "chinese": "zh",
    **{name.lower(): code for code, name in LANGUAGE_NAMES.items()},
}

# Groq rejects uploads above 25 MB; such files go straight to the local model.
GROQ_MAX_BYTES = 25 * 1024 * 1024
GROQ_RATE_LIMIT_COOLDOWN = 60.0
GROQ_AUTH_COOLDOWN = 3600.0

# Module-level Groq state (cooldown + counters for status()).
_groq_disabled_until: float = 0.0
_last_backend: str | None = None
_last_error: str | None = None
_groq_ok = 0
_groq_failed = 0
_fallbacks = 0

# Global model nusxasi va uni yuklashda race condition bo'lmasligi uchun qulf.
_model: Any | None = None
_model_lock = asyncio.Lock()


class STTError(RuntimeError):
    """Transkripsiya jarayonidagi xatolik."""


def _load_model() -> Any:
    """
    Whisper modelini yuklaydi (sinxron, og'ir operatsiya).
    Bu funksiya faqat threadpool ichida chaqirilishi kerak.
    """
    # Importni funksiya ichida qilamiz: modul import qilinganda bir necha
    # soniya vaqt oladi va kerak bo'lmasa umuman yuklanmasin.
    from faster_whisper import WhisperModel

    logger.info(
        "Whisper modeli yuklanmoqda: %s (device=%s, compute_type=%s)",
        settings.whisper_model,
        settings.whisper_device,
        settings.whisper_compute_type,
    )
    model = WhisperModel(
        settings.whisper_model,
        device=settings.whisper_device,
        compute_type=settings.whisper_compute_type,
    )
    logger.info("Whisper modeli tayyor.")
    return model


async def get_model() -> Any:
    """Modelni qaytaradi; bo'lmasa bir marta yuklaydi (thread-safe)."""
    global _model
    if _model is not None:
        return _model
    async with _model_lock:
        # Qulfni kutgan boshqa so'rov allaqachon yuklagan bo'lishi mumkin.
        if _model is None:
            _model = await run_in_threadpool(_load_model)
    return _model


async def warm_up() -> None:
    """
    Ilova ishga tushganda modelni oldindan yuklaydi.
    Bu birinchi haqiqiy so'rovni 10-20 soniya kutishdan qutqaradi.
    Xato yuz bersa — ilovani yiqitmaymiz, faqat log yozamiz.

    When Groq is the active provider the local model is NOT preloaded (saves
    RAM); it loads lazily on the first fallback instead.
    """
    if _groq_configured():
        logger.info("STT: Groq (%s) active; local Whisper loads only on fallback.",
                    settings.groq_stt_model)
        return
    try:
        await get_model()
    except Exception as exc:  # noqa: BLE001
        logger.error("Whisper'ni oldindan yuklab bo'lmadi: %s", exc)


def _transcribe_sync(audio_path: str, language: str | None, words: bool = False) -> dict[str, Any]:
    """
    Haqiqiy transkripsiya (sinxron). Threadpool ichida bajariladi.

    DIQQAT: faster-whisper `segments`ni lazy generator qilib qaytaradi —
    hisoblash faqat biz uni aylanib chiqqanimizda boshlanadi. Shuning uchun
    butun ish shu funksiya ichida, bitta threadda bajarilishi shart.
    """
    model = _model  # get_model() allaqachon to'ldirgan
    if model is None:  # himoya: nazariy jihatdan bo'lmasligi kerak
        raise STTError("Whisper modeli yuklanmagan.")

    segments, info = model.transcribe(
        audio_path,
        language=language,          # None -> avtomatik aniqlash
        beam_size=5,                # kattaroq = aniqroq, lekin sekinroq
        vad_filter=True,            # jimjitlikni tashlab yuboradi (muhim!)
        vad_parameters={"min_silence_duration_ms": 500},
        condition_on_previous_text=False,  # takrorlanishni kamaytiradi
        word_timestamps=words,             # faqat talaffuz tahlili so'raganda (sekinroq)
    )

    collected: list[dict[str, Any]] = []
    heard_words: list[dict[str, Any]] = []
    for seg in segments:
        if words:
            heard_words += [_word(w.word, w.start, w.end, w.probability) for w in (seg.words or [])]
        text = seg.text.strip()
        if text:
            collected.append(
                {
                    "start": round(seg.start, 2),
                    "end": round(seg.end, 2),
                    "text": text,
                    # logprob -> ishonch darajasi (0..1). Past bo'lsa, talaffuz
                    # noaniq bo'lgan bo'lishi mumkin — kelajakda talaffuz
                    # baholash uchun ishlatamiz.
                    "confidence": round(min(1.0, max(0.0, 1.0 + seg.avg_logprob)), 3),
                }
            )

    full_text = " ".join(s["text"] for s in collected).strip()
    detected = info.language or "en"

    result = {
        "text": full_text,
        "language": detected,
        "language_name": LANGUAGE_NAMES.get(detected, detected),
        "language_probability": round(float(info.language_probability or 0.0), 3),
        "duration": round(float(info.duration or 0.0), 2),
        "segments": collected,
    }
    if words:
        result["words"] = [w for w in heard_words if w["word"]]
        result["word_confidence"] = "word"
    return result


def _word(text: Any, start: Any, end: Any, confidence: float) -> dict[str, Any]:
    return {"word": str(text or "").strip(), "start": round(float(start or 0.0), 2),
            "end": round(float(end or 0.0), 2), "confidence": round(min(1.0, max(0.0, confidence)), 3)}


def _groq_words(raw_words: Any, segments: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Groq words carry timestamps only, so each word gets the confidence of the segment it falls in."""
    if not isinstance(raw_words, list):
        raise _GroqFailure("malformed response")
    words: list[dict[str, Any]] = []
    for item in raw_words:
        start, end = float(item.get("start") or 0.0), float(item.get("end") or 0.0)
        middle = (start + end) / 2
        segment = next((s for s in segments if s["start"] <= middle <= s["end"]), None)
        confidence = segment["confidence"] if segment else 1.0
        word = _word(item.get("word"), start, end, confidence)
        if word["word"]:
            words.append(word)
    return words


class _GroqFailure(Exception):
    """Internal: Groq request failed; the caller falls back to the local model."""

    def __init__(self, reason: str, cooldown: float = 0.0) -> None:
        super().__init__(reason)
        self.reason = reason
        self.cooldown = cooldown


def _groq_configured() -> bool:
    return (
        (settings.stt_provider or "").strip().lower() == "groq"
        and bool((settings.groq_api_key or "").strip())
    )


def _groq_cooldown_remaining() -> float:
    return max(0.0, _groq_disabled_until - time.monotonic())


def _make_client() -> httpx.AsyncClient:
    """HTTP client for Groq (tests replace this with a MockTransport client)."""
    return httpx.AsyncClient(timeout=settings.groq_stt_timeout)


def _retry_after_seconds(response: httpx.Response) -> float:
    raw = (response.headers.get("retry-after") or "").strip()
    try:
        value = float(raw)
    except ValueError:
        return GROQ_RATE_LIMIT_COOLDOWN
    return value if value > 0 else GROQ_RATE_LIMIT_COOLDOWN


def _language_code(raw: Any) -> str:
    value = str(raw or "").strip().lower()
    if not value:
        return "en"
    if value in _LANGUAGE_CODES:
        return _LANGUAGE_CODES[value]
    return value


def _map_groq_response(data: Any, words: bool = False) -> dict[str, Any]:
    if not isinstance(data, dict) or not isinstance(data.get("text"), str):
        raise _GroqFailure("malformed response")
    raw_segments = data.get("segments") or []
    if not isinstance(raw_segments, list):
        raise _GroqFailure("malformed response")

    collected: list[dict[str, Any]] = []
    try:
        for seg in raw_segments:
            text = str(seg.get("text") or "").strip()
            if not text:
                continue
            avg_logprob = float(seg.get("avg_logprob") or 0.0)
            # Mostly silence or noise: the words of such a segment are not trustworthy.
            if float(seg.get("no_speech_prob") or 0.0) > 0.6:
                avg_logprob = min(avg_logprob, -0.6)
            collected.append(
                {
                    "start": round(float(seg.get("start") or 0.0), 2),
                    "end": round(float(seg.get("end") or 0.0), 2),
                    "text": text,
                    # Same formula as the local path: 1 + avg_logprob, clamped 0..1.
                    "confidence": round(min(1.0, max(0.0, 1.0 + avg_logprob)), 3),
                }
            )
        duration = float(data.get("duration") or 0.0)
        heard_words = _groq_words(data.get("words") or [], collected) if words else []
    except (AttributeError, TypeError, ValueError) as exc:
        raise _GroqFailure("malformed response") from exc
    if not math.isfinite(duration):
        duration = 0.0

    full_text = " ".join(s["text"] for s in collected).strip() or data["text"].strip()
    detected = _language_code(data.get("language"))
    result = {
        "text": full_text,
        "language": detected,
        "language_name": LANGUAGE_NAMES.get(detected, detected),
        # Groq's verbose_json has no language probability.
        "language_probability": 1.0,
        "duration": round(duration, 2),
        "segments": collected,
    }
    if words:
        result["words"] = heard_words
        result["word_confidence"] = "segment"
    return result


async def _transcribe_groq(path: Path, language: str | None, words: bool = False) -> dict[str, Any]:
    url = settings.groq_base_url.rstrip("/") + "/audio/transcriptions"
    form: dict[str, str | list[str]] = {
        "model": settings.groq_stt_model,
        "response_format": "verbose_json",
        "temperature": "0",
    }
    if language:
        form["language"] = language
    if words:
        # Both granularities: words for the timeline, segments for avg_logprob confidence.
        form["timestamp_granularities[]"] = ["word", "segment"]
    headers = {"Authorization": f"Bearer {settings.groq_api_key.strip()}"}
    try:
        audio = path.read_bytes()
        async with _make_client() as client:
            response = await client.post(
                url,
                data=form,
                files={"file": (path.name or f"audio{path.suffix}", audio)},
                headers=headers,
            )
    except httpx.TimeoutException as exc:
        raise _GroqFailure("timeout") from exc
    except httpx.HTTPError as exc:
        raise _GroqFailure(f"network error ({type(exc).__name__})") from exc
    except OSError as exc:
        raise _GroqFailure(f"file read error ({type(exc).__name__})") from exc

    status_code = response.status_code
    if status_code == 429:
        raise _GroqFailure("HTTP 429 rate limited", cooldown=_retry_after_seconds(response))
    if status_code in (401, 403):
        raise _GroqFailure(f"HTTP {status_code} auth rejected", cooldown=GROQ_AUTH_COOLDOWN)
    if status_code >= 400:
        raise _GroqFailure(f"HTTP {status_code}")
    try:
        data = response.json()
    except ValueError as exc:
        raise _GroqFailure("malformed response") from exc
    return _map_groq_response(data, words)


async def _transcribe_local(path: Path, language: str | None, words: bool = False) -> dict[str, Any]:
    await get_model()  # model tayyorligini kafolatlaymiz (lazy)
    try:
        if words:
            return await run_in_threadpool(_transcribe_sync, str(path), language, True)
        return await run_in_threadpool(_transcribe_sync, str(path), language)
    except STTError:
        raise
    except Exception as exc:  # noqa: BLE001
        logger.exception("Transkripsiya xatosi")
        raise STTError(f"Transkripsiya bajarilmadi: {exc}") from exc


async def transcribe(
    audio_path: str | Path,
    language: str | None = None,
    words: bool = False,
) -> dict[str, Any]:
    """
    Audio faylni matnga aylantiradi.

    Args:
        audio_path: Diskdagi audio fayl yo'li (webm/wav/mp3/ogg/m4a — hammasi OK).
        language:   "en" / "uz" yoki None (avtomatik aniqlash).
        words:      True -> pronunciation analysis also needs every word with a confidence.

    Returns:
        {"text", "language", "language_name", "language_probability",
         "duration", "segments": [...]}; with `words` also
        "words": [{"word", "start", "end", "confidence"}] and "word_confidence":
        "word" (local model: per-word probability) or "segment" (Groq: the
        confidence of the segment each word belongs to).
    """
    global _groq_disabled_until, _last_backend, _last_error
    global _groq_ok, _groq_failed, _fallbacks

    path = Path(audio_path)
    if not path.exists():
        raise STTError(f"Audio fayl topilmadi: {path}")

    lang = (language or settings.language_hint or "").strip() or None

    if _groq_configured():
        try:
            size = path.stat().st_size
        except OSError:
            size = 0
        if size > GROQ_MAX_BYTES:
            logger.info("STT: file is %d bytes (> 25 MB); using local Whisper.", size)
        elif _groq_cooldown_remaining() > 0:
            pass  # cooling down after 429/401/403 — go local silently
        else:
            try:
                result = await _transcribe_groq(path, lang, words)
            except _GroqFailure as failure:
                _groq_failed += 1
                _last_error = failure.reason
                if failure.cooldown > 0:
                    _groq_disabled_until = time.monotonic() + failure.cooldown
                logger.warning(
                    "Groq STT failed (%s)%s; falling back to local Whisper.",
                    failure.reason,
                    f", pausing Groq for {int(failure.cooldown)}s" if failure.cooldown else "",
                )
            else:
                _groq_ok += 1
                _last_backend = "groq"
                return result
        _fallbacks += 1

    result = await _transcribe_local(path, lang, words)
    _last_backend = "local"
    return result


def is_loaded() -> bool:
    """STT tayyormi (health endpoint uchun): Groq faol yoki lokal model xotirada."""
    return _model is not None or _groq_configured()


def status() -> dict[str, Any]:
    """Snapshot of the STT backend for admin/status displays (no secrets)."""
    groq = _groq_configured()
    return {
        "provider": "groq" if groq else "local",
        "model": settings.groq_stt_model if groq else settings.whisper_model,
        "groq_configured": groq,
        "groq_cooldown_seconds": int(math.ceil(_groq_cooldown_remaining())),
        "last_backend": _last_backend,
        "groq_ok": _groq_ok,
        "groq_failed": _groq_failed,
        "fallbacks": _fallbacks,
        "last_error": _last_error,
    }


def _reset_state() -> None:
    """Reset Groq cooldown and counters (used by tests)."""
    global _groq_disabled_until, _last_backend, _last_error
    global _groq_ok, _groq_failed, _fallbacks
    _groq_disabled_until = 0.0
    _last_backend = None
    _last_error = None
    _groq_ok = _groq_failed = _fallbacks = 0

