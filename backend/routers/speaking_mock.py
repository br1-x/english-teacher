"""/api/speaking/mock — the full Speaking test: plan, one recorded answer per question, final bands.

The session lives on the server, so a reloaded page resumes at the next unanswered question.
Every answer upload is idempotent per question index; grading is stored once and a retry of
`/finish` returns the stored result.
"""
from __future__ import annotations

import datetime as dt
import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import SpeakingMockSession, User
from routers.speaking import read_audio, transcribe_upload
from services import pronunciation, speaking, speaking_mock
from services.ai_rate_limit import throttle_ai
from services.economy import utcnow
from services.ollama_client import OllamaError, ollama
from services.study_clock import study_day
from services.xp import award

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/speaking/mock", tags=["speaking"])

FOLLOW_UP_TEMPERATURE = 0.5
GRADE_TEMPERATURE = 0.3


def _state(row: SpeakingMockSession, xp: int = 0) -> dict[str, Any]:
    return {
        "id": row.id,
        "status": row.status,
        "plan": [{k: v for k, v in item.items() if k not in ("question_id", "adaptive")} for item in row.plan],
        "answers": row.answers,
        "current": len(row.answers),
        "rules": {str(part): speaking.part_rules(part) for part in speaking.PARTS},
        "closing": speaking_mock.CLOSING,
        "result": row.result,
        "overall_band": row.overall_band,
        "created_at": str(row.created_at),
        "finished_at": str(row.finished_at) if row.finished_at else None,
        "xp_awarded": xp,
    }


async def _owned(session: AsyncSession, user: User, mock_id: int) -> SpeakingMockSession:
    row = await session.scalar(select(SpeakingMockSession).where(
        SpeakingMockSession.id == mock_id, SpeakingMockSession.user_id == user.id))
    if row is None:
        raise HTTPException(404, "Bunday mock topilmadi.")
    return row


async def _active(session: AsyncSession, user: User) -> SpeakingMockSession | None:
    """The learner's unfinished mock; one older than STALE_HOURS is closed as abandoned."""
    row = await session.scalar(select(SpeakingMockSession).where(
        SpeakingMockSession.user_id == user.id, SpeakingMockSession.status == "active")
        .order_by(SpeakingMockSession.id.desc()).limit(1))
    if row is not None and row.created_at < utcnow() - dt.timedelta(hours=speaking_mock.STALE_HOURS):
        row.status = "abandoned"
        await session.commit()
        return None
    return row


