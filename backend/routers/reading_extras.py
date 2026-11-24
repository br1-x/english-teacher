"""Reading practice built on the imported test bank: question-type drills, skimming speed,
the weekly championship and friend challenges."""
from __future__ import annotations

import datetime as dt
import random
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import ReadingDrillAttempt, ReadingSkimAttempt, User
from services import reading_challenges, reading_drills, reading_weekly, skimming
from services.ai_rate_limit import throttle_ai
from services.study_clock import study_day
from services.xp import award

router = APIRouter(prefix="/api", tags=["reading-extras"])

SKIM_GRACE_SECONDS = 5


class DrillSubmission(BaseModel):
    attempt: str = Field(..., min_length=8, max_length=64)
    answers: dict[str, Any] = Field(default_factory=dict)
    duration_seconds: int = Field(0, ge=0, le=3 * 3600)


class SkimStart(BaseModel):
    session: str = Field(..., min_length=8, max_length=64)


class SkimSubmission(BaseModel):
    picks: list[int | None] = Field(default_factory=list, max_length=10)


class ChallengeCreate(BaseModel):
    attempt_id: int


# --------------------------------------------------------------------------- question-type drills

def _drill_or_404(drill_id: str) -> dict[str, Any]:
    drill = reading_drills.get_drill(drill_id)
    if drill is None:
        raise HTTPException(404, "Bunday mashq topilmadi.")
    return drill


def _drill_result(drill: dict[str, Any], row: ReadingDrillAttempt, xp: int = 0) -> dict[str, Any]:
    _, review = reading_drills.grade(drill, row.answers or {})
    return {"id": row.id, "drill_id": row.drill_id, "kind": row.kind, "answers": row.answers,
            "duration_seconds": row.duration_seconds, "xp_awarded": xp, **review}


