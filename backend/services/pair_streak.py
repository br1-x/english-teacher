"""Pair streak: two learners share one flame that grows only on study days both of them were active.

A learner has at most one pending or active pair at a time. Partners see each other's display
name and whether the other studied today, never usernames or other progress.
"""
from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import PairStreak, User
from services.economy import EconomyError, utcnow
from services.engagement import daily_minutes
from services.study_clock import study_day

OPEN = ("pending", "active")
HISTORY_DAYS = 366


def _mine(user_id: int):
    return or_(PairStreak.inviter_id == user_id, PairStreak.invitee_id == user_id)


async def _open_pair(session: AsyncSession, user_id: int, statuses=("active",)) -> PairStreak | None:
    return await session.scalar(select(PairStreak).where(_mine(user_id), PairStreak.status.in_(statuses))
                                .order_by(PairStreak.id.desc()))


async def invite(session: AsyncSession, user: User, username: str) -> dict[str, Any]:
    login = username.strip().lstrip("@").lower()
    friend = await session.scalar(select(User).where(User.username == login)) if login else None
    if friend is None:
        raise EconomyError("Bu login bilan oʼquvchi topilmadi.", 404, "not_found")
    if friend.id == user.id:
        raise EconomyError("Oʼzingizni taklif qila olmaysiz — doʼstingiz loginini yozing.", 400, "self")
    if await _open_pair(session, user.id):
        raise EconomyError("Sizda juftlik seriyasi bor. Yangi doʼstni taklif qilish uchun avval undan chiqing.", 409, "busy")
    if await _open_pair(session, friend.id):
        raise EconomyError("Bu doʼstingizda allaqachon juftlik seriyasi bor.", 409, "friend_busy")
    outgoing = await session.scalar(select(PairStreak).where(
        PairStreak.inviter_id == user.id, PairStreak.status == "pending"))
    if outgoing is not None:
        if outgoing.invitee_id == friend.id:
            return await summary(session, user)
        outgoing.status, outgoing.ended_at = "ended", utcnow()
    # They already invited me: inviting back accepts.
    reverse = await session.scalar(select(PairStreak).where(
        PairStreak.inviter_id == friend.id, PairStreak.invitee_id == user.id, PairStreak.status == "pending"))
    if reverse is not None:
        return await respond(session, user, reverse.id, True)
    session.add(PairStreak(inviter_id=user.id, invitee_id=friend.id, status="pending"))
    await session.commit()
    return await summary(session, user)


async def respond(session: AsyncSession, user: User, pair_id: int, accept: bool, today: dt.date | None = None) -> dict[str, Any]:
    pair = await session.scalar(select(PairStreak).where(PairStreak.id == pair_id, PairStreak.invitee_id == user.id))
    if pair is None:
        raise EconomyError("Taklif topilmadi.", 404, "not_found")
    if pair.status == "pending":
        if accept:
            if await _open_pair(session, user.id) or await _open_pair(session, pair.inviter_id):
                raise EconomyError("Kimdadir allaqachon juftlik seriyasi bor.", 409, "busy")
            pair.status, pair.accepted_day = "active", today or study_day()
            # Every other pending invitation of either partner is closed.
            others = await session.scalars(select(PairStreak).where(
                PairStreak.id != pair.id, PairStreak.status == "pending",
                or_(_mine(user.id), _mine(pair.inviter_id))))
            for other in others:
                other.status, other.ended_at = "ended", utcnow()
        else:
            pair.status, pair.ended_at = "declined", utcnow()
        await session.commit()
    return await summary(session, user, today)


async def leave(session: AsyncSession, user: User, pair_id: int) -> dict[str, Any]:
    pair = await session.scalar(select(PairStreak).where(PairStreak.id == pair_id, _mine(user.id),
                                                         PairStreak.status.in_(OPEN)))
    if pair is None:
        raise EconomyError("Juftlik topilmadi.", 404, "not_found")
    pair.status, pair.ended_at = "ended", utcnow()
    await session.commit()
    return await summary(session, user)


def shared_streak(mine: set[dt.date], theirs: set[dt.date], since: dt.date, today: dt.date) -> int:
    """Consecutive days (ending today, or yesterday while today is still open) both studied, from `since`."""
    both = {day for day in mine & theirs if since <= day <= today}
    cursor = today if today in both else today - dt.timedelta(days=1)
    count = 0
    while cursor in both:
        count += 1
        cursor -= dt.timedelta(days=1)
    return count


async def _active_days(session: AsyncSession, user_id: int, since: dt.date) -> set[dt.date]:
    return {day for day, minutes in (await daily_minutes(session, user_id, since)).items() if minutes > 0}


async def summary(session: AsyncSession, user: User, today: dt.date | None = None) -> dict[str, Any]:
    today = today or study_day()
    result: dict[str, Any] = {"pair": None, "incoming": [], "outgoing": None}
    pair = await _open_pair(session, user.id)
    if pair is not None:
        partner = await session.get(User, pair.invitee_id if pair.inviter_id == user.id else pair.inviter_id)
        since = max(pair.accepted_day or today, today - dt.timedelta(days=HISTORY_DAYS))
        mine = await _active_days(session, user.id, since)
        theirs = await _active_days(session, partner.id, since)
        week = [today - dt.timedelta(days=offset) for offset in range(6, -1, -1)]
        result["pair"] = {
            "id": pair.id, "partner_name": partner.name, "since": (pair.accepted_day or today).isoformat(),
            "streak_days": shared_streak(mine, theirs, since, today),
            "me_today": today in mine, "partner_today": today in theirs,
            "week": [{"date": day.isoformat(), "me": day in mine, "partner": day in theirs,
                      "both": day in mine and day in theirs and day >= since} for day in week],
        }
    for row in (await session.scalars(select(PairStreak).where(
            PairStreak.invitee_id == user.id, PairStreak.status == "pending").order_by(PairStreak.id))).all():
        inviter = await session.get(User, row.inviter_id)
        result["incoming"].append({"id": row.id, "name": inviter.name})
    outgoing = await session.scalar(select(PairStreak).where(PairStreak.inviter_id == user.id, PairStreak.status == "pending"))
    if outgoing is not None:
        invitee = await session.get(User, outgoing.invitee_id)
        result["outgoing"] = {"id": outgoing.id, "name": invitee.name}
    return result
