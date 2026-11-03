"""Vocabulary va Listening uchun matnni ovozga aylantirish."""
from __future__ import annotations

import uuid
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from schemas import TTSRequest, VoiceOption
from services import tts

router = APIRouter(prefix="/api/voice", tags=["voice"])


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
