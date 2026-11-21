"""Shared pre-generated placement and grammar test pool."""
import asyncio
import json

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base
from models import LearningAttempt, StudyPlanDay, TestPoolItem, User
from routers import grammar, onboarding
from schemas import BeginnerStart
from services import placement, test_pool
from test_daily_vocabulary import database_scenario
from test_learning_course import exercise


def placement_generator(calls):
    async def generate(skill, level, count, topic, *, question_levels=None, **kwargs):
        calls.append((skill, level, count))
        result = exercise(skill, count, level)
        for question, value in zip(result['questions'], question_levels or [level] * count):
            question['level'] = value
        return result
    return generate


@pytest.fixture
def fake_placement_ai(monkeypatch):
    calls = []
    async def synthesize(*args, **kwargs):
        return b'audio', 'audio/mpeg', False
    monkeypatch.setattr(placement, 'generate_exercise', placement_generator(calls))
    monkeypatch.setattr(placement.tts, 'synthesize', synthesize)
    monkeypatch.setattr(placement, 'save_listening_audio', lambda _: 'pool.mp3')
    return calls


async def seed_placement(session, level='A1', count=10, variants=3):
    for _ in range(variants):
        await test_pool.store(session, test_pool.PLACEMENT, level, test_pool.placement_key(count),
                              placement.CALIBRATION_VERSION, await placement.generate_pool_payload(level, count))


async def finish(session, attempt):
    attempt.result = {'done': True}
    await session.commit()


def test_pool_gives_unseen_variants_then_least_recently_used(fake_placement_ai):
    async def scenario(session, user):
        await seed_placement(session, variants=3)
        fake_placement_ai.clear()
        seen = []
        for _ in range(3):
            attempt = await placement.prepare(session, user, 'A1', 10, refresh=True)
            seen.append(attempt.payload['pool_id'])
            await finish(session, attempt)
        assert len(set(seen)) == 3 and fake_placement_ai == []
        # All taken: the one taken longest ago comes back first.
        again = await placement.prepare(session, user, 'A1', 10, refresh=True)
        assert again.payload['pool_id'] == seen[0]
        # Another learner's history does not affect this learner's choice.
        other = User(name='Second learner')
        session.add(other)
        await session.commit()
        theirs = await placement.prepare(session, other, 'A1', 10)
        assert theirs.payload['pool_id'] == seen[0] and theirs.user_id == other.id
        assert theirs.id != again.id
    asyncio.run(database_scenario(scenario))


def test_unfinished_pool_attempt_resumes_and_hides_answers(fake_placement_ai):
    async def scenario(session, user):
        await seed_placement(session, variants=2)
        first = await placement.prepare(session, user, 'A1', 10)
        second = await placement.prepare(session, user, 'A1', 10)
        assert first.id == second.id
        public = json.dumps(placement.public_test(first))
        assert '"answer"' not in public and 'explanation_uz' not in public
        answers = {str(q['id']): q['answer'] for e in first.payload['exercises'] for q in e['questions']}
        assert placement.grade(first, answers)['correct'] == 35
        # The learner's copy is private: changing it leaves the shared pool untouched.
        first.payload['exercises'][0]['questions'][0]['answer'] = 'changed'
        stored = await session.get(TestPoolItem, first.payload['pool_id'])
        assert stored.payload['exercises'][0]['questions'][0]['answer'] == 'am'
    asyncio.run(database_scenario(scenario))


def test_empty_pool_generates_live_and_stores_back(fake_placement_ai):
    async def scenario(session, user):
        attempt = await placement.prepare(session, user, 'B1', 5)
        assert len(fake_placement_ai) == 3 and attempt.payload['pool_id']
        assert await session.scalar(select(func.count(TestPoolItem.id))) == 1
        other = User(name='Next learner')
        session.add(other)
        await session.commit()
        fake_placement_ai.clear()
        theirs = await placement.prepare(session, other, 'B1', 5)
        assert fake_placement_ai == [] and theirs.payload['pool_id'] == attempt.payload['pool_id']
        # Listening sizes are separate pools: a 10-question test is never cut to 5.
        await placement.prepare(session, other, 'B1', 10)
        assert len(fake_placement_ai) == 3
    asyncio.run(database_scenario(scenario))


def test_pool_stops_at_target(fake_placement_ai, monkeypatch):
    monkeypatch.setattr(test_pool, 'TARGET_VARIANTS', 2)
    async def scenario(session, user):
        await seed_placement(session, variants=4)
        assert await session.scalar(select(func.count(TestPoolItem.id))) == 2
    asyncio.run(database_scenario(scenario))


