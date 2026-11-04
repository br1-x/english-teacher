"""Statistics must use real persisted evidence, including declines and no data."""
import asyncio
import datetime as dt

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base
from models import DailyVocabulary, GrammarProgress, TestResult as Result, User, Vocabulary, WritingSubmission
from schemas import LearningStatistics
from services import statistics as stats
from services.grammar_course import TOPICS


async def scenario(callback):
    engine = create_async_engine('sqlite+aiosqlite:///:memory:')
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    try:
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            user = User(name='Statistics tester')
            session.add(user)
            await session.commit()
            await callback(session, user)
    finally:
        await engine.dispose()


def test_empty_statistics_are_unknown_not_zero_ability():
    async def check(session, user):
        result = LearningStatistics(**await stats.learning_statistics(session, user))
        assert result.vocabulary.completed == result.vocabulary.total == result.vocabulary.percent == 0
        assert result.grammar.completed == 0 and result.grammar.total == len(TOPICS)
        assert result.vocabulary_today.completed == 0 and result.vocabulary_today.total == 20
        assert result.listening == []
        assert all(row.current is None and row.change is None for row in result.writing)
        # Viewing statistics does not create assignments or change learner data.
        assert await session.scalar(select(func.count(DailyVocabulary.id))) == 0
    asyncio.run(scenario(check))


@pytest.mark.parametrize('scores,baseline,current,change,window', [
    ([], None, None, None, 0), ([5], None, 5, None, 1),
    ([4, 6], 4, 6, 2, 1), ([4, 9, 6], 4, 6, 2, 1),
    ([4, 5, 6, 7], 4.5, 6.5, 2, 2),
    ([4, 5, 6, 3, 2, 1], 5, 2, -3, 3),
])
def test_comparison_uses_nonoverlapping_windows(scores, baseline, current, change, window):
    result = stats.trend('task2', 'Task 2', 'band', [dict(date='2026-11-04', score=s) for s in scores])
    assert (result['baseline'], result['current'], result['change'], result['window_size']) == (baseline, current, change, window)
    if change is not None and change < 0:
        assert 'pastroq' in result['diagnosis']


def test_history_display_limit_does_not_discard_original_baseline():
    result = stats.trend('A1', 'A1', 'percent', [dict(date=str(i), score=i) for i in range(30)])
    assert result['count'] == 30 and len(result['history']) == 20
    assert result['baseline'] == 1 and result['current'] == 28 and result['change'] == 27


def test_counts_unique_words_and_completed_current_topics(monkeypatch):
    today = dt.date(2026, 11, 4)
    monkeypatch.setattr(stats, 'lesson_day', lambda: today)
    async def check(session, user):
        user.daily_study_minutes = 90
        user.goal_days = 20
        other = User(name='Other student')
        session.add(other)
        await session.flush()
        cards = [Vocabulary(user_id=user.id, word='new'),
                 Vocabulary(user_id=user.id, word='learned', times_correct=1, times_seen=1),
                 Vocabulary(user_id=user.id, word='mastered', status='mastered', times_correct=6, times_seen=8),
                 Vocabulary(user_id=other.id, word='other', times_correct=1)]
        for card in cards:
            card.due_at = today
        session.add_all(cards)
        await session.flush()
        session.add_all([
            DailyVocabulary(user_id=user.id, card_id=cards[1].id, day=today, completed=True),
            DailyVocabulary(user_id=user.id, card_id=cards[1].id, day=today - dt.timedelta(days=1), completed=True),
            GrammarProgress(user_id=user.id, topic_id=TOPICS[0]['id'], best_score=80, completed_at=dt.datetime.now()),
            GrammarProgress(user_id=user.id, topic_id=TOPICS[1]['id'], best_score=60),
            GrammarProgress(user_id=user.id, topic_id='removed-topic', best_score=100, completed_at=dt.datetime.now()),
            GrammarProgress(user_id=other.id, topic_id=TOPICS[2]['id'], best_score=100, completed_at=dt.datetime.now()),
        ])
        await session.commit()
        result = await stats.learning_statistics(session, user)
        assert result['vocabulary'] == dict(completed=2, total=3, percent=66.7)
        assert result['vocabulary_mastered'] == 1
        assert result['vocabulary_today'] == dict(completed=1, total=30, percent=3.3)
        assert result['grammar']['completed'] == 1
    asyncio.run(scenario(check))


def test_writing_task_types_and_listening_levels_stay_separate():
    async def check(session, user):
        other = User(name='Other writer')
        session.add(other)
        await session.flush()
        def date(day):
            return dt.datetime(2026, 11, day)
        session.add_all([
            WritingSubmission(user_id=user.id, task_type='task2', body='a', band_estimate=5, band_gra=4, created_at=date(1)),
            WritingSubmission(user_id=user.id, task_type='task1', body='b', band_estimate=9, created_at=date(2)),
            WritingSubmission(user_id=user.id, task_type='task2', body='c', band_estimate=None, created_at=date(3)),
            WritingSubmission(user_id=user.id, task_type='task2', body='d', band_estimate=6.5, band_gra=6, created_at=date(4)),
            WritingSubmission(user_id=other.id, task_type='task2', body='e', band_estimate=9, created_at=date(5)),
            Result(user_id=user.id, skill='listening', difficulty='A1', total_questions=5, score_percent=40, created_at=date(1)),
            Result(user_id=user.id, skill='listening', difficulty='B2', total_questions=40, score_percent=90, created_at=date(2)),
            Result(user_id=user.id, skill='reading', difficulty='A1', total_questions=5, score_percent=100, created_at=date(3)),
            Result(user_id=user.id, skill='listening', difficulty='A1', total_questions=5, score_percent=60, created_at=date(4)),
            Result(user_id=user.id, skill='listening', difficulty='A1', total_questions=5, score_percent=100, is_completed=False, created_at=date(5)),
            Result(user_id=user.id, skill='listening', difficulty='A1', total_questions=0, score_percent=100, created_at=date(6)),
            Result(user_id=other.id, skill='listening', difficulty='A1', total_questions=5, score_percent=100, created_at=date(7)),
        ])
        await session.commit()
        result = LearningStatistics(**await stats.learning_statistics(session, user))
        task1, task2 = result.writing
        assert task1.count == 1 and task1.change is None
        assert task2.count == 2 and task2.change == 1.5
        assert task2.criteria[-1].change == 2
        assert [row.key for row in result.listening] == ['A1', 'B2']
        assert result.listening[0].count == 2 and result.listening[0].change == 20
        assert result.listening[1].change is None
    asyncio.run(scenario(check))
