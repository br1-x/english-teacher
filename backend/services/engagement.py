"""Activity heatmap, streaks and badges computed only from persisted learner evidence."""
from __future__ import annotations

import datetime as dt
from datetime import date
from collections import defaultdict
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    Conversation, DailyVocabulary, GrammarProgress, LearningAttempt, Message, TestResult,
    User, Vocabulary, WeeklyGoalWin, WritingSubmission,
)
from services.study_clock import STUDY_TIMEZONE, study_day

HEATMAP_DAYS = 84
HISTORY_DAYS = 366
# Estimated minutes per recorded action when the action has no measured duration.
MINUTES = {'test': 5, 'writing': 20, 'attempt': 3, 'word': 3, 'message': 1}
MAX_TEST_MINUTES = 90


def _local_day(value: dt.datetime) -> dt.date:
    """Naive timestamps are stored in UTC; learners live on the Tashkent study day."""
    if value.tzinfo is None:
        value = value.replace(tzinfo=dt.timezone.utc)
    return value.astimezone(STUDY_TIMEZONE).date()


def week_start(day: dt.date) -> dt.date:
    return day - dt.timedelta(days=day.weekday())


def day_bounds(day: dt.date) -> tuple[dt.datetime, dt.datetime]:
    """UTC-naive [start, end) of a Tashkent study day, matching stored timestamps."""
    start = dt.datetime.combine(day, dt.time(), STUDY_TIMEZONE).astimezone(dt.timezone.utc).replace(tzinfo=None)
    return start, start + dt.timedelta(days=1)


def frozen_days(active: set[dt.date], today: dt.date) -> set[dt.date]:
    """
    Each week forgives one missed day automatically: a gap of exactly one day between
    two active days (or between yesterday's activity and today) is bridged, once per week.
    """
    frozen: set[dt.date] = set()
    used: set[dt.date] = set()
    if not active:
        return frozen
    day = min(active) + dt.timedelta(days=1)
    while day < today:
        week = week_start(day)
        bridged = (day - dt.timedelta(days=1)) in active and (day + dt.timedelta(days=1) in active or day + dt.timedelta(days=1) == today)
        if day not in active and bridged and week not in used:
            frozen.add(day)
            used.add(week)
        day += dt.timedelta(days=1)
    return frozen


def _streaks(active: set[dt.date], today: dt.date, freezes: bool = True,
             owned: frozenset[dt.date] | set[dt.date] = frozenset()) -> tuple[int, int]:
    """Streaks count active days; frozen days keep a streak alive without adding to it.

    `owned` are missed days covered by streak freezes the learner owned (services/economy.py);
    the weekly free freeze bridges around them as if they were studied.
    """
    owned = set(owned) if freezes else set()
    covered = active | owned | (frozen_days(active | owned, today) if freezes else set())
    current, cursor = 0, today if today in covered else today - dt.timedelta(days=1)
    while cursor in covered:
        current += cursor in active
        cursor -= dt.timedelta(days=1)
    best = run = 0
    previous: dt.date | None = None
    for day in sorted(covered):
        run = run + (day in active) if previous is not None and day - previous == dt.timedelta(days=1) else int(day in active)
        best = max(best, run)
        previous = day
    return current, best


async def daily_minutes(session: AsyncSession, user_id: int, since: dt.date) -> dict[dt.date, int]:
    """Estimated study minutes per Tashkent day from every kind of recorded practice."""
    start = dt.datetime.combine(since - dt.timedelta(days=1), dt.time())
    minutes: dict[dt.date, int] = defaultdict(int)
    tests = await session.execute(select(TestResult.created_at, TestResult.duration_seconds)
                                  .where(TestResult.user_id == user_id, TestResult.created_at >= start))
    for created, seconds in tests:
        measured = round(seconds / 60) if seconds else MINUTES['test']
        minutes[_local_day(created)] += max(1, min(MAX_TEST_MINUTES, measured))
    for model, key in ((WritingSubmission, 'writing'), (LearningAttempt, 'attempt')):
        rows = await session.scalars(select(model.created_at).where(model.user_id == user_id, model.created_at >= start))
        for created in rows:
            minutes[_local_day(created)] += MINUTES[key]
    words = await session.scalars(select(DailyVocabulary.day).where(
        DailyVocabulary.user_id == user_id, DailyVocabulary.completed.is_(True), DailyVocabulary.day >= since))
    for day in words:
        minutes[day] += MINUTES['word']
    messages = await session.scalars(
        select(Message.created_at).join(Conversation, Message.conversation_id == Conversation.id)
        .where(Conversation.user_id == user_id, Message.role == 'user', Message.created_at >= start))
    for created in messages:
        minutes[_local_day(created)] += MINUTES['message']
    return {day: value for day, value in minutes.items() if day >= since}


def _badge(id_: str, title: str, description: str, icon: str, value: int, total: int) -> dict[str, Any]:
    return dict(id=id_, title=title, description=description, icon=icon,
                unlocked=value >= total, progress=min(value, total), total=total)