def test_grammar_quick_test_uses_pool_and_slices(monkeypatch):
    calls, throttled = [], []
    async def generate(skill, level, count, topic=None, **kwargs):
        calls.append((level, count))
        return exercise('grammar', count, level)
    monkeypatch.setattr(grammar, 'generate_exercise', generate)
    import routers.ai
    monkeypatch.setattr(routers.ai, 'throttle_ai', lambda user_id: throttled.append(user_id))
    async def scenario(session, user):
        user.level = 'A2'
        await session.commit()
        live = await grammar.grammar_quick_test(grammar.QuickTestRequest(count=5), user, session)
        # Live generation makes a full-size test so it can be reused, then serves 5.
        assert calls == [('A2', 10)] and throttled == [user.id]
        assert live['total'] == 5 and '"answer"' not in json.dumps(live)
        other = User(name='Grammar learner', level='A2')
        session.add(other)
        await session.commit()
        pooled = await grammar.grammar_quick_test(grammar.QuickTestRequest(count=10), other, session)
        assert calls == [('A2', 10)] and throttled == [user.id] and pooled['total'] == 10
        result = await grammar.grammar_quick_test_submit(
            pooled['attempt_id'], grammar.QuickTestSubmit(answers={str(i): 'am' for i in range(1, 11)}), other, session)
        assert result['correct'] == 10
        # A learner who has seen the only variant gets it again rather than waiting on AI only
        # when nothing else exists; with a second variant they get the unseen one.
        await test_pool.store(session, test_pool.GRAMMAR, 'A2', 'q10', test_pool.GRAMMAR_VERSION,
                              exercise('grammar', 10, 'A2'))
        nxt = await grammar.grammar_quick_test(grammar.QuickTestRequest(count=10), other, session)
        first_pool = (await session.get(LearningAttempt, pooled['attempt_id'])).payload['pool_id']
        second_pool = (await session.get(LearningAttempt, nxt['attempt_id'])).payload['pool_id']
        assert first_pool != second_pool and len(calls) == 1
    asyncio.run(database_scenario(scenario))


def test_start_from_zero_sets_a1_without_test():
    async def scenario(session, user):
        user.level = 'B2'
        await session.commit()
        status = await onboarding.start_from_zero(
            BeginnerStart(name='Zero learner', target_band=6, daily_study_minutes=30, goal_days=30), user, session)
        assert status.completed and status.level == 'A1' and status.estimated_band == 1.0
        assert await session.scalar(select(func.count(StudyPlanDay.id)).where(StudyPlanDay.user_id == user.id)) > 0
        assert await session.scalar(select(func.count(LearningAttempt.id))) == 0
    asyncio.run(database_scenario(scenario))


def test_start_from_zero_cannot_choose_a_level():
    assert 'level' not in BeginnerStart.model_fields


def test_pregenerate_is_idempotent_and_backs_off(tmp_path, monkeypatch):
    monkeypatch.setattr(test_pool, 'TARGET_VARIANTS', 2)
    sleeps, failed = [], {'left': 1}

    async def sleep(seconds):
        sleeps.append(seconds)

    async def generate(kind, level, shape):
        if failed['left']:
            failed['left'] -= 1
            raise RuntimeError('API limiti (429)')
        if kind == test_pool.PLACEMENT:
            return {'exercises': [], 'audio_url': '/x.mp3', 'listening_count': shape,
                    'calibration_version': placement.CALIBRATION_VERSION}
        return exercise('grammar', 10, level)

    async def run():
        engine = create_async_engine('sqlite+aiosqlite:///' + str(tmp_path / 'pool.db'))
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        factory = async_sessionmaker(engine, expire_on_commit=False)
        try:
            first = await test_pool.pregenerate(factory, sleep=sleep, generate=generate)
            second = await test_pool.pregenerate(factory, sleep=sleep, generate=generate)
            async with factory() as session:
                stats = await test_pool.coverage(session)
            return first, second, stats
        finally:
            await engine.dispose()

    first, second, stats = asyncio.run(run())
    assert first == 5 * 3 * 2 and second == 0
    assert stats['placement']['C1'] == {'10': 2, '5': 2} and stats['grammar']['A1'] == 2
    # The single failure waited longer than the normal pacing interval.
    assert max(sleeps) > test_pool.INTERVAL_SECONDS


def test_long_grammar_tests_are_stitched_from_pool_without_ai(monkeypatch):
    calls = []
    async def generate(skill, level, count, topic=None, **kwargs):
        calls.append(count)
        return exercise('grammar', count, level)
    monkeypatch.setattr(grammar, 'generate_exercise', generate)
    import routers.ai
    monkeypatch.setattr(routers.ai, 'throttle_ai', lambda user_id: None)

    def variant(tag):
        payload = exercise('grammar', 10, 'B1')
        for question in payload['questions']:
            question['prompt'] = f'{tag} {question["prompt"]}'
        return payload

    async def scenario(session, user):
        user.level = 'B1'
        await session.commit()
        for tag in 'ABC':
            await test_pool.store(session, test_pool.GRAMMAR, 'B1', 'q10', test_pool.GRAMMAR_VERSION, variant(tag))
        # A duplicate prompt inside the pool must not appear twice in one test.
        duplicate = variant('A')
        await test_pool.store(session, test_pool.GRAMMAR, 'B1', 'q10', test_pool.GRAMMAR_VERSION, duplicate)

        long_test = await grammar.grammar_quick_test(grammar.QuickTestRequest(count=20), user, session)
        assert calls == [] and long_test['total'] == 20 and '"answer"' not in json.dumps(long_test)
        assert [q['id'] for q in long_test['questions']] == list(range(1, 21))
        assert len({q['prompt'] for q in long_test['questions']}) == 20
        payload = (await session.get(LearningAttempt, long_test['attempt_id'])).payload
        assert len(payload['pool_ids']) == 2 and payload['pool_id'] == payload['pool_ids'][0]

        result = await grammar.grammar_quick_test_submit(
            long_test['attempt_id'], grammar.QuickTestSubmit(answers={str(i): 'am' for i in range(1, 21)}), user, session)
        assert result['correct'] == 20 and result['total'] == 20

        # Both merged variants count as seen, so the next test starts from an unseen one.
        nxt = await grammar.grammar_quick_test(grammar.QuickTestRequest(count=10), user, session)
        nxt_pool = (await session.get(LearningAttempt, nxt['attempt_id'])).payload['pool_id']
        assert nxt_pool not in payload['pool_ids'] and calls == []

    asyncio.run(database_scenario(scenario))
