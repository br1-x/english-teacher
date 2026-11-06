"""Personalization follows persisted evidence and never crosses learner accounts."""
import asyncio
import datetime as dt
import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select

from crud import build_learning_context, get_weak_areas, save_test_result
from models import Conversation, GrammarProgress, LearningAttempt, Message, User, Vocabulary
from models import TestResult as StoredTestResult
from routers import grammar
from services import ai_exercises, placement
from services.tutor_suggestions import suggestions
from test_daily_vocabulary import database_scenario
from test_learning_course import exercise, finish_active_lesson
from test_mixed_placement import attempt_for


def teaching():
    value = dict(objective_uz='O‘zingizni tanishtira olasiz.', formula='I + am + noun',
                usage_uz='Kim ekaningizni yoki holatingizni aytish uchun ishlating.',
                examples=[dict(en=text, uz='Tarjima', note_uz='Qisqa izoh')
                          for text in ['I am a student.', 'She is not tired.', 'Are you ready?']],
                mistakes=[dict(wrong='I is a student.', right='I am a student.', why_uz='I bilan am ishlatiladi.')])

    from test_grammar_pedagogy import active_teaching
    active = active_teaching()
    value.update({key: active[key] for key in ('discovery', 'guided', 'production')})
    return value


def test_grammar_generation_requires_usable_teaching_and_repairs(monkeypatch):
    calls = []
    async def chat(messages, **kwargs):
        calls.append(messages)
        payload = exercise()
        payload.pop('teaching')
        if len(calls) > 1:
            payload['teaching'] = teaching()
        return json.dumps(payload)
    monkeypatch.setattr(ai_exercises.ollama, 'chat', chat)
    result = asyncio.run(ai_exercises.generate_exercise('grammar', 'A1', 5, 'To be'))
    assert result['teaching']['formula'] == 'I + am + noun'
    assert len(calls) == 2
    assert 'Previous response was invalid' in calls[1][1]['content']


@pytest.mark.parametrize('field', ['objective_uz', 'formula', 'usage_uz', 'examples', 'mistakes'])
def test_incomplete_teaching_is_rejected(field):
    value = teaching()
    del value[field]
    with pytest.raises(ValueError):
        ai_exercises.validate_teaching(value)


def test_new_grammar_quiz_cannot_repeat_previous_questions(monkeypatch):
    calls = []
    async def chat(messages, **kwargs):
        calls.append(messages)
        return json.dumps(exercise('reading'))
    monkeypatch.setattr(ai_exercises.ollama, 'chat', chat)
    with pytest.raises(HTTPException) as error:
        asyncio.run(ai_exercises.generate_exercise('reading', 'A1', 5,
                    avoid_prompts=[exercise()['questions'][0]['prompt']]))
    assert error.value.status_code == 502
    assert len(calls) == 2


def test_suggestions_match_level_rotate_and_do_not_invent_weakness():
    async def scenario(session, user):
        user.level = 'A1'
        user.goal_type = 'english'
        await session.commit()
        first = await suggestions(session, user)
        other = await suggestions(session, user, rotation=1)
        assert first['level'] == 'A1'
        assert 2 <= len(first['suggestions']) <= 4
        assert first != other
        assert all('C1' not in item['prompt'] for item in first['suggestions'])
        assert all('writing' != item['skill'] for item in first['suggestions'])
        assert await get_weak_areas(session, user.id) == []
        assert not any('natija:' in item['reason'].lower() for item in first['suggestions'])
    asyncio.run(database_scenario(scenario))


def test_suggestions_use_graded_mistakes_and_keep_accounts_separate():
    async def scenario(session, user):
        user.level = 'A1'
        other = User(name='Another learner', level='C1', weak_areas=['reading'])
        session.add(other)
        await session.commit()
        private = exercise('reading')
        private['questions'][0]['prompt'] = 'PRIVATE_MARKER: What time does the train leave?'
        private['questions'][0]['answer'] = 'am'
        for question in private['questions']:
            question['explanation_uz'] = 'PRIVATE_EXPLANATION'
        await save_test_result(session, user, payload=private,
                               user_answers={str(i): 'is' for i in range(1, 6)})
        attempt = LearningAttempt(id='private-grammar', user_id=user.id, kind='grammar',
            topic_id='a1-be', level='A1', payload=exercise(),
            result={'percent': 40, 'details': [dict(id=1, prompt='PRIVATE_GRAMMAR', given='is', answer='am',
                                                  correct=False, explanation_uz='I bilan am.')]})
        session.add(attempt)
        await session.commit()
        count = await session.scalar(select(func.count(StoredTestResult.id)))
        first = await suggestions(session, user)
        own_text = json.dumps(first, ensure_ascii=False)
        assert 'PRIVATE_GRAMMAR' in own_text
        assert 'Server tekshirgan javob' in own_text
        assert 'PRIVATE_EXPLANATION' in own_text
        assert 'PRIVATE_' not in json.dumps(await suggestions(session, other))
        assert 'PRIVATE_' not in json.dumps(await build_learning_context(session, other))
        assert (await build_learning_context(session, user))['skill_accuracy']['reading'] == 0
        assert await get_weak_areas(session, other.id) == ['reading']
        assert await session.scalar(select(func.count(StoredTestResult.id))) == count
    asyncio.run(database_scenario(scenario))


