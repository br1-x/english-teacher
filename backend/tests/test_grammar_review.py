"""Spaced grammar mistake review: schedule, idempotent answers and finish, hearts, XP and scoping."""
import asyncio
import datetime as dt
import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select

from models import GrammarMastery, GrammarPracticeLog, GrammarReviewItem, Mistake, XpEvent
from routers import grammar, grammar_review as review_router
from services import grammar_review
from services.mistakes import notebook, record_mistakes
from services.study_clock import study_day
from test_daily_vocabulary import database_scenario
from test_grammar_drills import lesson_with_drills, mock_generation
from tests.test_auth import clients, register

TODAY = study_day()


def at_day(monkeypatch, day):
    monkeypatch.setattr(review_router, 'study_day', lambda: day)


def test_intervals_grow_on_right_answers_and_reset_on_wrong_ones():
    day = dt.date(2026, 11, 2)
    assert grammar_review.first_due(day) == day + dt.timedelta(days=1)
    assert grammar_review.next_review(0, True, day) == (1, day + dt.timedelta(days=3))
    assert grammar_review.next_review(1, True, day) == (2, day + dt.timedelta(days=7))
    assert grammar_review.next_review(2, True, day) == (3, day + dt.timedelta(days=14))
    assert grammar_review.next_review(3, True, day) == (4, day + dt.timedelta(days=30))
    assert grammar_review.next_review(4, True, day) == (4, None)  # graduated
    assert grammar_review.next_review(3, False, day) == (0, day + dt.timedelta(days=1))
    assert grammar_review.session_xp(0, 0) == 0 and grammar_review.session_xp(3, 4) == 11
    assert grammar_review.session_xp(10, 10) == grammar_review.XP_MAX


def test_review_steps_hide_keys_and_skip_questions_the_drill_ui_cannot_show():
    choose = dict(kind='multiple_choice', prompt='She ___ a doctor.', options=['is', 'are'], answer='is', explanation_uz='x')
    step = grammar_review.review_step(choose)
    assert step['kind'] == 'choose' and step['converted']
    public = grammar_review.public_step(step, 3)
    assert public['id'] == 3 and 'answer' not in public and 'explanation_uz' not in json.dumps(public)
    assert grammar_review.grade_step(step, 'is')['correct'] and not grammar_review.grade_step(step, 'are')['correct']
    assert grammar_review.review_step(dict(kind='short_answer', prompt='Why?', answer='because')) is None


async def mistakes_for(session, user):
    """One wrong lesson drill (word order) and one wrong lesson-test question."""
    lesson = await grammar.lesson('a1-be', grammar.LessonRequest(), user, session)
    wrong = await grammar.drill('a1-be', grammar.DrillRequest(attempt_id=lesson['attempt_id'], drill_id=3,
                                                              answer='I is a student'), user, session)
    assert not wrong['correct']
    await record_mistakes(session, user.id, 'grammar', [dict(
        kind='multiple_choice', prompt='They ___ happy.', options=['is', 'are'], answer='are',
        explanation_uz='They bilan are.', topic_id='a1-be')])
    await session.commit()


def test_review_session_is_spaced_idempotent_and_scoped(monkeypatch):
    mock_generation(monkeypatch, lesson_with_drills())

    async def scenario(session, user):
        await mistakes_for(session, user)
        # The notebook never shows the drill key.
        assert 'I am a student' not in json.dumps(await notebook(session, user.id))
        at_day(monkeypatch, TODAY)
        assert (await review_router.review_overview(user, session))['due'] == 0  # first review is tomorrow
        empty = await review_router.review_start(user, session)
        assert empty['attempt_id'] is None and empty['items'] == [] and empty['scheduled'] == 2

        tomorrow = TODAY + dt.timedelta(days=1)
        at_day(monkeypatch, tomorrow)
        assert (await review_router.review_overview(user, session))['due'] == 2
        started = await review_router.review_start(user, session)
        text = json.dumps(started)
        assert 'I am a student' not in text and '"answer"' not in text and 'explanation_uz' not in text
        assert {item['kind'] for item in started['items']} == {'order', 'choose'}
        assert all(item['topic_id'] == 'a1-be' for item in started['items'])
        assert (await review_router.review_start(user, session))['attempt_id'] == started['attempt_id']  # resume
        order = next(item for item in started['items'] if item['kind'] == 'order')
        choose = next(item for item in started['items'] if item['kind'] == 'choose')
        attempt_id = started['attempt_id']

        def item_row(public):
            return session.scalar(select(GrammarReviewItem).join(Mistake, Mistake.id == GrammarReviewItem.mistake_id)
                                  .where(Mistake.question['kind'].as_string() == ('fill_blank' if public['kind'] == 'order' else 'multiple_choice')))

        wrong = await review_router.review_answer(attempt_id, review_router.ReviewAnswer(item_id=order['id'], answer='I is a student'), user, session)
        assert not wrong['correct'] and wrong['answer'] == 'I am a student'
        hearts = wrong['hearts']['hearts']
        again = await review_router.review_answer(attempt_id, review_router.ReviewAnswer(item_id=order['id'], answer='I  is a student'), user, session)
        assert again == wrong  # a retried request costs no second heart
        right = await review_router.review_answer(attempt_id, review_router.ReviewAnswer(item_id=order['id'], answer='I am a student'), user, session)
        assert right['correct'] and right['progress']['drills_done'][str(order['id'])]
        row = await item_row(order)
        # Only the first answer moves the schedule: wrong -> back to one day.
        assert (row.step, row.due_on) == (0, tomorrow + dt.timedelta(days=1))

        first = await review_router.review_answer(attempt_id, review_router.ReviewAnswer(item_id=choose['id'], answer='are'), user, session)
        assert first['correct'] and first['hearts']['hearts'] == hearts
        await review_router.review_answer(attempt_id, review_router.ReviewAnswer(item_id=choose['id'], answer='are'), user, session)
        row = await item_row(choose)
        assert (row.step, row.due_on) == (1, tomorrow + dt.timedelta(days=3))  # advanced once

        with pytest.raises(HTTPException) as exc:  # another learner cannot touch the session
            await review_router.review_answer(attempt_id, review_router.ReviewAnswer(item_id=1, answer='are'),
                                              SimpleNamespace(id=user.id + 1, level='A1'), session)
        assert exc.value.status_code == 404
        with pytest.raises(HTTPException) as exc:
            await review_router.review_finish(attempt_id, SimpleNamespace(id=user.id + 1, level='A1'), session)
        assert exc.value.status_code == 404

        result = await review_router.review_finish(attempt_id, user, session)
        assert (result['correct'], result['total'], result['xp_awarded']) == (1, 2, grammar_review.session_xp(1, 2))
        assert await review_router.review_finish(attempt_id, user, session) == result
        assert await session.scalar(select(func.count(XpEvent.id)).where(
            XpEvent.user_id == user.id, XpEvent.source == 'grammar_review')) == 1
        assert await session.scalar(select(func.count(GrammarPracticeLog.id)).where(GrammarPracticeLog.user_id == user.id)) == 1
        with pytest.raises(HTTPException) as exc:
            await review_router.review_answer(attempt_id, review_router.ReviewAnswer(item_id=1, answer='are'), user, session)
        assert exc.value.status_code == 409
        # Nothing is due again until the next interval.
        assert (await review_router.review_overview(user, session))['due'] == 0

    asyncio.run(database_scenario(scenario))


