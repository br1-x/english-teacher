"""Weekly goal: active study days and XP per Monday–Sunday week (Tashkent), with a bonus when met."""
from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from models import LearnerGoal, User, WeeklyGoalWin, XpEvent
from services.engagement import daily_minutes, week_start
from services.study_clock import study_day
from services.xp import award, sync_xp

DAY_OPTIONS = (3, 4, 5, 6, 7)
XP_OPTIONS = (100, 150, 250, 400, 600)
BONUS_XP = 50


class GoalError(ValueError):
    pass


async def _week_progress(session: AsyncSession, user_id: int, start: dt.date, last: dt.date) -> tuple[list[dict[str, Any]], int]:
    minutes = await daily_minutes(session, user_id, start)
    days = [{'date': (day := start + dt.timedelta(days=offset)).isoformat(),
             'active': minutes.get(day, 0) > 0 and day <= last} for offset in range(7)]
    xp = int(await session.scalar(select(func.coalesce(func.sum(XpEvent.amount), 0)).where(
        XpEvent.user_id == user_id, XpEvent.day >= start, XpEvent.day <= last,
        # The bonus itself never counts toward the goal it rewards.
        XpEvent.source != 'weekly_goal')) or 0)
    return days, xp


async def _record_win(session: AsyncSession, user_id: int, goal: LearnerGoal, start: dt.date) -> bool:
    inserted = await session.execute(insert(WeeklyGoalWin).values(
        user_id=user_id, week_start=start, days_goal=goal.days_per_week, xp_goal=goal.xp_per_week,
    ).on_conflict_do_nothing(index_elements=['user_id', 'week_start']))
    if inserted.rowcount:
        await award(session, user_id, 'weekly_goal', start.isoformat(), BONUS_XP, start + dt.timedelta(days=6))
    return bool(inserted.rowcount)


async def set_goal(session: AsyncSession, user: User, days_per_week: int, xp_per_week: int) -> None:
    if days_per_week not in DAY_OPTIONS or xp_per_week not in XP_OPTIONS:
        raise GoalError('Bunday haftalik maqsad yoʼq.')
    now = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    goal = await session.get(LearnerGoal, user.id)
    if goal is None:
        session.add(LearnerGoal(user_id=user.id, days_per_week=days_per_week, xp_per_week=xp_per_week, updated_at=now))
    else:
        goal.days_per_week, goal.xp_per_week, goal.updated_at = days_per_week, xp_per_week, now
    await session.commit()


async def weekly_goal(session: AsyncSession, user: User, today: dt.date | None = None) -> dict[str, Any]:
    today = today or study_day()
    start = week_start(today)
    await sync_xp(session, user.id)
    goal = await session.get(LearnerGoal, user.id)
    days, xp = await _week_progress(session, user.id, start, today)
    active = sum(day['active'] for day in days)
    met = bool(goal) and active >= goal.days_per_week and xp >= goal.xp_per_week
    won_now = False
    if goal is not None:
        previous = start - dt.timedelta(days=7)
        # A week met without opening this card is still recorded, if the goal already existed then.
        if goal.updated_at.date() <= previous + dt.timedelta(days=6):
            last_days, last_xp = await _week_progress(session, user.id, previous, previous + dt.timedelta(days=6))
            if sum(day['active'] for day in last_days) >= goal.days_per_week and last_xp >= goal.xp_per_week:
                await _record_win(session, user.id, goal, previous)
        if met:
            won_now = await _record_win(session, user.id, goal, start)
        await session.commit()
    weeks = list(await session.scalars(select(WeeklyGoalWin.week_start).where(WeeklyGoalWin.user_id == user.id)
                                       .order_by(WeeklyGoalWin.week_start.desc())))
    streak, cursor = 0, start if start in weeks else start - dt.timedelta(days=7)
    while cursor in weeks:
        streak += 1
        cursor -= dt.timedelta(days=7)
    return {
        'goal': {'days_per_week': goal.days_per_week, 'xp_per_week': goal.xp_per_week} if goal else None,
        'week_start': start.isoformat(), 'week_end': (start + dt.timedelta(days=6)).isoformat(),
        'days_left': 6 - today.weekday(), 'days': days, 'active_days': active, 'xp': xp,
        'met': met, 'won_now': won_now, 'bonus_xp': BONUS_XP, 'wins': len(weeks), 'week_streak': streak,
        'options': {'days_per_week': list(DAY_OPTIONS), 'xp_per_week': list(XP_OPTIONS)},
    }


async def wins_count(session: AsyncSession, user_id: int) -> int:
    return int(await session.scalar(select(func.count(WeeklyGoalWin.id)).where(WeeklyGoalWin.user_id == user_id)) or 0)