@router.get("/reading-drills", summary="Savol turlari boʼyicha mashqlar")
async def drill_kinds(user: User = Depends(get_current_user),
                      session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    rows = (await session.execute(
        select(ReadingDrillAttempt.kind, func.count(func.distinct(ReadingDrillAttempt.drill_id)),
               func.sum(ReadingDrillAttempt.correct), func.sum(ReadingDrillAttempt.total))
        .where(ReadingDrillAttempt.user_id == user.id).group_by(ReadingDrillAttempt.kind))).all()
    mine = {kind: {"done": done, "correct": int(correct or 0), "total": int(total or 0)}
            for kind, done, correct, total in rows}
    counts = reading_drills.kind_counts()
    return {"kinds": [{"kind": kind, "label": label, "drills": counts[kind],
                       **mine.get(kind, {"done": 0, "correct": 0, "total": 0})}
                      for kind, label in reading_drills.KINDS.items() if counts[kind]]}


@router.get("/reading-drills/kind/{kind}/next", summary="Shu turdagi keyingi mashq (javoblarsiz)")
async def next_drill(kind: str, exclude: str | None = None, user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    pool = [d for d in reading_drills.drills() if d["kind"] == kind]
    if not pool:
        raise HTTPException(404, "Bu turdagi mashqlar topilmadi.")
    done = set((await session.scalars(select(ReadingDrillAttempt.drill_id).where(
        ReadingDrillAttempt.user_id == user.id, ReadingDrillAttempt.kind == kind))).all())
    fresh = [d for d in pool if d["id"] not in done and d["id"] != exclude]
    choices = fresh or [d for d in pool if d["id"] != exclude] or pool
    return {**reading_drills.public_drill(random.choice(choices)), "remaining": len(fresh)}


@router.post("/reading-drills/{drill_id}/submit", summary="Mashq javoblarini tekshirish")
async def submit_drill(drill_id: str, body: DrillSubmission, user: User = Depends(get_current_user),
                       session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    drill = _drill_or_404(drill_id)
    answers, review = reading_drills.grade(drill, body.answers)
    inserted = await session.execute(insert(ReadingDrillAttempt).values(
        user_id=user.id, session=body.attempt, drill_id=drill_id, kind=drill["kind"], answers=answers,
        correct=review["correct"], total=review["total"], duration_seconds=body.duration_seconds)
        .on_conflict_do_nothing())
    row = await session.scalar(select(ReadingDrillAttempt).where(
        ReadingDrillAttempt.user_id == user.id, ReadingDrillAttempt.session == body.attempt))
    if row.drill_id != drill_id:
        raise HTTPException(409, "Bu urinish kaliti boshqa mashqqa tegishli.")
    xp = 0
    # XP once per drill per day, for a fully answered drill with at least one right answer.
    answered = sum(len(key.split("_")) for key in answers)
    if inserted.rowcount and review["correct"] and answered >= review["total"]:
        day = study_day()
        if await award(session, user.id, "reading_drill", f"{drill_id}:{day.isoformat()}", reading_drills.XP, day):
            xp = reading_drills.XP
    await session.commit()
    return _drill_result(drill, row, xp)


# --------------------------------------------------------------------------- skimming

def _skim_state(row: ReadingSkimAttempt) -> dict[str, Any]:
    found = skimming.find(row.test_id, row.part)
    if found is None:
        raise HTTPException(404, "Bu matn endi mavjud emas.")
    test, part = found
    elapsed = (skimming.now_utc() - row.created_at).total_seconds()
    left = max(0, row.read_seconds - int(elapsed))
    state: dict[str, Any] = {"session": row.session, "test_id": test["id"], "label": test["label"],
                             "source_name": test["source_name"], "source_url": test["source_url"],
                             "read_seconds": row.read_seconds, "seconds_left": left,
                             "questions": skimming.public_questions(row.questions), "submitted": row.picks is not None}
    # The passage is only served while the reading window is open, and again after submitting.
    if row.picks is not None:
        graded = skimming.grade(row.questions, row.picks)
        state.update(passage_html=skimming.reading_html(part), title=part["title"], xp_awarded=row.xp_awarded, **graded)
    elif elapsed < row.read_seconds + SKIM_GRACE_SECONDS:
        state["passage_html"] = skimming.reading_html(part)
    return state


async def _skim_row(session: AsyncSession, user: User, key: str) -> ReadingSkimAttempt | None:
    return await session.scalar(select(ReadingSkimAttempt).where(
        ReadingSkimAttempt.user_id == user.id, ReadingSkimAttempt.session == key))


@router.post("/skimming/start", summary="Skimming raundini boshlash")
async def skim_start(body: SkimStart, user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await _skim_row(session, user, body.session)
    if row is not None:
        return _skim_state(row)
    passages = skimming.passages()
    if not passages:
        raise HTTPException(404, "Hozircha Reading matnlari yuklanmagan.")
    seen = set((await session.execute(select(ReadingSkimAttempt.test_id, ReadingSkimAttempt.part).where(
        ReadingSkimAttempt.user_id == user.id))).all())
    rng = random.Random()
    fresh = [item for item in passages if (item[0]["id"], item[1]["number"]) not in seen]
    test, part = rng.choice(fresh or passages)
    throttle_ai(user.id)
    questions = await skimming.question_set(session, test, part) or skimming.title_question(test, part, rng)
    if not questions:
        raise HTTPException(503, "Savollarni tayyorlab boʼlmadi. Birozdan soʼng qayta urinib koʼring.")
    await session.execute(insert(ReadingSkimAttempt).values(
        user_id=user.id, session=body.session, test_id=test["id"], part=part["number"],
        read_seconds=skimming.read_seconds(skimming.passage_text(part)),
        questions=skimming.shuffled(questions, rng), xp_awarded=0).on_conflict_do_nothing())
    await session.commit()
    return _skim_state(await _skim_row(session, user, body.session))


@router.get("/skimming/{key}", summary="Skimming raundi holati")
async def skim_get(key: str, user: User = Depends(get_current_user),
                   session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await _skim_row(session, user, key)
    if row is None:
        raise HTTPException(404, "Raund topilmadi.")
    return _skim_state(row)


@router.post("/skimming/{key}/submit", summary="Skimming javoblarini tekshirish")
async def skim_submit(key: str, body: SkimSubmission, user: User = Depends(get_current_user),
                      session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await _skim_row(session, user, key)
    if row is None:
        raise HTTPException(404, "Raund topilmadi.")
    if row.picks is None:
        graded = skimming.grade(row.questions, body.picks)
        row.picks = [r["pick"] for r in graded["results"]]
        row.correct = graded["correct"]
        row.submitted_at = skimming.now_utc()
        day = study_day()
        if graded["correct"] and await award(session, user.id, "skimming",
                                             f"{row.test_id}:{row.part}:{day.isoformat()}", skimming.XP, day):
            row.xp_awarded = skimming.XP
        await session.commit()
    return _skim_state(row)


# --------------------------------------------------------------------------- weekly championship

@router.get("/reading-weekly", summary="Haftalik Reading chempionati")
async def weekly(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await reading_weekly.board(session, user, study_day())


# --------------------------------------------------------------------------- friend challenges

@router.post("/reading-challenges", summary="Natijadan doʼstga chaqiruv yaratish")
async def challenge_create(body: ChallengeCreate, user: User = Depends(get_current_user),
                           session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    challenge = await reading_challenges.create(session, user, body.attempt_id)
    return await reading_challenges.view(session, user, challenge)


@router.get("/reading-challenges", summary="Mening chaqiruvlarim")
async def challenge_list(user: User = Depends(get_current_user),
                         session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return {"challenges": [await reading_challenges.view(session, user, c)
                           for c in await reading_challenges.mine(session, user)]}


@router.get("/reading-challenges/{challenge_id}", summary="Chaqiruv va solishtirish")
async def challenge_get(challenge_id: str, user: User = Depends(get_current_user),
                        session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    challenge = await reading_challenges.get(session, challenge_id)
    return await reading_challenges.view(session, user, challenge)


@router.post("/reading-challenges/{challenge_id}/join", summary="Chaqiruvni qabul qilish")
async def challenge_join(challenge_id: str, user: User = Depends(get_current_user),
                         session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    challenge = await reading_challenges.get(session, challenge_id)
    await reading_challenges.join(session, user, challenge)
    return await reading_challenges.view(session, user, challenge)
