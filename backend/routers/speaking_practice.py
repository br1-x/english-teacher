"""/api/speaking/shadowing and /api/speaking/pictures — short recorded speaking drills.

Both store one `SpeakingPracticeAttempt` per upload; the client's `attempt` key makes a retried
upload return the stored result. XP is awarded once per item and study day.
"""
from __future__ import annotations

import datetime as dt
import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import ShadowingCustomSet, SpeakingPracticeAttempt, User
from routers.speaking import read_audio, transcribe_upload
from services import picture_speaking, pronunciation, shadowing, speaking
from services.ai_rate_limit import throttle_ai
from services.ollama_client import OllamaError, ollama
from services.study_clock import study_day
from services.xp import award

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/speaking", tags=["speaking"])

PICTURE_TEMPERATURE = 0.4
CUSTOM_TEMPERATURE = 0.7


async def _stored(session: AsyncSession, user: User, attempt: str) -> SpeakingPracticeAttempt | None:
    return await session.scalar(select(SpeakingPracticeAttempt).where(
        SpeakingPracticeAttempt.user_id == user.id, SpeakingPracticeAttempt.session == attempt))


async def _heard(request: Request, user: User, max_seconds: int) -> dict[str, Any]:
    audio = await read_audio(request)
    if len(audio) < 1024:
        raise HTTPException(422, "Yozuv boʼsh. Mikrofonni tekshirib, qayta gapiring.")
    throttle_ai(user.id)
    heard = await transcribe_upload(audio, request.headers.get("content-type") or "application/octet-stream")
    if float(heard.get("duration") or 0) > max_seconds + speaking.AUDIO_SLACK_SECONDS:
        raise HTTPException(413, f"Yozuv {max_seconds} soniyadan oshmasin.")
    heard["text"] = " ".join(str(heard.get("text") or "").split())
    if not heard["text"]:
        raise HTTPException(422, "Gapingiz eshitilmadi. Mikrofonga yaqinroq boʼlib, qayta urinib koʼring.")
    return heard


async def _save(session: AsyncSession, row: SpeakingPracticeAttempt, user: User, xp_ref: str | None,
                xp_amount: int) -> dict[str, Any]:
    """Stores the attempt (a parallel duplicate returns the first one) and awards XP once per item and day."""
    session.add(row)
    try:
        await session.flush()
    except IntegrityError:
        await session.rollback()
        stored = await _stored(session, user, row.session)
        if stored is None:
            raise
        return {**stored.result, "xp_awarded": 0}
    xp = 0
    if xp_ref and await award(session, user.id, "speaking", f"{xp_ref}:{study_day().isoformat()}", xp_amount, study_day()):
        xp = xp_amount
    await session.commit()
    return {**row.result, "xp_awarded": xp}


# ---------------------------------------------------------------------------
#  Shadowing
# ---------------------------------------------------------------------------

async def _custom_sets(session: AsyncSession, user: User) -> list[ShadowingCustomSet]:
    rows = await session.scalars(select(ShadowingCustomSet).where(ShadowingCustomSet.user_id == user.id)
                                 .order_by(ShadowingCustomSet.created_at.desc(), ShadowingCustomSet.id.desc()))
    return list(rows)


async def _custom_set(session: AsyncSession, user: User, set_id: str) -> ShadowingCustomSet | None:
    row_id = shadowing.parse_custom_id(set_id)
    if row_id is None:
        return None
    return await session.scalar(select(ShadowingCustomSet).where(ShadowingCustomSet.id == row_id,
                                                                 ShadowingCustomSet.user_id == user.id))


async def _best_scores(session: AsyncSession, user: User) -> dict[str, float]:
    rows = await session.execute(select(SpeakingPracticeAttempt.item_id, func.max(SpeakingPracticeAttempt.score))
                                 .where(SpeakingPracticeAttempt.user_id == user.id,
                                        SpeakingPracticeAttempt.kind == "shadowing")
                                 .group_by(SpeakingPracticeAttempt.item_id))
    return {item: score for item, score in rows}


