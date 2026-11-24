"""“2026 yilingiz”: a calendar year of learning summarised from the stored records (Tashkent study days)."""
from __future__ import annotations

import datetime as dt
from collections import defaultdict
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    DailyVocabulary, GrammarProgress, MockAttempt, ReadingBankAttempt, SpeakingAttempt, TestResult, User,
    Vocabulary, WritingSubmission, XpEvent,
)
from services.engagement import _streaks, daily_minutes, day_bounds
from services.study_clock import study_day
from services.xp import sync_xp

FULL_TEST_QUESTIONS = 30


def _best(*values: float | None) -> float | None:
    present = [float(value) for value in values if value is not None]
    return max(present) if present else None


async def year_review(session: AsyncSession, user: User, year: int, today: dt.date | None = None) -> dict[str, Any]:
    today = today or study_day()
    first, last = dt.date(year, 1, 1), min(dt.date(year, 12, 31), today)
    start, end = day_bounds(first)[0], day_bounds(dt.date(year + 1, 1, 1))[0]

    async def count(model, *conditions) -> int:
        return int(await session.scalar(select(func.count()).select_from(model).where(model.user_id == user.id, *conditions)) or 0)

    def within(column):
        return (column >= start, column < end)

    minutes = {day: value for day, value in (await daily_minutes(session, user.id, first)).items() if day <= last}
    active = {day for day, value in minutes.items() if value > 0}
    _, best_streak = _streaks(active, last) if active else (0, 0)
    months: dict[int, int] = defaultdict(int)
    for day, value in minutes.items():
        months[day.month] += value

    await sync_xp(session, user.id)
    xp = int(await session.scalar(select(func.coalesce(func.sum(XpEvent.amount), 0)).where(
        XpEvent.user_id == user.id, XpEvent.day >= first, XpEvent.day <= dt.date(year, 12, 31))) or 0)

    reading_best = _best(
        await session.scalar(select(func.max(ReadingBankAttempt.band)).where(
            ReadingBankAttempt.user_id == user.id, ReadingBankAttempt.total >= FULL_TEST_QUESTIONS,
            *within(ReadingBankAttempt.created_at))),
        await session.scalar(select(func.max(TestResult.band_estimate)).where(
            TestResult.user_id == user.id, TestResult.skill == 'reading', TestResult.counts_for_band.is_(True),
            *within(TestResult.created_at))))
    listening_best = await session.scalar(select(func.max(TestResult.band_estimate)).where(
        TestResult.user_id == user.id, TestResult.skill == 'listening',
        or_(TestResult.counts_for_band.is_(True), TestResult.total_questions >= FULL_TEST_QUESTIONS),
        *within(TestResult.created_at)))
    writing_best = await session.scalar(select(func.max(WritingSubmission.band_estimate)).where(
        WritingSubmission.user_id == user.id, *within(WritingSubmission.created_at)))
    speaking_best = await session.scalar(select(func.max(SpeakingAttempt.overall_band)).where(
        SpeakingAttempt.user_id == user.id, *within(SpeakingAttempt.created_at)))

    words_learned = await count(Vocabulary, Vocabulary.times_correct > 0, *within(Vocabulary.created_at))
    tests = (await count(TestResult, *within(TestResult.created_at))
             + await count(ReadingBankAttempt, *within(ReadingBankAttempt.created_at)))
    top_month = max(months, key=lambda month: months[month]) if months else None
    return {
        'year': year,
        'words_learned': words_learned,
        'daily_words': await count(DailyVocabulary, DailyVocabulary.completed.is_(True),
                                   DailyVocabulary.day >= first, DailyVocabulary.day <= last),
        'grammar_lessons': await count(GrammarProgress, *within(GrammarProgress.completed_at)),
        'tests': tests,
        'mock_tests': await count(MockAttempt, MockAttempt.completed_at.is_not(None), *within(MockAttempt.completed_at)),
        'writing': await count(WritingSubmission, *within(WritingSubmission.created_at)),
        'speaking': await count(SpeakingAttempt, *within(SpeakingAttempt.created_at)),
        'active_days': len(active),
        'minutes': sum(minutes.values()),
        'best_streak': best_streak,
        'xp': xp,
        'best_bands': {'reading': reading_best, 'listening': listening_best,
                       'writing': writing_best, 'speaking': speaking_best},
        'months': [months.get(month, 0) for month in range(1, 13)],
        'top_month': top_month,
        'has_activity': bool(active or xp or words_learned or tests),
    }
