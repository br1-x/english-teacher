"""Activity heatmap, streaks and badges computed only from persisted learner evidence."""
from __future__ import annotations

import datetime as dt
from collections import defaultdict
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    Conversation, DailyVocabulary, GrammarProgress, LearningAttempt, Message, TestResult,
    User, Vocabulary, WritingSubmission,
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


def _streaks(active: set[dt.date], today: dt.date) -> tuple[int, int]:
    """Current streak may end yesterday: today is not over until midnight."""
    current, cursor = 0, today if today in active else today - dt.timedelta(days=1)
    while cursor in active:
        current += 1
        cursor -= dt.timedelta(days=1)
    best = run = 0
    previous: dt.date | None = None
    for day in sorted(active):
        run = run + 1 if previous is not None and day - previous == dt.timedelta(days=1) else 1
        best = max(best, run)
        previous = day
    return current, best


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
    ]


async def _count(session: AsyncSession, query) -> int:
    return int(await session.scalar(query) or 0)


async def activity_summary(session: AsyncSession, user: User, today: dt.date | None = None) -> dict[str, Any]:
    today = today or study_day()
    since = dt.datetime.combine(today - dt.timedelta(days=HISTORY_DAYS + 1), dt.time())
    minutes: dict[dt.date, int] = defaultdict(int)

    tests = await session.execute(select(TestResult.created_at, TestResult.duration_seconds)
                                  .where(TestResult.user_id == user.id, TestResult.created_at >= since))
    for created, seconds in tests:
        measured = round(seconds / 60) if seconds else MINUTES['test']
        minutes[_local_day(created)] += max(1, min(MAX_TEST_MINUTES, measured))
    for model, key in ((WritingSubmission, 'writing'), (LearningAttempt, 'attempt')):
        rows = await session.scalars(select(model.created_at).where(model.user_id == user.id, model.created_at >= since))
        for created in rows:
            minutes[_local_day(created)] += MINUTES[key]
    words = await session.scalars(select(DailyVocabulary.day).where(
        DailyVocabulary.user_id == user.id, DailyVocabulary.completed.is_(True), DailyVocabulary.day >= since.date()))
    for day in words:
        minutes[day] += MINUTES['word']
    messages = await session.scalars(
        select(Message.created_at).join(Conversation, Message.conversation_id == Conversation.id)
        .where(Conversation.user_id == user.id, Message.role == 'user', Message.created_at >= since))
    for created in messages:
        minutes[_local_day(created)] += MINUTES['message']

    active = {day for day, value in minutes.items() if value > 0 and day <= today}
    current_streak, best_streak = _streaks(active, today)
    heatmap = [{'date': (day := today - dt.timedelta(days=offset)).isoformat(), 'minutes': minutes.get(day, 0)}
               for offset in range(HEATMAP_DAYS - 1, -1, -1)]
    week = [{'date': row['date'], 'active': row['minutes'] > 0} for row in heatmap[-7:]]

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
    }
    return {
        'heatmap': heatmap,
        'week': week,
        'today_minutes': minutes.get(today, 0),
        'daily_goal_minutes': user.daily_study_minutes or 0,
        'streak_days': current_streak,
        'best_streak': best_streak,
        'level': user.level,
        'days_active': sum(1 for row in heatmap if row['minutes'] > 0),
        # Legacy keys kept for older clients.
        'total_tests': stats['tests_total'],
        'total_words': stats['vocabulary_total'],
        'total_writing': stats['writing_total'],
        'stats': stats,
        'achievements': badges(stats),
    }
