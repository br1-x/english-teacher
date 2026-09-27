"""
STT (Speech-to-Text) — nutqni matnga aylantirish.

`faster-whisper` ishlatiladi: bu OpenAI Whisper'ning CTranslate2 ustidagi
qayta yozilgan versiyasi.
  - CPU'da oddiy whisper'dan ~4x tez
  - ~2x kam RAM
  - Audio dekodlash PyAV orqali -> tizim ffmpeg'i SHART EMAS
    (brauzerdan keladigan webm/ogg fayllarni ham o'qiydi)

Model birinchi chaqiruvda yuklanadi va xotirada saqlanadi (global singleton).
"""

from __future__ import annotations

import asyncio
import logging
from pathlib import Path
from typing import Any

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
    """
    try:
        await get_model()
    except Exception as exc:  # noqa: BLE001
        logger.error("Whisper'ni oldindan yuklab bo'lmadi: %s", exc)


def _transcribe_sync(audio_path: str, language: str | None) -> dict[str, Any]:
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
    )

    collected: list[dict[str, Any]] = []
    for seg in segments:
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

    return {
        "text": full_text,
        "language": detected,
        "language_name": LANGUAGE_NAMES.get(detected, detected),
        "language_probability": round(float(info.language_probability or 0.0), 3),
        "duration": round(float(info.duration or 0.0), 2),
        "segments": collected,
    }


async def transcribe(
    audio_path: str | Path,
    language: str | None = None,
) -> dict[str, Any]:
    """
    Audio faylni matnga aylantiradi.

    Args:
        audio_path: Diskdagi audio fayl yo'li (webm/wav/mp3/ogg/m4a — hammasi OK).
        language:   "en" / "uz" yoki None (avtomatik aniqlash).

    Returns:
        {"text", "language", "language_name", "language_probability",
         "duration", "segments": [...]}
    """
    await get_model()  # model tayyorligini kafolatlaymiz
    path = Path(audio_path)
    if not path.exists():
        raise STTError(f"Audio fayl topilmadi: {path}")

    lang = (language or settings.language_hint or "").strip() or None
    try:
        return await run_in_threadpool(_transcribe_sync, str(path), lang)
    except STTError:
        raise
    except Exception as exc:  # noqa: BLE001
        logger.exception("Transkripsiya xatosi")
        raise STTError(f"Transkripsiya bajarilmadi: {exc}") from exc


def is_loaded() -> bool:
    """Model xotirada tayyormi (health endpoint uchun)."""
    return _model is not None
