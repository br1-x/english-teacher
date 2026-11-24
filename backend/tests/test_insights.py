"""Band prediction, the daily study plan, the weekly goal, the year in review and offline-safe SRS reviews."""
from __future__ import annotations

import asyncio
import datetime as dt
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base, get_session
from deps import get_current_user
from models import (
    DailyTaskPlan, ReadingBankAttempt, SpeakingAttempt, TestResult, User, Vocabulary, WeeklyGoalWin,
    WritingSubmission, XpEvent,
)
from routers import insights, progress
from services import band_prediction as bp
from services import daily_tasks, reading_bank, weekly_goal
from services.engagement import activity_summary, day_bounds
from services.year_review import year_review
from test_daily_vocabulary import database_scenario
from test_reading_bank import build

TODAY = dt.date(2026, 11, 24)


def at(day: dt.date, hour: int = 12) -> dt.datetime:
    """A naive UTC timestamp inside the given Tashkent study day."""
    return day_bounds(day)[0] + dt.timedelta(hours=hour)


def writing(user_id, day, band, task='task2', **criteria):
    return WritingSubmission(user_id=user_id, task_type=task, body='essay', band_estimate=band, created_at=at(day),
                             **criteria)


def listening(user_id, day, band, official=True):
    return TestResult(user_id=user_id, skill='listening', title='Mock test — Listening', total_questions=40,
                      correct_count=30, score_percent=75, band_estimate=band, counts_for_band=official,
                      created_at=at(day))


def speaking(user_id, day, band, session):
    return SpeakingAttempt(user_id=user_id, session=session, question_id='q1', question='Q?', overall_band=band,
                           band_fluency=band - 0.5, band_lexical=band, band_grammar=band, band_pronunciation=band,
                           created_at=at(day))


def test_ielts_rounding_follows_the_official_quarters():
    assert [bp.ielts_round(v) for v in (6.1, 6.25, 6.6, 6.75, 6.875)] == [6.0, 6.5, 6.5, 7.0, 7.0]


def test_reading_question_types_are_inferred_from_the_key_and_html(tmp_path, monkeypatch):
    build(tmp_path, monkeypatch)
    test = reading_bank.get_test('p1-7')
    assert bp.question_types(test) == {'1': 'tfng', '2': 'completion', '3': 'multiple_choice',
                                       '4': 'headings', '5': 'multiple_choice'}


def test_no_evidence_is_reported_honestly():
    async def scenario(session, user):
        result = await bp.band_prediction(session, user, TODAY)
        assert result['band'] is None and result['confidence'] == 'none' and result['weakest'] is None
        assert [row['skill'] for row in result['missing']] == list(bp.SKILLS)
        assert len(result['trend']) == bp.TREND_WEEKS and all(p['band'] is None for p in result['trend'])

    asyncio.run(database_scenario(scenario))


def test_prediction_weighs_skills_and_names_the_weakest_area(tmp_path, monkeypatch):
    build(tmp_path, monkeypatch)

    async def scenario(session, user):
        # Reading: the heading question (4) is wrong in every attempt; the other types are right.
        answers = {'1': 'TRUE', '2': 'hive', '3_5': ['C', 'A'], '4': 'II'}
        for index in range(4):
            day = TODAY - dt.timedelta(days=index + 1)
            session.add(ReadingBankAttempt(user_id=user.id, session=f'rb-{index}', test_id='p1-7', answers=answers,
                                           correct=4, total=5, band=5.0, created_at=at(day)))
        session.add_all([
            listening(user.id, TODAY - dt.timedelta(days=2), 6.5),
            listening(user.id, TODAY - dt.timedelta(days=9), 6.5),
            writing(user.id, TODAY - dt.timedelta(days=4), 6.0, band_tr=6.0, band_cc=5.5, band_lr=6.0, band_gra=6.5),
            writing(user.id, TODAY - dt.timedelta(days=11), 6.0),
            # Old evidence outside the window never counts.
            writing(user.id, TODAY - dt.timedelta(days=400), 9.0),
        ])
        await session.commit()
        result = await bp.band_prediction(session, user, TODAY)
        skills = {row['skill']: row for row in result['skills']}
        assert skills['reading']['band'] == 5.0 and skills['listening']['band'] == 6.5 and skills['writing']['band'] == 6.0
        assert skills['speaking']['band'] is None and [row['skill'] for row in result['missing']] == ['speaking']
        # (5.0 + 6.5 + 6.0) / 3 = 5.83 -> 6.0; three skills with enough results is medium confidence.
        assert result['band'] == 6.0 and result['confidence'] == 'medium' and result['range'] == [5.5, 6.5]
        weakest = result['weakest']
        assert weakest['skill'] == 'reading' and weakest['area']['key'] == 'headings'
        assert weakest['title'] == 'Reading: Matching headings' and weakest['path'] == '/practise/reading-tests'
        assert skills['writing']['areas'][0]['key'] == 'band_cc'
        assert result['trend'][-1]['band'] == 6.0 and result['trend'][0]['band'] is None

    asyncio.run(database_scenario(scenario))