def test_sent_suggestions_are_replaced_on_next_visit():
    async def scenario(session, user):
        first = await suggestions(session, user)
        sent = first['suggestions'][0]
        conversation = Conversation(user_id=user.id)
        session.add(conversation)
        await session.flush()
        session.add(Message(conversation_id=conversation.id, role='user', content=sent['prompt']))
        await session.commit()
        after = await suggestions(session, user)
        assert sent['prompt'] not in [item['prompt'] for item in after['suggestions']]
    asyncio.run(database_scenario(scenario))


@pytest.mark.parametrize('selected', ai_exercises.LEVELS)
def test_zero_placement_never_inherits_a_high_self_estimate(selected):
    attempt = attempt_for(selected)
    answers = {str(q['id']): '__unknown__' for e in attempt.payload['exercises'] for q in e['questions']}
    result = placement.grade(attempt, answers)
    assert result['level'] == 'A1'
    assert result['correct'] == 0
    assert all(section['level'] == 'A1' for section in result['sections'])


@pytest.mark.parametrize('value', [None, [], {}, 42, '   '])
def test_null_or_non_text_placement_answers_do_not_complete(value):
    attempt = attempt_for('B2')
    answers = {str(q['id']): value for e in attempt.payload['exercises'] for q in e['questions']}
    with pytest.raises(HTTPException) as error:
        placement.grade(attempt, answers)
    assert error.value.status_code == 422


def test_null_grammar_answers_do_not_unlock_key_or_write_progress(monkeypatch):
    async def generate(*args, **kwargs):
        return exercise()
    monkeypatch.setattr(grammar, 'generate_exercise', generate)
    async def evaluate(*args, **kwargs):
        return json.dumps({'correct': True, 'feedback_uz': 'To‘g‘ri.', 'improved_sentence': 'I am ready to learn.'})
    monkeypatch.setattr(grammar.ollama, 'chat', evaluate)
    async def scenario(session, user):
        first = await grammar.lesson('a1-be', grammar.LessonRequest(), user, session)
        await finish_active_lesson(session, user, first)
        with pytest.raises(HTTPException) as error:
            await grammar.grade('a1-be', grammar.GradeRequest(attempt_id=first['attempt_id'],
                                answers={str(i): None for i in range(1, 6)}), user, session)
        assert error.value.status_code == 422
        assert await session.scalar(select(func.count(GrammarProgress.id))) == 0
        assert (await session.get(LearningAttempt, first['attempt_id'])).result is None
    asyncio.run(database_scenario(scenario))


def test_study_day_rollover_uses_tashkent():
    from services.study_clock import study_day
    assert study_day(dt.datetime(2026, 11, 6, 18, 59, tzinfo=dt.timezone.utc)) == dt.date(2026, 11, 6)
    assert study_day(dt.datetime(2026, 11, 6, 19, 0, tzinfo=dt.timezone.utc)) == dt.date(2026, 11, 7)


def test_new_daily_words_are_due_after_local_midnight(monkeypatch):
    import crud
    day = dt.date(2026, 11, 7)
    monkeypatch.setattr(crud, 'study_day', lambda: day)
    async def scenario(session, user):
        card = Vocabulary(user_id=user.id, word='midnight', due_at=day,
                          translation_uz='yarim tun', times_seen=0, times_correct=0,
                          interval_days=0, repetitions=0, ease=2.5)
        session.add(card)
        await session.commit()
        assert [row.word for row in await crud.get_due_vocabulary(session, user.id)] == ['midnight']
        crud.schedule_next_review(card, 1)
        assert card.due_at == day + dt.timedelta(days=1)
    asyncio.run(database_scenario(scenario))
