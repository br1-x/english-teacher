"""Heatmap, streaks and badges come from each learner's own persisted evidence."""
import asyncio
import datetime as dt

from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base
from models import (
    Conversation, DailyVocabulary, GrammarProgress, Message, TestResult, User, Vocabulary,
    WritingSubmission,
)
from services import engagement
from tests.test_auth import clients, register

TODAY = dt.date(2026, 11, 20)


def at(day: dt.date, hour: int = 6) -> dt.datetime:
    """06:00 UTC is 11:00 in Tashkent, the same study day."""
    return dt.datetime.combine(day, dt.time(hour))


async def scenario(callback):
    engine = create_async_engine('sqlite+aiosqlite:///:memory:')
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    try:
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            user, other = User(name='Learner', daily_study_minutes=30), User(name='Other')
            session.add_all([user, other])
            await session.commit()
            await callback(session, user, other)
    finally:
        await engine.dispose()


def test_empty_learner_has_full_zero_heatmap_and_locked_badges():
    async def check(session, user, _other):
        result = await engagement.activity_summary(session, user, TODAY)
        assert len(result['heatmap']) == 84
        assert result['heatmap'][-1]['date'] == TODAY.isoformat()
        assert result['heatmap'][0]['date'] == (TODAY - dt.timedelta(days=83)).isoformat()
        assert all(row['minutes'] == 0 for row in result['heatmap'])
        assert result['streak_days'] == result['best_streak'] == result['today_minutes'] == 0
        assert result['daily_goal_minutes'] == 30 and len(result['week']) == 7
        assert len(result['achievements']) >= 10
        assert not any(badge['unlocked'] for badge in result['achievements'])
    asyncio.run(scenario(check))


def test_streak_minutes_and_badges_are_scoped_to_the_learner():
    async def check(session, user, other):
        for offset in range(3):  # yesterday, two and three days ago
            session.add(TestResult(user_id=user.id, skill='reading', created_at=at(TODAY - dt.timedelta(days=offset + 1)),
                                   duration_seconds=600))
        session.add(TestResult(user_id=user.id, skill='listening', created_at=at(TODAY - dt.timedelta(days=10))))
        session.add(WritingSubmission(user_id=user.id, body='Essay', created_at=at(TODAY - dt.timedelta(days=1))))
        card = Vocabulary(user_id=user.id, word='resilient', status='mastered', due_at=TODAY)
        session.add(card)
        await session.flush()
        session.add(DailyVocabulary(user_id=user.id, card_id=card.id, day=TODAY - dt.timedelta(days=1), completed=True))
        session.add(GrammarProgress(user_id=user.id, topic_id='present-simple', best_score=90, completed_at=at(TODAY)))
        conversation = Conversation(user_id=user.id, title='Chat')
        session.add(conversation)
        await session.flush()
        session.add(Message(conversation_id=conversation.id, role='user', content='hi', created_at=at(TODAY - dt.timedelta(days=2))))
        session.add(Message(conversation_id=conversation.id, role='assistant', content='hello', created_at=at(TODAY - dt.timedelta(days=5))))
        # Another learner's activity, including today, must never leak in.
        for offset in range(20):
            session.add(TestResult(user_id=other.id, skill='reading', created_at=at(TODAY - dt.timedelta(days=offset))))
        session.add(Vocabulary(user_id=other.id, word='other', due_at=TODAY))
        await session.commit()

        result = await engagement.activity_summary(session, user, TODAY)
        by_day = {row['date']: row['minutes'] for row in result['heatmap']}
        yesterday = (TODAY - dt.timedelta(days=1)).isoformat()
        assert by_day[yesterday] == 10 + 20 + 3       # measured test + writing + daily word
        assert by_day[(TODAY - dt.timedelta(days=2)).isoformat()] == 10 + 1
        assert by_day[(TODAY - dt.timedelta(days=5)).isoformat()] == 0  # assistant messages are not study time
        assert result['today_minutes'] == 0
        assert result['streak_days'] == 3 and result['best_streak'] == 3
        assert result['days_active'] == 4
        stats = result['stats']
        assert stats['reading_tests'] == 3 and stats['listening_tests'] == 1 and stats['tests_total'] == 4
        assert stats['vocabulary_total'] == 1 and stats['vocabulary_mastered'] == 1
        assert stats['writing_total'] == 1 and stats['grammar_completed'] == 1
        badges = {badge['id']: badge for badge in result['achievements']}
        assert badges['first_step']['unlocked'] and badges['streak_3']['unlocked']
        assert not badges['streak_7']['unlocked'] and badges['streak_7']['progress'] == 3
    asyncio.run(scenario(check))


