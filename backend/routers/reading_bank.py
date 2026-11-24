"""/api/reading-bank — imported IELTS Reading practice tests: list, take, submit, review."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import ReadingBankAttempt, User
from services import reading_bank
from services.study_clock import study_day
from services.xp import award

router = APIRouter(prefix="/api/reading-bank", tags=["reading-bank"])


class Submission(BaseModel):
    attempt: str = Field(..., min_length=8, max_length=64)
    answers: dict[str, Any] = Field(default_factory=dict)
    duration_seconds: int = Field(0, ge=0, le=6 * 3600)


def _test_or_404(test_id: str) -> dict[str, Any]:
    test = reading_bank.get_test(test_id)
    if test is None:
        raise HTTPException(404, "Bunday Reading testi topilmadi.")
    return test


def _result(test: dict[str, Any], row: ReadingBankAttempt, xp: int = 0) -> dict[str, Any]:
    graded = reading_bank.grade(test, row.answers or {})
    return {"id": row.id, "test_id": row.test_id, "answers": row.answers, "duration_seconds": row.duration_seconds,
            "created_at": str(row.created_at), "xp_awarded": xp, **reading_bank.review(test, graded)}


@router.get("", summary="Reading testlari roʼyxati")
async def list_tests(user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    rows = (await session.execute(
        select(ReadingBankAttempt.test_id, func.max(ReadingBankAttempt.correct), func.count(ReadingBankAttempt.id),
               func.max(ReadingBankAttempt.band))
        .where(ReadingBankAttempt.user_id == user.id).group_by(ReadingBankAttempt.test_id))).all()
    best = {test_id: {"correct": correct, "attempts": count, "band": band} for test_id, correct, count, band in rows}
    data = reading_bank.bank()
    return {"source": data["source"],
            "tests": [{**reading_bank.summary(t), "best": best.get(t["id"])} for t in data["tests"]]}


@router.get("/attempts/{attempt_id}", summary="Bitta urinish natijasi")
async def get_attempt(attempt_id: int, user: User = Depends(get_current_user),
                      session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await session.scalar(select(ReadingBankAttempt).where(ReadingBankAttempt.id == attempt_id,
                                                                ReadingBankAttempt.user_id == user.id))
    if row is None:
        raise HTTPException(404, "Bunday urinish topilmadi.")
    return _result(_test_or_404(row.test_id), row)


@router.get("/{test_id}", summary="Reading testi (javoblarsiz)")
async def get_test(test_id: str, user: User = Depends(get_current_user),
                   session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    test = _test_or_404(test_id)
    last = await session.scalar(select(ReadingBankAttempt.id).where(
        ReadingBankAttempt.user_id == user.id, ReadingBankAttempt.test_id == test_id)
        .order_by(ReadingBankAttempt.id.desc()).limit(1))
    return {**reading_bank.public_test(test), "last_attempt_id": last}


@router.post("/{test_id}/submit", summary="Javoblarni yuborish va tekshirish")
async def submit(test_id: str, body: Submission, user: User = Depends(get_current_user),
                 session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    test = _test_or_404(test_id)
    stored = await session.scalar(select(ReadingBankAttempt).where(
        ReadingBankAttempt.user_id == user.id, ReadingBankAttempt.session == body.attempt))
    if stored is not None:
        return _result(test, stored)
    answers = reading_bank.clean_answers(test, body.answers)
    graded = reading_bank.grade(test, answers)
    row = ReadingBankAttempt(user_id=user.id, session=body.attempt, test_id=test_id, answers=answers,
                             correct=graded["correct"], total=graded["total"], band=graded["band"],
                             duration_seconds=body.duration_seconds)
    session.add(row)
    try:
        await session.flush()
    except IntegrityError:
        await session.rollback()
        stored = await session.scalar(select(ReadingBankAttempt).where(
            ReadingBankAttempt.user_id == user.id, ReadingBankAttempt.session == body.attempt))
        if stored is None:
            raise
        return _result(test, stored)
    # XP once per test per day, and only for a real attempt (at least a third answered).
    xp = 0
    if len(answers) * 3 >= graded["total"]:
        amount = reading_bank.XP[test["kind"]]
        day = study_day()
        if await award(session, user.id, "reading_bank", f"{test_id}:{day.isoformat()}", amount, day):
            xp = amount
    await session.commit()
    await session.refresh(row)
    return _result(test, row, xp)