def test_all_four_skills_with_enough_results_is_high_confidence():
    async def scenario(session, user):
        for offset in (1, 3):
            day = TODAY - dt.timedelta(days=offset)
            session.add_all([
                listening(user.id, day, 7.0), writing(user.id, day, 6.5),
                TestResult(user_id=user.id, skill='reading', title='Mock test — Reading', total_questions=40,
                           band_estimate=7.0, counts_for_band=True, created_at=at(day)),
                *[speaking(user.id, day, 6.0, f'sp-{offset}-{n}') for n in range(3)],
            ])
        await session.commit()
        result = await bp.band_prediction(session, user, TODAY)
        assert result['confidence'] == 'high' and result['band'] == 6.5 and result['missing'] == []
        assert result['weakest']['skill'] == 'speaking' and result['weakest']['area']['key'] == 'band_fluency'

    asyncio.run(database_scenario(scenario))


def test_daily_plan_targets_the_weakest_skill_and_ticks_itself_off():
    async def scenario(session, user):
        user.exam_date = TODAY + dt.timedelta(days=42)
        session.add_all([listening(user.id, TODAY - dt.timedelta(days=2), 7.0),
                         writing(user.id, TODAY - dt.timedelta(days=2), 5.0),
                         TestResult(user_id=user.id, skill='reading', title='Mock', total_questions=40,
                                    band_estimate=7.5, counts_for_band=True, created_at=at(TODAY - dt.timedelta(days=2)))])
        await session.commit()
        plan = await daily_tasks.daily_plan(session, user, TODAY)
        assert plan['countdown'] == 'Imtihoningizga 42 kun qoldi' and plan['days_left'] == 42
        keys = [task['key'] for task in plan['tasks']]
        # Speaking has no result yet, so it leads; then words; then grammar or the next weakest skill.
        assert keys[0] == 'speaking' and keys[1] == 'daily_words' and len(keys) == 3
        assert plan['done'] == 0
        # Doing the activity ticks the task; a new estimate does not reshuffle today's plan.
        session.add(speaking(user.id, TODAY, 8.0, 'today-1'))
        await session.commit()
        again = await daily_tasks.daily_plan(session, user, TODAY)
        assert [task['key'] for task in again['tasks']] == keys
        assert again['tasks'][0]['done'] and again['done'] == 1
        assert await session.scalar(select(func.count(DailyTaskPlan.id))) == 1

    asyncio.run(database_scenario(scenario))


def test_final_week_plan_uses_exam_format_and_due_reviews():
    prediction = {'missing': [], 'weakest': {'skill': 'writing', 'title': 'Writing: Task Response'},
                  'skills': [{'skill': 'writing', 'band': 5.5}, {'skill': 'reading', 'band': 6.5}]}
    tasks = daily_tasks.choose_tasks(today=TODAY, days_left=5, goal_type='ielts', due_reviews=12, prediction=prediction)
    assert [t['key'] for t in tasks][0] == 'writing' and tasks[0]['reason'].startswith('Eng zaif joyingiz')
    assert {t['key'] for t in tasks[1:]} & {'mock', 'mistakes'} and tasks[2]['key'] == 'vocab_review'
    assert daily_tasks.countdown_text(0) == 'Imtihon — bugun! Omad!' and daily_tasks.countdown_text(None) is None


def test_weekly_goal_is_rewarded_once_and_unlocks_the_badge():
    async def scenario(session, user):
        monday = TODAY - dt.timedelta(days=TODAY.weekday())
        await weekly_goal.set_goal(session, user, 3, 100)
        for offset in range(3):
            day = monday + dt.timedelta(days=offset)
            session.add(writing(user.id, day, 6.0))  # 25 XP and 20 minutes each
            session.add(XpEvent(user_id=user.id, source='game', ref=f'g{offset}', amount=20, day=day))
        await session.commit()
        state = await weekly_goal.weekly_goal(session, user, monday + dt.timedelta(days=2))
        assert state['active_days'] == 3 and state['xp'] == 135 and state['met'] and state['won_now']
        repeat = await weekly_goal.weekly_goal(session, user, monday + dt.timedelta(days=2))
        assert repeat['met'] and not repeat['won_now'] and repeat['wins'] == 1 and repeat['week_streak'] == 1
        bonus = await session.scalar(select(func.sum(XpEvent.amount)).where(XpEvent.source == 'weekly_goal'))
        assert bonus == weekly_goal.BONUS_XP
        activity = await activity_summary(session, user, monday + dt.timedelta(days=2))
        badge = next(b for b in activity['achievements'] if b['id'] == 'weekly_goal_1')
        assert badge['unlocked'] and activity['stats']['weekly_goals'] == 1

    asyncio.run(database_scenario(scenario))