def test_evening_utc_activity_counts_on_the_tashkent_study_day():
    async def check(session, user, _other):
        # 20:00 UTC on the 19th is 01:00 on the 20th in Tashkent.
        session.add(TestResult(user_id=user.id, skill='grammar', created_at=dt.datetime(2026, 11, 19, 20)))
        await session.commit()
        result = await engagement.activity_summary(session, user, TODAY)
        assert result['today_minutes'] == 5 and result['streak_days'] == 1
    asyncio.run(scenario(check))


def days(*offsets):
    return {TODAY - dt.timedelta(days=d) for d in offsets}


def test_broken_streak_keeps_best_streak():
    # A three-day gap is never bridged by the single weekly freeze.
    assert engagement._streaks(days(0, 1, 5, 6, 7, 8), TODAY) == (2, 4)
    assert engagement._streaks(days(3), TODAY) == (0, 1)


def test_weekly_freeze_bridges_one_missed_day():
    # TODAY is Friday 20 Nov. Active Wed, missed Thu, today not started yet: Thursday is frozen.
    assert engagement._streaks(days(2), TODAY) == (1, 1)
    assert engagement._streaks(days(2), TODAY, freezes=False) == (0, 1)
    assert engagement.frozen_days(days(2), TODAY) == days(1)
    # Mon, Tue active, Wed missed, Thu, Fri active: one freeze, streak of four active days.
    assert engagement._streaks(days(4, 3, 1, 0), TODAY) == (4, 4)
    # Two single-day gaps in the same week: only the first is forgiven.
    assert engagement._streaks(days(4, 2, 0), TODAY) == (1, 2)
    # Gaps in different weeks are each forgiven (Sat 14 Nov and Wed 18 Nov).
    assert engagement.frozen_days(days(7, 5, 4, 3, 1, 0), TODAY) == days(6, 2)
    assert engagement._streaks(days(7, 5, 4, 3, 1, 0), TODAY) == (6, 6)


def test_summary_reports_freeze_availability():
    async def check(session, user, _other):
        session.add(TestResult(user_id=user.id, skill='grammar', created_at=at(TODAY - dt.timedelta(days=2))))
        await session.commit()
        result = await engagement.activity_summary(session, user, TODAY)
        assert result['streak_days'] == 1 and result['freeze_available'] is False
        assert result['frozen_days'] == [(TODAY - dt.timedelta(days=1)).isoformat()]
        assert [day['frozen'] for day in result['week']][-2:] == [True, False]
    asyncio.run(scenario(check))


def test_endpoint_requires_login_and_returns_own_summary(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, b, factory):
            assert (await a.get('/api/achievements/summary')).status_code == 401
            assert (await register(a, 'alice')).status_code == 201
            assert (await register(b, 'bobby')).status_code == 201
            async with factory() as session:
                bob = await session.scalar(select(User).where(User.username == 'bobby'))
                session.add(TestResult(user_id=bob.id, skill='reading', created_at=dt.datetime.now()))
                await session.commit()
            alice_view = (await a.get('/api/achievements/summary')).json()
            bob_view = (await b.get('/api/achievements/summary')).json()
            assert len(alice_view['heatmap']) == 84 and alice_view['stats']['tests_total'] == 0
            assert bob_view['stats']['tests_total'] == 1 and bob_view['today_minutes'] == 5
    asyncio.run(run())


def test_adding_saved_word_reports_duplicates(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, _b, _factory):
            await register(a, 'alice')
            first = await a.post('/api/progress/vocabulary', json={'word': 'Resilient', 'source': 'listening'})
            again = await a.post('/api/progress/vocabulary', json={'word': 'resilient ', 'translation_uz': 'chidamli'})
            assert first.status_code == again.status_code == 200
            assert first.json()['created'] is True and again.json()['created'] is False
            assert again.json()['translation_uz'] == 'chidamli' and again.json()['id'] == first.json()['id']
    asyncio.run(run())