@router.get("", summary="Faol Speaking mock va oʼtganlari")
async def overview(user: User = Depends(get_current_user),
                   session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    active = await _active(session, user)
    done = (await session.scalars(select(SpeakingMockSession).where(
        SpeakingMockSession.user_id == user.id, SpeakingMockSession.status == "done")
        .order_by(SpeakingMockSession.id.desc()).limit(10))).all()
    return {"active": _state(active) if active else None,
            "history": [{"id": row.id, "overall_band": row.overall_band, "created_at": str(row.created_at),
                         "bands": {k: v["band"] for k, v in (row.result or {}).get("criteria", {}).items()}}
                        for row in done]}


@router.post("/start", summary="Speaking mockni boshlash yoki davom ettirish")
async def start(user: User = Depends(get_current_user),
                session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    active = await _active(session, user)
    if active is not None:
        return _state(active)
    row = SpeakingMockSession(user_id=user.id, status="active", plan=speaking_mock.build_plan(), answers=[])
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return _state(row)


@router.get("/{mock_id}", summary="Speaking mock holati")
async def get_mock(mock_id: int, user: User = Depends(get_current_user),
                   session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return _state(await _owned(session, user, mock_id))


@router.post("/{mock_id}/abandon", summary="Faol mockni bekor qilish")
async def abandon(mock_id: int, user: User = Depends(get_current_user),
                  session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await _owned(session, user, mock_id)
    if row.status == "active":
        row.status = "abandoned"
        await session.commit()
    return _state(row)


async def _adapt_next(row: SpeakingMockSession, answered: dict[str, Any]) -> None:
    """Rewrites the next Part 3 question as a follow-up to this answer; the bank question stays on any failure."""
    index = len(row.answers)
    if index >= len(row.plan) or not row.plan[index]["adaptive"]:
        return
    card = next(item for item in row.plan if item["part"] == 2)
    system, prompt = speaking_mock.build_follow_up_prompt(
        cue_card=card["question"], question=row.plan[index - 1]["question"],
        answer=answered["transcript"], fallback=row.plan[index]["question"])
    try:
        raw = await ollama.chat([{"role": "system", "content": system}, {"role": "user", "content": prompt}],
                                temperature=FOLLOW_UP_TEMPERATURE)
    except OllamaError as exc:
        logger.info("Part 3 follow-up savoli tuzilmadi: %s", exc)
        return
    question = speaking_mock.parse_follow_up(raw or "")
    if question:
        plan = [dict(item) for item in row.plan]
        plan[index]["question"] = question
        row.plan = plan


async def _record(row: SpeakingMockSession, answer: dict[str, Any], session: AsyncSession) -> None:
    row.answers = [*row.answers, answer]
    await _adapt_next(row, answer)
    await session.commit()


def _check_turn(row: SpeakingMockSession, index: int) -> bool:
    """True when this index is already answered (an idempotent retry); raises when out of turn."""
    if row.status != "active":
        raise HTTPException(409, "Bu mock allaqachon yakunlangan.")
    if index < len(row.answers):
        return True
    if index != len(row.answers) or index >= len(row.plan):
        raise HTTPException(409, "Savollar tartibi buzildi. Sahifani yangilang.")
    return False


@router.post("/{mock_id}/answers", summary="Bitta savolga javob yozuvi")
async def answer(request: Request, mock_id: int, index: int = Query(..., ge=0, le=40),
                 user: User = Depends(get_current_user),
                 session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    """Raw audio body. A retried upload for an already answered index returns the state unchanged."""
    row = await _owned(session, user, mock_id)
    if _check_turn(row, index):
        return _state(row)
    item = row.plan[index]
    rules = speaking.PARTS[item["part"]]
    audio = await read_audio(request)
    if len(audio) < 1024:
        raise HTTPException(422, "Yozuv boʼsh. Mikrofonni tekshirib, qayta gapiring.")
    throttle_ai(user.id)
    heard = await transcribe_upload(audio, request.headers.get("content-type") or "application/octet-stream")
    duration = float(heard.get("duration") or 0)
    if duration > rules["max_seconds"] + speaking.AUDIO_SLACK_SECONDS:
        raise HTTPException(413, f"Javob {rules['max_seconds']} soniyadan oshmasin.")
    transcript = " ".join(str(heard.get("text") or "").split())
    if duration < speaking.MIN_AUDIO_SECONDS or len(transcript.split()) < 2:
        raise HTTPException(422, "Gapingiz eshitilmadi. Qayta gapiring yoki savolni oʼtkazib yuboring.")
    await session.refresh(row)
    if _check_turn(row, index):  # a parallel retry stored this answer meanwhile
        return _state(row)
    analysis = pronunciation.analyse(heard.get("words"), heard.get("word_confidence"))
    await _record(row, {
        "index": index, "transcript": transcript, "duration": round(duration, 1), "skipped": False,
        "signals": speaking.speech_signals(transcript, duration, heard.get("segments") or []),
        "pronunciation": analysis,
    }, session)
    return _state(row)


@router.post("/{mock_id}/answers/{index}/skip", summary="Savolni javobsiz oʼtkazish")
async def skip(mock_id: int, index: int, user: User = Depends(get_current_user),
               session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await _owned(session, user, mock_id)
    if not _check_turn(row, index):
        await _record(row, {"index": index, "transcript": "", "duration": 0, "skipped": True,
                                   "signals": None, "pronunciation": None}, session)
    return _state(row)


@router.post("/{mock_id}/finish", summary="Mockni baholash")
async def finish(mock_id: int, user: User = Depends(get_current_user),
                 session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await _owned(session, user, mock_id)
    if row.result is not None:
        return _state(row)
    if row.status != "active" or len(row.answers) < len(row.plan):
        raise HTTPException(409, "Avval barcha savollarga javob bering.")
    if sum(len(a["transcript"].split()) for a in row.answers) < speaking_mock.MIN_GRADED_WORDS:
        raise HTTPException(422, "Baholash uchun javoblar juda qisqa. Yangi mockni boshlab, toʼliqroq gapiring.")
    throttle_ai(user.id)
    system, prompt = speaking_mock.build_grade_prompt(row.plan, row.answers, user.target_band)
    try:
        raw = await ollama.chat([{"role": "system", "content": system}, {"role": "user", "content": prompt}],
                                temperature=GRADE_TEMPERATURE)
    except OllamaError as exc:
        raise HTTPException(503, str(exc)) from exc
    result = speaking_mock.parse_grade(raw or "", row.plan, row.answers)
    if result is None:
        raise HTTPException(502, "AI bahosi tayyorlanmadi. Qayta urinib koʼring — javoblaringiz saqlangan.")
    await session.refresh(row)
    if row.result is not None:  # a parallel retry finished first
        return _state(row)
    row.result = result
    row.overall_band = result["overall_band"]
    row.status = "done"
    row.finished_at = utcnow()
    xp = speaking_mock.XP_MOCK if await award(session, user.id, "speaking", f"mock:{row.id}",
                                              speaking_mock.XP_MOCK, study_day()) else 0
    await session.commit()
    logger.info("Speaking mock baholandi: #%s user=%s band=%s", row.id, user.id, row.overall_band)
    return _state(row, xp)
