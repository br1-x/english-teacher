"""
/api/voice — nutq va ovoz (STT + TTS).

Brauzer tomoni:
  - Yozib olish:  MediaRecorder -> audio/webm -> POST /api/voice/stt
  - Eshitish:     POST /api/voice/tts -> audio/mpeg -> <audio> elementi
"""

from __future__ import annotations

import logging
import tempfile
import uuid
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import Response

from config import settings
from schemas import STTResponse, TTSRequest, VoiceOption
from services import stt, tts

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/voice", tags=["voice"])

# --- Cheklovlar ---
MAX_AUDIO_BYTES = 25 * 1024 * 1024  # 25 MB — ~10 daqiqalik ovoz
CHUNK_SIZE = 1024 * 1024            # 1 MB bo'laklab o'qish (xotirani tejaydi)

# Brauzer yuboradigan keng tarqalgan audio turlari.
# faster-whisper PyAV orqali barchasini o'qiy oladi.
_ALLOWED_SUFFIXES = {".webm", ".ogg", ".wav", ".mp3", ".m4a", ".mp4", ".opus", ".flac", ".oga"}


def _suffix_for(upload: UploadFile) -> str:
    """Yuklangan fayl uchun xavfsiz kengaytma aniqlaydi."""
    # 1) Fayl nomidan
    if upload.filename:
        suffix = Path(upload.filename).suffix.lower()
        if suffix in _ALLOWED_SUFFIXES:
            return suffix
    # 2) Content-Type'dan
    mapping = {
        "audio/webm": ".webm",
        "video/webm": ".webm",
        "audio/ogg": ".ogg",
        "audio/wav": ".wav",
        "audio/x-wav": ".wav",
        "audio/mpeg": ".mp3",
        "audio/mp4": ".m4a",
        "audio/opus": ".opus",
        "audio/flac": ".flac",
    }
    ctype = (upload.content_type or "").split(";")[0].strip().lower()
    # Standart: brauzer MediaRecorder odatda webm beradi.
    return mapping.get(ctype, ".webm")


# =============================================================================
#  STT — nutqni matnga
# =============================================================================


@router.post("/stt", response_model=STTResponse, summary="Audioni matnga aylantirish")
async def speech_to_text(
    file: Annotated[UploadFile, File(description="Audio fayl (webm/wav/mp3/ogg/m4a)")],
    language: Annotated[
        str | None, Form(description="'en' | 'uz' — bo'sh bo'lsa avtomatik aniqlanadi")
    ] = None,
) -> STTResponse:
    """
    Brauzerdan yuklangan audio faylni matnga aylantiradi.

    Fayl vaqtincha diskka yoziladi (Whisper fayl yo'lini kutadi), so'ng
    o'chiriladi. Xotira tejash uchun bo'laklab o'qiladi.
    """
    suffix = _suffix_for(file)
    tmp_path: Path | None = None
    total = 0

    try:
        # `delete=False` — faylni Whisper o'qiguncha saqlab turamiz.
        with tempfile.NamedTemporaryFile(
            dir=settings.media_dir, suffix=suffix, delete=False
        ) as tmp:
            tmp_path = Path(tmp.name)
            while chunk := await file.read(CHUNK_SIZE):
                total += len(chunk)
                if total > MAX_AUDIO_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail=f"Audio juda katta (>{MAX_AUDIO_BYTES // 1024 // 1024} MB).",
                    )
                tmp.write(chunk)
    except HTTPException:
        if tmp_path and tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
        raise
    except Exception as exc:  # noqa: BLE001
        if tmp_path and tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Faylni saqlab bo'lmadi: {exc}") from exc
    finally:
        await file.close()

    if total == 0:
        if tmp_path:
            tmp_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="Bo'sh audio fayl yuborildi.")

    # --- Transkripsiya ---
    try:
        result = await stt.transcribe(tmp_path, language=language)
    except stt.STTError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    finally:
        # Vaqtinchalik faylni har qanday holatda o'chiramiz.
        if tmp_path:
            tmp_path.unlink(missing_ok=True)

    if not result["text"]:
        # Xato emas — shunchaki jimjitlik yoki tushunarsiz ovoz.
        logger.info("Transkripsiya bo'sh qaytdi (davomiylik=%.1fs)", result["duration"])

    return STTResponse(**result)


# =============================================================================
#  TTS — matnni ovozga
# =============================================================================


@router.post("/tts", summary="Matnni ovozga aylantirish (MP3)")
async def text_to_speech(req: TTSRequest) -> Response:
    """
    Matnni MP3 qaytaradi. Natija diskda keshlanadi — bir xil matn
    qayta so'ralsa, bulutga murojaat qilinmaydi.
    """
    try:
        audio, media_type, from_cache = await tts.synthesize(
            req.text,
            voice=req.voice,
            lang=req.lang,
            rate=req.rate,
            volume=req.volume,
            pitch=req.pitch,
        )
    except tts.TTSError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    return Response(
        content=audio,
        media_type=media_type,
        headers={
            "Cache-Control": "public, max-age=86400",
            "X-TTS-Cache": "hit" if from_cache else "miss",
            "X-TTS-Voice": tts.resolve_voice(req.voice, req.lang),
            # Brauzer ovozni to'g'ridan-to'g'ri <audio> ga qo'yishi uchun.
            "Content-Disposition": f'inline; filename="{uuid.uuid4().hex}.mp3"',
        },
    )


@router.get("/voices", response_model=list[VoiceOption], summary="Mavjud ovozlar ro'yxati")
async def list_voices() -> list[VoiceOption]:
    """O'zbek va ingliz tillaridagi tanlangan ovozlar."""
    return [VoiceOption(**v) for v in tts.AVAILABLE_VOICES]


@router.delete("/tts/cache", summary="TTS keshini tozalash")
async def clear_tts_cache() -> dict[str, int]:
    """Keshdagi MP3 fayllarni o'chiradi."""
    return {"deleted": tts.clear_cache()}
