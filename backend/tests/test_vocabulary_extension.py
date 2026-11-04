"""Extra batches preserve completion and survive retries, reloads and rollover."""
import asyncio
import datetime as dt
import json
import re

import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base
from models import DailyVocabulary, StudyPlanDay, User, Vocabulary
from routers import progress
from schemas import DailyVocabularyExtend
from services import daily_vocabulary as daily, statistics

DAY = dt.date(2026, 11, 4)


async def scenario(callback):
    engine = create_async_engine('sqlite+aiosqlite:///:memory:')
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    try:
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            user = User(name='Extension tester')
            session.add(user)
            await session.commit()
            await callback(session, user)
    finally:
        await engine.dispose()


@pytest.fixture(autouse=True)
def isolate_daily(monkeypatch):
    monkeypatch.setattr(progress, 'lesson_day', lambda: DAY)
    monkeypatch.setattr(statistics, 'lesson_day', lambda: DAY)
    monkeypatch.setattr(daily, '_locks', {})
    monkeypatch.setattr(daily, 'remember_query', lambda *args: None)


def generated_words(count, prefix):
    return json.dumps({'items': [dict(word=f'{prefix} {i}', translation_uz='yangi so‘z',
        definition_en='A useful word.', example_en=f'I use {prefix} {i} every day.',
        usage_uz='Kundalik mashq.', phonetic='/test/') for i in range(count)]})


async def finish(session, user, day=DAY):
    for row, card in await daily.assignments(session, user.id, day):
        row.completed = True
        card.times_seen += 1
        card.times_correct += 1
        card.due_at = day + dt.timedelta(days=10)
    await session.commit()


def test_plan_quota_and_repeatable_five_ten_and_plan_batches(monkeypatch):
    calls = []
    async def generate(messages, **kwargs):
        count = int(re.search(r'Return exactly (\d+)', messages[0]['content']).group(1))
        calls.append(count)
        assert 'Travel' in messages[1]['content']
        return generated_words(count, f'batch {len(calls)}')
    monkeypatch.setattr(daily.ollama, 'chat', generate)
    async def check(session, user):
        session.add(StudyPlanDay(user_id=user.id, day_number=1, title='Travel',
            tasks={'vocabulary_daily_goal': 25, 'vocabulary_topic': 'Travel'}))
        await session.commit()
        initial = await progress.daily_vocabulary(user, session)
        assert initial['goal'] == initial['planned_goal'] == 25
        assert len(initial['cards']) == 25
        await finish(session, user)
        first = await progress.daily_extend(DailyVocabularyExtend(day=DAY, expected_total=25, count=5), user, session)
        assert first['goal'] == 30 and first['planned_goal'] == 25 and first['completed'] == 25
        assert len(first['cards']) == 5
        retry = await progress.daily_extend(DailyVocabularyExtend(day=DAY, expected_total=25, count=5), user, session)
        assert [c.id for c in retry['cards']] == [c.id for c in first['cards']]
        assert calls == [5]
        await finish(session, user)
        request = DailyVocabularyExtend(day=DAY, expected_total=30, count=10)
        # Serialized duplicate requests must create one batch, not two.
        responses = await asyncio.gather(progress.daily_extend(request, user, session),
                                         progress.daily_extend(request, user, session))
        assert all(r['goal'] == 40 and len(r['cards']) == 10 for r in responses)
        assert calls == [5, 10]
        await finish(session, user)
        extra = await progress.daily_extend(DailyVocabularyExtend(day=DAY, expected_total=40), user, session)
        assert extra['goal'] == 65 and extra['completed'] == 40 and len(extra['cards']) == 25
        assert calls == [5, 10, 25]
        reloaded = await progress.daily_vocabulary(user, session)
        assert reloaded['goal'] == 65 and reloaded['completed'] == 40
        rows = await daily.assignments(session, user.id, DAY)
        assert len({card.word for _, card in rows}) == 65
        assert all(row.completed for row, _ in rows[:40])
        stats = await statistics.learning_statistics(session, user)
        assert stats['vocabulary_today'] == dict(completed=40, total=65, percent=61.5)
        next_day = await daily.prepare_daily(session, user, DAY + dt.timedelta(days=1))
        assert len(next_day) == 25 and not any(row.completed for row, _ in next_day)
    asyncio.run(scenario(check))


def test_partial_generation_failure_rolls_back_without_losing_progress(monkeypatch):
    calls = []
    async def partial(messages, **kwargs):
        calls.append(messages)
        if len(calls) == 1:
            return generated_words(8, 'partial')
        raise daily.OllamaError('offline')
    monkeypatch.setattr(daily.ollama, 'chat', partial)
    async def check(session, user):
        session.add(StudyPlanDay(user_id=user.id, day_number=1, title='Daily', tasks={'vocabulary_daily_goal': 30}))
        await session.commit()
        await progress.daily_vocabulary(user, session)
        await finish(session, user)
        user_id = user.id
        with pytest.raises(HTTPException) as exc:
            await progress.daily_extend(DailyVocabularyExtend(day=DAY, expected_total=30, count=10), user, session)
        assert exc.value.status_code == 503
        rows = await daily.assignments(session, user_id, DAY)
        assert len(rows) == 30 and all(row.completed for row, _ in rows)
        assert await session.scalar(select(func.count(Vocabulary.id))) == 30
        await session.refresh(user)
        async def generate(*args, **kwargs):
            return generated_words(10, 'retry')
        monkeypatch.setattr(daily.ollama, 'chat', generate)
        result = await progress.daily_extend(DailyVocabularyExtend(day=DAY, expected_total=30, count=10), user, session)
        assert result['goal'] == 40 and result['completed'] == 30 and len(result['cards']) == 10
    asyncio.run(scenario(check))


def test_stale_total_and_previous_day_do_not_add_words():
    async def check(session, user):
        await progress.daily_vocabulary(user, session)
        for request in [DailyVocabularyExtend(day=DAY, expected_total=19, count=5),
                        DailyVocabularyExtend(day=DAY - dt.timedelta(days=1), expected_total=20, count=10)]:
            with pytest.raises(HTTPException) as exc:
                await progress.daily_extend(request, user, session)
            assert exc.value.status_code == 409
        assert len(await daily.assignments(session, user.id, DAY)) == 20
    asyncio.run(scenario(check))


@pytest.mark.parametrize('quota', [None, True, 0, -5, '50'])
def test_invalid_plan_quota_falls_back_to_profile(quota):
    async def check(session, user):
        user.daily_study_minutes = 90
        user.goal_days = 20
        session.add(StudyPlanDay(user_id=user.id, day_number=1, title='Daily', tasks={'vocabulary_daily_goal': quota}))
        await session.commit()
        assert (await daily.daily_plan(session, user))[0] == 30
    asyncio.run(scenario(check))


@pytest.mark.parametrize('changes', [{'count': 7}, {'count': 20}, {'expected_total': -1}])
def test_extension_request_validation(changes):
    with pytest.raises(ValidationError):
        DailyVocabularyExtend(**({'day': DAY, 'count': 5, 'expected_total': 20} | changes))
