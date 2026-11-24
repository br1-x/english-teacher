"""Friend challenges on a Reading bank test.

A learner shares one finished attempt as a link. A friend who opens it joins the challenge and
takes the same test on the usual Reading test page; their first attempt after joining is the one
compared, question by question. The better result (more correct, then faster) earns XP once.
"""
from __future__ import annotations

import datetime as dt
import secrets
from typing import Any

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from models import ReadingBankAttempt, ReadingChallenge, ReadingChallengeEntry, User
from services import reading_bank
from services.study_clock import study_day
from services.xp import award

WIN_XP = 15
JOIN_DAYS = 14
MAX_SHOWN = 30


def now_utc() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


async def create(session: AsyncSession, user: User, attempt_id: int) -> ReadingChallenge:
    """One challenge per attempt: sharing the same result twice returns the same link."""
    attempt = await session.scalar(select(ReadingBankAttempt).where(
        ReadingBankAttempt.id == attempt_id, ReadingBankAttempt.user_id == user.id))
    if attempt is None or reading_bank.get_test(attempt.test_id) is None:
        raise HTTPException(404, "Bunday urinish topilmadi.")
    await session.execute(insert(ReadingChallenge).values(
        id=secrets.token_urlsafe(12)[:16], test_id=attempt.test_id, creator_id=user.id,
        attempt_id=attempt.id).on_conflict_do_nothing())
    await session.commit()
    return await session.scalar(select(ReadingChallenge).where(ReadingChallenge.attempt_id == attempt.id))


async def get(session: AsyncSession, challenge_id: str) -> ReadingChallenge:
    challenge = await session.get(ReadingChallenge, challenge_id)
    if challenge is None or reading_bank.get_test(challenge.test_id) is None:
        raise HTTPException(404, "Chaqiruv topilmadi.")
    return challenge


def expired(challenge: ReadingChallenge) -> bool:
    return now_utc() > challenge.created_at + dt.timedelta(days=JOIN_DAYS)


async def join(session: AsyncSession, user: User, challenge: ReadingChallenge) -> None:
    if challenge.creator_id == user.id:
        return
    if expired(challenge):
        raise HTTPException(410, "Chaqiruv muddati tugagan.")
    await session.execute(insert(ReadingChallengeEntry).values(
        challenge_id=challenge.id, user_id=user.id).on_conflict_do_nothing())
    await session.commit()


def _better(a: ReadingBankAttempt, b: ReadingBankAttempt) -> ReadingBankAttempt | None:
    if (a.correct, -a.duration_seconds) == (b.correct, -b.duration_seconds):
        return None
    return a if (a.correct, -a.duration_seconds) > (b.correct, -b.duration_seconds) else b


async def settle(session: AsyncSession, challenge: ReadingChallenge, creator: ReadingBankAttempt) -> None:
    """Link each friend's first attempt after joining; the winner of each pair gets XP once."""
    entries = (await session.scalars(select(ReadingChallengeEntry).where(
        ReadingChallengeEntry.challenge_id == challenge.id, ReadingChallengeEntry.attempt_id.is_(None)))).all()
    for entry in entries:
        entry.attempt_id = await session.scalar(select(ReadingBankAttempt.id).where(
            ReadingBankAttempt.user_id == entry.user_id, ReadingBankAttempt.test_id == challenge.test_id,
            # datetime() on both sides: stored defaults lack the microseconds that bound values carry.
            func.datetime(ReadingBankAttempt.created_at) >= func.datetime(entry.joined_at))
            .order_by(ReadingBankAttempt.id).limit(1))
        if entry.attempt_id is None:
            continue
        friend = await session.get(ReadingBankAttempt, entry.attempt_id)
        winner = _better(creator, friend)
        if winner is not None:
            await award(session, winner.user_id, "reading_challenge", f"{challenge.id}:{entry.user_id}", WIN_XP,
                        study_day())
    await session.commit()


def _side(name: str | None, attempt: ReadingBankAttempt | None, test: dict[str, Any], reveal: bool) -> dict[str, Any]:
    if attempt is None:
        return {"name": name, "finished": False}
    side = {"name": name, "finished": True, "correct": attempt.correct, "total": attempt.total, "band": attempt.band,
            "duration_seconds": attempt.duration_seconds}
    if reveal:
        results = reading_bank.grade(test, attempt.answers or {})["results"]
        side["questions"] = {number: row["correct"] for number, row in results.items()}
    return side


async def view(session: AsyncSession, user: User, challenge: ReadingChallenge) -> dict[str, Any]:
    """Creator: every friend so far. Friend: the creator; per-question results once both finished."""
    test = reading_bank.get_test(challenge.test_id)
    creator_attempt = await session.get(ReadingBankAttempt, challenge.attempt_id)
    await settle(session, challenge, creator_attempt)
    creator = await session.get(User, challenge.creator_id)
    entries = (await session.execute(
        select(ReadingChallengeEntry, User.name).join(User, User.id == ReadingChallengeEntry.user_id)
        .where(ReadingChallengeEntry.challenge_id == challenge.id).order_by(ReadingChallengeEntry.id))).all()
    role = "creator" if challenge.creator_id == user.id else \
        "friend" if any(entry.user_id == user.id for entry, _ in entries) else "guest"
    attempts = {entry.user_id: await session.get(ReadingBankAttempt, entry.attempt_id) if entry.attempt_id else None
                for entry, _ in entries}
    if role == "creator":
        me = _side(creator.name if creator else None, creator_attempt, test, True)
        rivals = [_side(name, attempts[entry.user_id], test, True) for entry, name in entries[:MAX_SHOWN]]
    else:
        own = attempts.get(user.id)
        me = _side(user.name, own, test, own is not None)
        rivals = [_side(creator.name if creator else None, creator_attempt, test, own is not None)]
    return {"id": challenge.id, "role": role, "test": reading_bank.summary(test), "expired": expired(challenge),
            "created_at": challenge.created_at.isoformat() + "Z", "me": me, "rivals": rivals,
            "friends": len(entries), "win_xp": WIN_XP}


async def mine(session: AsyncSession, user: User, limit: int = 20) -> list[ReadingChallenge]:
    joined = select(ReadingChallengeEntry.challenge_id).where(ReadingChallengeEntry.user_id == user.id)
    return list((await session.scalars(select(ReadingChallenge).where(
        (ReadingChallenge.creator_id == user.id) | ReadingChallenge.id.in_(joined))
        .order_by(ReadingChallenge.created_at.desc()).limit(limit))).all())
