"""/api/speaking — IELTS Speaking Parts 1-3: record, transcribe, AI band estimate, history."""

from __future__ import annotations

import logging
import os
import tempfile
from collections import OrderedDict
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import SpeakingAttempt, User
from services import pronunciation, speaking, stt
from services.ai_rate_limit import throttle_ai
from services.ollama_client import OllamaError, ollama
from services.study_clock import study_day
from services.xp import award

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/speaking", tags=["speaking"])

FEEDBACK_TEMPERATURE = 0.3

# Transcripts of uploads whose AI step failed, so a retry with the same key skips Whisper.
_transcripts: OrderedDict[tuple[int, str], dict[str, Any]] = OrderedDict()


def _remember(key: tuple[int, str], value: dict[str, Any]) -> None:
    _transcripts[key] = value
    while len(_transcripts) > 256:
        _transcripts.popitem(last=False)


def _part(question_id: str) -> int:
    item = speaking.questions().get(question_id)
    if item:
        return int(item["part"])
    return int(question_id[1]) if question_id[:1] == "p" and question_id[1:2] in ("2", "3") else 1


def _out(row: SpeakingAttempt) -> dict[str, Any]:
    item = speaking.questions().get(row.question_id) or {}
    return {
        "id": row.id,
        "part": _part(row.question_id),
        "question_id": row.question_id,
        "points": item.get("points") or [],
        "part3_topic": item.get("part3_topic"),
        "topic": row.topic,
        "question": row.question,
        "transcript": row.transcript,
        "duration_seconds": row.duration_seconds,
        "overall_band": row.overall_band,
        "bands": {key: getattr(row, column) for key, column in speaking.CRITERIA_COLUMNS.items()},
        "feedback": row.feedback,
        "created_at": str(row.created_at),
    }


async def read_audio(request: Request) -> bytes:
    """The raw request body, refused as soon as it passes the upload limit."""
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > speaking.MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Yozuv juda katta. Javobni qisqartiring.")
    chunks, size = [], 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > speaking.MAX_UPLOAD_BYTES:
            raise HTTPException(413, "Yozuv juda katta. Javobni qisqartiring.")
        chunks.append(chunk)
    return b"".join(chunks)


async def transcribe_upload(audio: bytes, content_type: str) -> dict[str, Any]:
    """Whisper transcript of an uploaded answer, with per-word confidence for pronunciation hints."""
    suffix = speaking.AUDIO_SUFFIXES.get(content_type.split(";")[0].strip().lower())
    if suffix is None:
        raise HTTPException(415, "Bu audio formati qoʼllab-quvvatlanmaydi.")
    handle, path = tempfile.mkstemp(suffix=suffix, prefix="speaking-")
    try:
        with os.fdopen(handle, "wb") as file:
            file.write(audio)
        return await stt.transcribe(path, language="en", words=True)
    except stt.STTError as exc:
        raise HTTPException(503, "Ovozni matnga aylantirib boʼlmadi. Birozdan soʼng qayta urinib koʼring.") from exc
    finally:
        try:
            os.unlink(path)
        except OSError:
            pass


@router.get("/topics", summary="Speaking mavzulari va savollari (Part 1, 2 yoki 3)")
async def topics(part: int = Query(1, ge=1, le=3), user: User = Depends(get_current_user)) -> dict[str, Any]:
    return {"topics": speaking.topics_payload(part), "max_seconds": speaking.PARTS[part]["max_seconds"],
            "rules": speaking.part_rules(part), "parts": [speaking.part_rules(p) for p in speaking.PARTS],
            "criteria_labels": speaking.criteria_labels()}


@router.get("/question", summary="Tasodifiy Speaking savoli")
async def question(part: int = Query(1, ge=1, le=3), topic: str | None = Query(None, max_length=32),
                   exclude: str | None = Query(None, max_length=32),
                   user: User = Depends(get_current_user)) -> dict[str, Any]:
    return speaking.pick_question(topic, exclude, part=part)