def badges(stats: dict[str, int]) -> list[dict[str, Any]]:
    return [
        _badge('first_step', 'Birinchi qadam', 'Birinchi mashqni bajardingiz', '🌱', stats['active_days_total'], 1),
        _badge('streak_3', 'Uch kun', '3 kun ketma-ket shug‘ullandingiz', '✨', stats['best_streak'], 3),
        _badge('streak_7', '7 kun olov', '7 kun ketma-ket shug‘ullandingiz', '🔥', stats['best_streak'], 7),
        _badge('streak_30', 'Oylik chempion', '30 kun ketma-ket shug‘ullandingiz', '🏆', stats['best_streak'], 30),
        _badge('words_50', '50 so‘z', 'Lug‘at bankingizda 50 ta so‘z', '📖', stats['vocabulary_total'], 50),
        _badge('words_300', 'Lug‘at ustasi', '300 ta so‘z to‘pladingiz', '🎓', stats['vocabulary_total'], 300),
        _badge('mastered_25', 'Mustahkam xotira', '25 ta so‘zni to‘liq o‘zlashtirdingiz', '🧠', stats['vocabulary_mastered'], 25),
        _badge('grammar_10', 'Grammatika', '10 ta grammatika mavzusini yakunladingiz', '🧩', stats['grammar_completed'], 10),
        _badge('reading_10', 'Kitobxon', '10 ta Reading testini bajardingiz', '📚', stats['reading_tests'], 10),
        _badge('listening_10', 'Quloq', '10 ta Listening testini bajardingiz', '🎧', stats['listening_tests'], 10),
        _badge('writing_5', 'Yozuvchi', '5 ta Writing ishini topshirdingiz', '✍️', stats['writing_total'], 5),
        _badge('active_30', 'Bir oy faol', '30 kun davomida shug‘ullandingiz', '📅', stats['active_days_total'], 30),
        _badge('weekly_goal_1', 'Haftalik gʼolib', 'Haftalik maqsadni birinchi marta bajardingiz', '🎯', stats['weekly_goals'], 1),
        _badge('weekly_goal_4', 'Toʼrt hafta', 'Haftalik maqsadni 4 marta bajardingiz', '🏅', stats['weekly_goals'], 4),
    ]


async def _count(session: AsyncSession, query) -> int:
    return int(await session.scalar(query) or 0)


async def activity_summary(session: AsyncSession, user: User, today: dt.date | None = None) -> dict[str, Any]:
    today = today or study_day()
    minutes = await daily_minutes(session, user.id, today - dt.timedelta(days=HISTORY_DAYS))
    active = {day for day, value in minutes.items() if value > 0 and day <= today}
    from services import economy
    owned, saved_now = await economy.apply_owned_freezes(session, user.id, active, today)
    current_streak, best_streak = _streaks(active, today, owned=owned)
    weekly_frozen = frozen_days(active | owned, today)
    frozen = weekly_frozen | owned
    heatmap = [{'date': (day := today - dt.timedelta(days=offset)).isoformat(), 'minutes': minutes.get(day, 0)}
               for offset in range(HEATMAP_DAYS - 1, -1, -1)]
    week = [{'date': row['date'], 'active': row['minutes'] > 0, 'frozen': date.fromisoformat(row['date']) in frozen}
            for row in heatmap[-7:]]
    this_week = week_start(today)

    skill_counts = dict((await session.execute(
        select(TestResult.skill, func.count(TestResult.id)).where(TestResult.user_id == user.id)
        .group_by(TestResult.skill))).all())
    stats = {
        'tests_total': sum(skill_counts.values()),
        'reading_tests': int(skill_counts.get('reading', 0)),
        'listening_tests': int(skill_counts.get('listening', 0)),
        'writing_total': await _count(session, select(func.count(WritingSubmission.id)).where(WritingSubmission.user_id == user.id)),
        'vocabulary_total': await _count(session, select(func.count(Vocabulary.id)).where(
            Vocabulary.user_id == user.id, Vocabulary.status != 'skipped')),
        'vocabulary_mastered': await _count(session, select(func.count(Vocabulary.id)).where(
            Vocabulary.user_id == user.id, Vocabulary.status == 'mastered')),
        'grammar_completed': await _count(session, select(func.count(GrammarProgress.id)).where(
            GrammarProgress.user_id == user.id, GrammarProgress.completed_at.is_not(None))),
        'active_days_total': len(active),
        'best_streak': best_streak,
        'weekly_goals': await _count(session, select(func.count(WeeklyGoalWin.id)).where(WeeklyGoalWin.user_id == user.id)),
    }
    return {
        'heatmap': heatmap,
        'week': week,
        'today_minutes': minutes.get(today, 0),
        'daily_goal_minutes': user.daily_study_minutes or 0,
        'streak_days': current_streak,
        'best_streak': best_streak,
        'level': user.level,
        'freeze_available': not any(week_start(day) == this_week for day in weekly_frozen),
        # Owned freezes (bought with XP or won in the daily chest) on top of the weekly one.
        'freezes_held': await economy.held_freezes(session, user.id),
        'freezes_max': economy.FREEZE_MAX,
        'freeze_price_xp': economy.FREEZE_PRICE_XP,
        'freeze_saved_days': [day.isoformat() for day in saved_now],
        'frozen_days': sorted(day.isoformat() for day in frozen if day >= today - dt.timedelta(days=HEATMAP_DAYS)),
        'days_active': sum(1 for row in heatmap if row['minutes'] > 0),
        # Legacy keys kept for older clients.
        'total_tests': stats['tests_total'],
        'total_words': stats['vocabulary_total'],
        'total_writing': stats['writing_total'],
        'stats': stats,
        'achievements': badges(stats),
    }
