"""Weekly grammar lesson summary for the dashboard: lessons, accuracy, crowns and the daily goal."""
from __future__ import annotations

import datetime as dt
from collections import defaultdict
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import GrammarPracticeLog, User
from services.engagement import daily_minutes, week_start


def summarize(rows: list[tuple[str, str, dt.date, int, int, int, int]], minutes: dict[dt.date, int],
              goal_minutes: int, start: dt.date, today: dt.date) -> dict[str, Any]:
    """rows: (ref, source, day, correct, total, crowns_before, crowns_after) inside the week."""
    sessions: dict[str, dict[str, Any]] = {}
    for ref, source, day, correct, total, before, after in rows:
        entry = sessions.setdefault(ref, dict(source=source, day=day, correct=0, total=0, crowns=0))
        entry['correct'] += correct
        entry['total'] += total
        entry['crowns'] += max(0, after - before)
    per_day: dict[dt.date, int] = defaultdict(int)
    for entry in sessions.values():
        per_day[entry['day']] += 1
    correct = sum(entry['correct'] for entry in sessions.values())
    total = sum(entry['total'] for entry in sessions.values())
    best = max(per_day.items(), key=lambda pair: (pair[1], -pair[0].toordinal()), default=None)
    days = []
    for offset in range(7):
        day = start + dt.timedelta(days=offset)
        spent = minutes.get(day, 0)
        met = goal_minutes > 0 and spent >= goal_minutes
        days.append(dict(date=day.isoformat(), lessons=per_day.get(day, 0), minutes=spent,
                         goal_met=met if day <= today else None))
    elapsed = [row for row in days if row['goal_met'] is not None]
    return dict(
        week_start=start.isoformat(),
        lessons=sum(1 for entry in sessions.values() if entry['source'] == 'lesson'),
        reviews=sum(1 for entry in sessions.values() if entry['source'] == 'review'),
        stories=sum(1 for entry in sessions.values() if entry['source'] == 'story'),
        sessions=len(sessions),
        accuracy=round(correct / total * 100) if total else None,
        crowns_gained=sum(entry['crowns'] for entry in sessions.values()),
        perfect_lessons=sum(1 for entry in sessions.values() if entry['total'] and entry['correct'] == entry['total']),
        best_day=dict(date=best[0].isoformat(), lessons=best[1]) if best else None,
        days=days,
        daily_goal_minutes=goal_minutes,
        goal_days_met=sum(1 for row in elapsed if row['goal_met']),
        # Every day of the week (Monday-Sunday) reached the daily goal.
        perfect_week=goal_minutes > 0 and len(elapsed) == 7 and all(row['goal_met'] for row in elapsed),
        on_track=goal_minutes > 0 and bool(elapsed) and all(row['goal_met'] for row in elapsed),
    )


async def weekly_summary(session: AsyncSession, user: User, today: dt.date) -> dict[str, Any]:
    start = week_start(today)
    previous = start - dt.timedelta(days=7)
    rows = (await session.execute(select(
        GrammarPracticeLog.ref, GrammarPracticeLog.source, GrammarPracticeLog.day, GrammarPracticeLog.correct,
        GrammarPracticeLog.total, GrammarPracticeLog.crowns_before, GrammarPracticeLog.crowns_after,
    ).where(GrammarPracticeLog.user_id == user.id, GrammarPracticeLog.day >= start,
            GrammarPracticeLog.day < start + dt.timedelta(days=7)))).all()
    minutes = await daily_minutes(session, user.id, previous)
    goal = user.daily_study_minutes or 0
    result = summarize([tuple(row) for row in rows], minutes, goal, start, today)
    last_week = summarize([], minutes, goal, previous, today)
    result['last_week_perfect'] = last_week['perfect_week']
    return result