@router.post("/attempts", summary="Javob yozuvini yuborish va baholatish")
async def submit_attempt(
    request: Request,
    question_id: str = Query(..., max_length=32),
    attempt: str = Query(..., min_length=8, max_length=64),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    """Raw audio body (webm/ogg/m4a/wav). A retried upload with the same `attempt` key returns the stored result."""
    item = speaking.questions().get(question_id)
    if item is None:
        raise HTTPException(404, "Bunday savol topilmadi.")
    stored = await session.scalar(select(SpeakingAttempt).where(
        SpeakingAttempt.user_id == user.id, SpeakingAttempt.session == attempt))
    if stored is not None:
        return {**_out(stored), "xp_awarded": 0}

    part = int(item["part"])
    rules = speaking.PARTS[part]
    key = (user.id, attempt)
    heard = _transcripts.get(key)
    if heard is None:
        audio = await read_audio(request)
        if len(audio) < 1024:
            raise HTTPException(422, "Yozuv boʼsh. Mikrofonni tekshirib, qayta gapiring.")
        throttle_ai(user.id)
        result = await transcribe_upload(audio, request.headers.get("content-type") or "application/octet-stream")
        duration = float(result.get("duration") or 0)
        if duration > rules["max_seconds"] + speaking.AUDIO_SLACK_SECONDS:
            raise HTTPException(413, f"Javob {rules['max_seconds']} soniyadan oshmasin.")
        transcript = " ".join(str(result.get("text") or "").split())
        if duration < speaking.MIN_AUDIO_SECONDS or len(transcript.split()) < rules["min_words"]:
            raise HTTPException(422, "Cue card boʼyicha kamida 1 daqiqa gapiring — javob juda qisqa chiqdi." if part == 2 else
                                "Gapingiz eshitilmadi. Mikrofonga yaqinroq boʼlib, kamida 2–3 gap bilan javob bering.")
        heard = {"transcript": transcript, "duration": duration, "segments": result.get("segments") or [],
                 "pronunciation": pronunciation.analyse(result.get("words"), result.get("word_confidence"))}
        _remember(key, heard)
    else:
        throttle_ai(user.id)

    signals = speaking.speech_signals(heard["transcript"], heard["duration"], heard["segments"])
    analysis = heard.get("pronunciation")
    system, prompt = speaking.build_feedback_prompt(question=item["question"], transcript=heard["transcript"],
                                                    signals=signals, target_band=user.target_band,
                                                    part=part, points=item.get("points"),
                                                    unclear=analysis["unclear"] if analysis else None)
    try:
        raw = await ollama.chat([{"role": "system", "content": system}, {"role": "user", "content": prompt}],
                                temperature=FEEDBACK_TEMPERATURE)
    except OllamaError as exc:
        raise HTTPException(503, str(exc)) from exc
    feedback = speaking.parse_feedback(raw or "")
    if feedback is None:
        raise HTTPException(502, "AI bahosi tayyorlanmadi. Qayta yuborib koʼring — yozuvingiz saqlangan.")
    feedback["signals"] = signals
    pronunciation.attach_tips(analysis, feedback.pop("pronunciation_tips"))
    feedback["pronunciation"] = analysis

    bands = {column: feedback["criteria"][key]["band"] for key, column in speaking.CRITERIA_COLUMNS.items()}
    row = SpeakingAttempt(user_id=user.id, session=attempt, question_id=item["id"], topic=item["topic"],
                          question=item["question"], transcript=heard["transcript"], duration_seconds=heard["duration"],
                          overall_band=feedback["overall_band"], feedback=feedback, **bands)
    session.add(row)
    try:
        await session.flush()
    except IntegrityError:
        # The same key finished in a parallel request: report that one.
        await session.rollback()
        stored = await session.scalar(select(SpeakingAttempt).where(
            SpeakingAttempt.user_id == user.id, SpeakingAttempt.session == attempt))
        if stored is None:
            raise
        return {**_out(stored), "xp_awarded": 0}
    xp = rules["xp"] if await award(session, user.id, "speaking", attempt, rules["xp"], study_day()) else 0
    await session.commit()
    _transcripts.pop(key, None)
    logger.info("Speaking Part %s baholandi: #%s user=%s band=%s", part, row.id, user.id, row.overall_band)
    return {**_out(row), "xp_awarded": xp}


@router.get("/attempts", summary="Speaking urinishlari tarixi")
async def list_attempts(limit: int = Query(20, ge=1, le=100), user: User = Depends(get_current_user),
                        session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    rows = (await session.scalars(select(SpeakingAttempt).where(SpeakingAttempt.user_id == user.id)
                                  .order_by(SpeakingAttempt.created_at.desc(), SpeakingAttempt.id.desc()).limit(limit))).all()
    return {"attempts": [{k: v for k, v in _out(row).items() if k != "feedback"} for row in rows]}


@router.get("/attempts/{attempt_id}", summary="Bitta Speaking urinishi")
async def get_attempt(attempt_id: int, user: User = Depends(get_current_user),
                      session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await session.scalar(select(SpeakingAttempt).where(SpeakingAttempt.id == attempt_id,
                                                             SpeakingAttempt.user_id == user.id))
    if row is None:
        raise HTTPException(404, "Bunday urinish topilmadi.")
    return _out(row)