def test_right_answer_after_thirty_days_graduates_and_closes_the_mistake(monkeypatch):
    async def scenario(session, user):
        await record_mistakes(session, user.id, 'grammar', [dict(
            kind='multiple_choice', prompt='He ___ tall.', options=['is', 'are'], answer='is', explanation_uz='x',
            topic_id='a1-be')])
        await session.commit()
        await grammar_review.sync_items(session, user.id)
        item = await session.scalar(select(GrammarReviewItem))
        item.step, item.due_on = 4, TODAY
        await session.commit()
        at_day(monkeypatch, TODAY)
        started = await review_router.review_start(user, session)
        await review_router.review_answer(started['attempt_id'], review_router.ReviewAnswer(item_id=1, answer='is'), user, session)
        assert item.due_on is None
        assert (await session.get(Mistake, item.mistake_id)).resolved_at is not None
        overview = await review_router.review_overview(user, session)
        assert overview['due'] == 0 and overview['scheduled'] == 0
        # A new wrong answer to the same question in a lesson starts the schedule again.
        await record_mistakes(session, user.id, 'grammar', [dict(
            kind='multiple_choice', prompt='He ___ tall.', options=['is', 'are'], answer='is', explanation_uz='x',
            topic_id='a1-be')])
        await session.commit()
        await grammar_review.sync_items(session, user.id)
        assert item.step == 0 and item.due_on == TODAY + dt.timedelta(days=1)

    asyncio.run(database_scenario(scenario))


def test_review_crowns_count_only_once_and_need_a_completed_lesson(monkeypatch):
    async def scenario(session, user):
        questions = [dict(kind='multiple_choice', prompt=f'Q{i} ___', options=['a', 'b'], answer='a', explanation_uz='x',
                          topic_id='a1-be') for i in range(3)]
        await record_mistakes(session, user.id, 'grammar', questions)
        await session.commit()
        at_day(monkeypatch, TODAY + dt.timedelta(days=1))
        started = await review_router.review_start(user, session)
        for item in started['items']:
            await review_router.review_answer(started['attempt_id'], review_router.ReviewAnswer(item_id=item['id'], answer='a'), user, session)
        result = await review_router.review_finish(started['attempt_id'], user, session)
        assert result['perfect'] and result['crowns'] == [{'topic_id': 'a1-be', 'before': 0, 'after': 0, 'title': result['crowns'][0]['title']}]
        row = await session.scalar(select(GrammarMastery).where(GrammarMastery.user_id == user.id))
        assert row.crowns == 0 and row.practiced_on == TODAY + dt.timedelta(days=1)  # practice, but no lesson crown yet

    asyncio.run(database_scenario(scenario))


def test_review_endpoints_require_login(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, _b, _factory):
            for path in ('/api/grammar/review', '/api/grammar/mastery', '/api/grammar/weekly'):
                assert (await a.get(path)).status_code == 401
            assert (await a.post('/api/grammar/review/start')).status_code == 401
            assert (await register(a)).status_code == 201
            overview = (await a.get('/api/grammar/review')).json()
            assert overview['due'] == 0 and overview['intervals'] == [1, 3, 7, 14, 30]
            assert (await a.get('/api/grammar/weekly')).json()['sessions'] == 0
            assert (await a.post('/api/grammar/review/missing/finish')).status_code == 404
    asyncio.run(run())