@router.get("/shadowing", summary="Shadowing toʼplamlari va eng yaxshi natijalar")
async def shadowing_sets(user: User = Depends(get_current_user),
                         session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    best = await _best_scores(session, user)
    return {"sets": shadowing.sets_payload(best), "speeds": shadowing.SPEEDS,
            "custom": [shadowing.custom_payload(row, best) for row in await _custom_sets(session, user)],
            "levels": shadowing.LEVELS, "custom_per_day": shadowing.CUSTOM_PER_DAY,
            "max_seconds": shadowing.MAX_SECONDS, "pass_accuracy": shadowing.PASS_ACCURACY}


class CustomSetIn(BaseModel):
    topic: str = Field(min_length=shadowing.TOPIC_MIN, max_length=200)
    level: str = "B1"


@router.post("/shadowing/custom", summary="Oʼz mavzuingiz boʼyicha AI shadowing toʼplami")
async def create_custom_set(body: CustomSetIn, user: User = Depends(get_current_user),
                            session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    topic = shadowing.clean_topic(body.topic)
    if len(topic) < shadowing.TOPIC_MIN:
        raise HTTPException(422, "Mavzuni yozing, masalan: Negotiation with a logistics broker.")
    if body.level not in shadowing.LEVELS:
        raise HTTPException(422, "Daraja notoʼgʼri.")
    since = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) - dt.timedelta(days=1)
    made_today = await session.scalar(select(func.count(ShadowingCustomSet.id)).where(
        ShadowingCustomSet.user_id == user.id, ShadowingCustomSet.created_at >= since))
    if (made_today or 0) >= shadowing.CUSTOM_PER_DAY:
        raise HTTPException(429, f"Bir kunda {shadowing.CUSTOM_PER_DAY} ta mavzu yaratish mumkin. Ertaga yana urinib koʼring.")
    throttle_ai(user.id)
    system, prompt = shadowing.build_custom_prompt(topic, body.level)
    parsed = None
    for _ in range(2):
        try:
            parsed = shadowing.parse_custom(await ollama.chat(
                [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
                temperature=CUSTOM_TEMPERATURE) or "")
        except OllamaError as exc:
            logger.info("Shadowing mavzusi yaratilmadi: %s", exc)
            raise HTTPException(503, "AI hozir band. Bir ozdan keyin qayta urinib koʼring.") from exc
        if parsed:
            break
    if not parsed:
        raise HTTPException(502, "AI bu mavzuga mos gaplar yoza olmadi. Mavzuni aniqroq yozib koʼring.")
    row = ShadowingCustomSet(user_id=user.id, topic=topic, title=parsed["title"], level=body.level,
                             sentences=parsed["sentences"])
    session.add(row)
    await session.flush()
    kept = (await _custom_sets(session, user))[shadowing.CUSTOM_KEPT:]
    if kept:
        await session.execute(delete(ShadowingCustomSet).where(ShadowingCustomSet.id.in_([old.id for old in kept])))
    await session.commit()
    return shadowing.custom_payload(row, {})


@router.delete("/shadowing/custom/{set_id}", summary="Oʼz shadowing mavzusini oʼchirish")
async def delete_custom_set(set_id: str, user: User = Depends(get_current_user),
                            session: AsyncSession = Depends(get_session)) -> dict[str, bool]:
    row = await _custom_set(session, user, set_id)
    if row is None:
        raise HTTPException(404, "Bunday mavzu topilmadi.")
    await session.delete(row)
    await session.commit()
    return {"ok": True}


@router.post("/shadowing/attempts", summary="Shadowing: gapni takrorlagan yozuv")
async def shadowing_attempt(request: Request, set_id: str = Query(..., alias="set", max_length=32),
                            index: int = Query(..., ge=0, le=50),
                            attempt: str = Query(..., min_length=8, max_length=64),
                            user: User = Depends(get_current_user),
                            session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    item_id = f"{set_id}:{index}"
    sentence = shadowing.sentence_index().get(item_id)
    if sentence is None and (custom := await _custom_set(session, user, set_id)) is not None:
        sentence = custom.sentences[index] if index < len(custom.sentences) else None
    if sentence is None:
        raise HTTPException(404, "Bunday gap topilmadi.")
    stored = await _stored(session, user, attempt)
    if stored is not None:
        return {**stored.result, "xp_awarded": 0}
    heard = await _heard(request, user, shadowing.MAX_SECONDS)
    result = {
        "item_id": item_id, "sentence": sentence, "transcript": heard["text"],
        **pronunciation.compare(sentence, heard["text"]),
        "pronunciation": pronunciation.analyse(heard.get("words"), heard.get("word_confidence")),
    }
    row = SpeakingPracticeAttempt(user_id=user.id, session=attempt, kind="shadowing", item_id=item_id,
                                  transcript=heard["text"], score=result["accuracy"], result=result)
    passed = result["accuracy"] >= shadowing.PASS_ACCURACY
    return await _save(session, row, user, f"shadow:{item_id}" if passed else None, shadowing.XP_PER_SENTENCE)


# ---------------------------------------------------------------------------
#  Picture description
# ---------------------------------------------------------------------------

@router.get("/pictures", summary="Rasmni tasvirlash: rasmlar roʼyxati")
async def pictures(user: User = Depends(get_current_user),
                   session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    rows = await session.execute(select(SpeakingPracticeAttempt.item_id, func.count(SpeakingPracticeAttempt.id))
                                 .where(SpeakingPracticeAttempt.user_id == user.id,
                                        SpeakingPracticeAttempt.kind == "picture")
                                 .group_by(SpeakingPracticeAttempt.item_id))
    tries = {item: count for item, count in rows}
    return {"pictures": [{**picture_speaking.public(p), "attempts": tries.get(p["id"], 0)}
                         for p in picture_speaking.PICTURES],
            "max_seconds": picture_speaking.MAX_SECONDS, "ideal_seconds": picture_speaking.IDEAL_SECONDS}


@router.post("/pictures/{picture_id}/attempts", summary="Rasmni tasvirlagan yozuv")
async def picture_attempt(request: Request, picture_id: str,
                          attempt: str = Query(..., min_length=8, max_length=64),
                          user: User = Depends(get_current_user),
                          session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    picture = picture_speaking.PICTURE_INDEX.get(picture_id)
    if picture is None:
        raise HTTPException(404, "Bunday rasm topilmadi.")
    stored = await _stored(session, user, attempt)
    if stored is not None:
        return {**stored.result, "xp_awarded": 0}
    heard = await _heard(request, user, picture_speaking.MAX_SECONDS)
    if len(heard["text"].split()) < picture_speaking.MIN_WORDS:
        raise HTTPException(422, "Juda qisqa. Rasmdagi narsalarni 3–4 gap bilan tasvirlang.")
    matched = picture_speaking.match_words(picture, heard["text"])
    system, prompt = picture_speaking.build_feedback_prompt(picture, heard["text"], **matched)
    try:
        feedback = picture_speaking.parse_feedback(await ollama.chat(
            [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            temperature=PICTURE_TEMPERATURE) or "")
    except OllamaError as exc:
        # The word check still works without the AI; only the comments are missing.
        logger.info("Rasm tasviri AI izohisiz qoldi: %s", exc)
        feedback = None
    result = {
        "picture_id": picture_id, "transcript": heard["text"], "duration": round(float(heard.get("duration") or 0), 1),
        **matched, "feedback": feedback,
        "pronunciation": pronunciation.analyse(heard.get("words"), heard.get("word_confidence")),
    }
    row = SpeakingPracticeAttempt(user_id=user.id, session=attempt, kind="picture", item_id=picture_id,
                                  transcript=heard["text"], score=float(len(matched["used"])), result=result)
    return await _save(session, row, user, f"picture:{picture_id}", picture_speaking.XP_PER_PICTURE)