def test_weekly_goal_rejects_unknown_targets_and_isolates_learners():
    async def scenario(session, user):
        other = User(name='Other')
        session.add(other)
        await session.commit()
        try:
            await weekly_goal.set_goal(session, user, 2, 100)
        except weekly_goal.GoalError:
            pass
        else:
            raise AssertionError('2 days per week is not an option')
        await weekly_goal.set_goal(session, user, 5, 150)
        assert (await weekly_goal.weekly_goal(session, other, TODAY))['goal'] is None
        assert await session.scalar(select(func.count(WeeklyGoalWin.id))) == 0

    asyncio.run(database_scenario(scenario))


def test_year_review_counts_only_that_year():
    async def scenario(session, user):
        session.add_all([
            writing(user.id, dt.date(2026, 3, 2), 6.5), writing(user.id, dt.date(2026, 3, 3), 7.0),
            writing(user.id, dt.date(2025, 12, 31), 8.0),
            listening(user.id, dt.date(2026, 5, 1), 6.0),
            Vocabulary(user_id=user.id, word='resilient', due_at=TODAY, times_correct=2, created_at=at(dt.date(2026, 2, 1))),
            Vocabulary(user_id=user.id, word='unseen', due_at=TODAY, times_correct=0, created_at=at(dt.date(2026, 2, 1))),
        ])
        await session.commit()
        review = await year_review(session, user, 2026, TODAY)
        assert review['writing'] == 2 and review['tests'] == 1 and review['words_learned'] == 1
        assert review['best_bands'] == {'reading': None, 'listening': 6.0, 'writing': 7.0, 'speaking': None}
        assert review['best_streak'] == 2 and review['active_days'] == 3 and review['top_month'] == 3
        assert review['xp'] == 2 * 25 + 50 and review['has_activity']

    asyncio.run(database_scenario(scenario))


@asynccontextmanager
async def client(tmp_path):
    engine = create_async_engine('sqlite+aiosqlite:///' + str(tmp_path / 'insights.db'))
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with factory() as session:
        session.add_all([User(name='Learner'), User(name='Other')])
        await session.commit()
    app = FastAPI()
    app.include_router(insights.router)
    app.include_router(progress.router)

    async def session_dependency():
        async with factory() as session:
            yield session

    async def current_user(request: Request):
        async with factory() as session:
            return await session.get(User, int(request.headers.get('X-User', '1')))

    app.dependency_overrides[get_session] = session_dependency
    app.dependency_overrides[get_current_user] = current_user
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://test') as http:
        try:
            yield http, factory
        finally:
            await engine.dispose()


def test_replayed_offline_review_is_applied_once(tmp_path):
    async def run():
        async with client(tmp_path) as (http, factory):
            async with factory() as session:
                card = Vocabulary(user_id=1, word='thrive', due_at=dt.date(2020, 1, 1))
                session.add(card)
                await session.commit()
            body = {'quality': 4, 'review_id': 'offline-review-1'}
            first = (await http.post(f'/api/progress/vocabulary/{card.id}/review', json=body)).json()
            again = (await http.post(f'/api/progress/vocabulary/{card.id}/review', json=body)).json()
            assert first['times_seen'] == again['times_seen'] == 1 and first['due_at'] == again['due_at']
            # Another learner cannot review the card, even with a fresh key.
            other = await http.post(f'/api/progress/vocabulary/{card.id}/review', headers={'X-User': '2'},
                                    json={'quality': 4, 'review_id': 'offline-review-2'})
            assert other.status_code == 404
            # The failed attempt did not burn its key for the learner who owns that key.
            plain = (await http.post(f'/api/progress/vocabulary/{card.id}/review', json={'quality': 5})).json()
            assert plain['times_seen'] == 2

    asyncio.run(run())


def test_insight_endpoints_answer_for_the_signed_in_learner(tmp_path):
    async def run():
        async with client(tmp_path) as (http, _):
            band = (await http.get('/api/insights/band')).json()
            assert band['confidence'] == 'none'
            plan = (await http.get('/api/insights/daily-plan')).json()
            assert plan['total'] == 3 and plan['countdown'] is None
            assert (await http.put('/api/insights/weekly-goal', json={'days_per_week': 9, 'xp_per_week': 100})).status_code == 422
            goal = (await http.put('/api/insights/weekly-goal', json={'days_per_week': 5, 'xp_per_week': 150})).json()
            assert goal['goal'] == {'days_per_week': 5, 'xp_per_week': 150}
            assert (await http.get('/api/insights/weekly-goal', headers={'X-User': '2'})).json()['goal'] is None
            assert (await http.get('/api/insights/year?year=2099')).status_code == 422
            year = (await http.get('/api/insights/year')).json()
            assert year['has_activity'] is False
            nudges = (await http.get('/api/insights/nudges')).json()
            assert nudges['active_today'] is False and nudges['plan']['total'] == 3

    asyncio.run(run())
