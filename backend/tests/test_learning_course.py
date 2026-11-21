"""AI diagnostikasi, grammatika kursi va Reading oqimining shartnomalari."""
import asyncio
import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import select, func

from models import GrammarProgress, LearningAttempt, TestResult as StoredTestResult
from routers import content, grammar, onboarding
from schemas import OnboardingRequest, ReadingGenerateRequest
from services import ai_exercises, placement
from services.grammar_course import TOPICS
from test_daily_vocabulary import database_scenario


def exercise(skill='grammar', count=5, level='A1'):
    from test_grammar_pedagogy import active_teaching
    return dict(teaching_version=2, teaching=ai_exercises.validate_teaching(active_teaching()), skill=skill, difficulty=level, title='Learning English', material='A useful English passage. ' * 10,
        examples=['I am a student. — Men o‘quvchiman.'] * 3,
        questions=[dict(id=i + 1, kind='multiple_choice', prompt=f'Question {i + 1}: I ___ a student.',
            options=['am', 'is', 'are', 'be'], answer='am', explanation_uz='I bilan am ishlatiladi.') for i in range(count)])


async def finish_active_lesson(session, user, lesson):
    payload = (await session.get(LearningAttempt, lesson['attempt_id'])).payload
    for stage, questions in [('discovery', [payload['teaching']['discovery']['question']]),
                              ('guided', payload['teaching']['guided'])]:
        for question in questions:
            await grammar.practice('a1-be', grammar.PracticeRequest(attempt_id=lesson['attempt_id'],
                stage=stage, question_id=question['id'], answer=question['answer']), user, session)
    await grammar.apply_sentence('a1-be', grammar.ApplyRequest(attempt_id=lesson['attempt_id'],
        sentence='I am ready to learn.'), user, session)


def test_curriculum_has_every_level_and_all_twelve_tenses():
    assert len(TOPICS) == 101
    assert len({t['id'] for t in TOPICS}) == len(TOPICS)
    assert {t['level'] for t in TOPICS} == set(ai_exercises.LEVELS)
    for slug in ('present-simple', 'present-continuous', 'present-perfect', 'perfect-continuous',
                 'past-simple', 'past-continuous', 'past-perfect', 'past-perfect-continuous',
                 'future-will', 'future-continuous', 'future-perfect', 'future-perfect-continuous'):
        assert any(t['id'].endswith('-' + slug) for t in TOPICS)


@pytest.mark.parametrize('mutation', [
    lambda p: p['questions'].pop(),
    lambda p: p['questions'][0].update(answer='missing'),
    lambda p: p['questions'][0].update(options=['same', 'same']),
    lambda p: p['questions'][0].update(explanation_uz=''),
    lambda p: p['questions'][1].update(prompt=p['questions'][0]['prompt']),
])
def test_malformed_ai_questions_are_rejected(mutation):
    payload = exercise()
    mutation(payload)
    with pytest.raises(ValueError):
        ai_exercises.validate_questions(payload, 5)


def test_generation_repairs_invalid_output_and_respects_level(monkeypatch):
    calls = []
    async def chat(messages, **kwargs):
        calls.append(messages)
        return 'broken JSON' if len(calls) == 1 else json.dumps(exercise('reading'))
    monkeypatch.setattr(ai_exercises.ollama, 'chat', chat)
    result = asyncio.run(ai_exercises.generate_exercise('reading', 'A1', 5, 'school'))
    assert len(result['questions']) == 5
    assert len(calls) == 2
    assert 'CEFR A1' in calls[0][0]['content']
    assert 'Previous response was invalid' in calls[1][1]['content']


def test_grammar_requires_a_real_passing_attempt_and_persists_mastery(monkeypatch):
    calls = []
    async def generate(*args, **kwargs):
        calls.append(args)
        return exercise()
    monkeypatch.setattr(grammar, 'generate_exercise', generate)
    async def evaluate(*args, **kwargs):
        return json.dumps({'correct': True, 'feedback_uz': 'To‘g‘ri tuzdingiz.', 'improved_sentence': 'I am ready to learn.'})
    monkeypatch.setattr(grammar.ollama, 'chat', evaluate)
    async def scenario(session, user):
        first = await grammar.lesson('a1-be', grammar.LessonRequest(), user, session)
        again = await grammar.lesson('a1-be', grammar.LessonRequest(), user, session)
        assert first['attempt_id'] == again['attempt_id'] and len(calls) == 1
        assert 'answer' not in json.dumps(first)
        await finish_active_lesson(session, user, first)
        with pytest.raises(HTTPException) as exc:
            await grammar.grade('a1-be', grammar.GradeRequest(attempt_id=first['attempt_id'], answers={}), user, session)
        assert exc.value.status_code == 422
        await finish_active_lesson(session, user, first)
        answers = {str(i): 'am' if i < 4 else 'is' for i in range(1, 6)}
        fail = await grammar.grade('a1-be', grammar.GradeRequest(attempt_id=first['attempt_id'], answers=answers), user, session)
        assert fail['percent'] == 60 and not fail['completed']
        # Baholangan urinishga boshqa javob yuborib o‘zlashtirish belgisi olinmaydi.
        all_correct = {str(i): 'am' for i in range(1, 6)}
        same = await grammar.grade('a1-be', grammar.GradeRequest(attempt_id=first['attempt_id'], answers=all_correct), user, session)
        assert same['percent'] == 60
        second = await grammar.lesson('a1-be', grammar.LessonRequest(refresh=True), user, session)
        await finish_active_lesson(session, user, second)
        passed = await grammar.grade('a1-be', grammar.GradeRequest(attempt_id=second['attempt_id'], answers=all_correct), user, session)
        assert passed['completed'] and passed['percent'] == 100
        course = await grammar.curriculum(user, session)
        topic = next(t for t in course['topics'] if t['id'] == 'a1-be')
        assert topic['completed'] and topic['best_score'] == 100 and course['completed'] == 1
        assert await session.scalar(select(func.count(GrammarProgress.id))) == 1
        assert await session.scalar(select(func.count(StoredTestResult.id))) == 2
        other = SimpleNamespace(id=user.id + 1)
        with pytest.raises(HTTPException) as exc:
            await grammar.grade('a1-be', grammar.GradeRequest(attempt_id=second['attempt_id'], answers=all_correct), other, session)
        assert exc.value.status_code == 404
    asyncio.run(database_scenario(scenario))


@pytest.mark.parametrize('listening_count', [5, 10])
def test_a1_placement_has_20_grammar_5_reading_and_audio_without_leaking_answers(monkeypatch, listening_count):
    calls = []
    async def generate(skill, level, count, topic, *, question_levels=None):
        calls.append((skill, level, count))
        result = exercise(skill, count, level)
        for question, value in zip(result["questions"], question_levels or [level] * count):
            question["level"] = value
        return result
    async def synthesize(*args, **kwargs):
        return b'fake audio', 'audio/mpeg', False
    monkeypatch.setattr(placement, 'generate_exercise', generate)
    monkeypatch.setattr(placement.tts, 'synthesize', synthesize)
    monkeypatch.setattr(placement, 'save_listening_audio', lambda data: 'test.mp3')
    async def scenario(session, user):
        first = await placement.prepare(session, user, 'A1', listening_count)
        second = await placement.prepare(session, user, 'A1', listening_count)
        assert first.id == second.id and len(calls) == 3
        public = placement.public_test(first)
        assert [len(s['questions']) for s in public['sections']] == [20, 5, listening_count]
        assert public['listening_audio_url'].endswith('test.mp3')
        ids = [q['id'] for s in public['sections'] for q in s['questions']]
        assert len(set(ids)) == len(ids)
        assert 'answer' not in json.dumps(public)
        assert 'explanation_uz' not in json.dumps(public)
        assert 'listening_script' not in public
        with pytest.raises(HTTPException):
            placement.grade(first, {})
        answers = {str(q['id']): q['answer'] for e in first.payload['exercises'] for q in e['questions']}
        result = placement.grade(first, answers)
        assert result['correct'] == 25 + listening_count
        assert result['level'] == 'C1'
        # Sana majburiy emas; profil va o‘lchangan daraja bazada saqlanadi.
        req = OnboardingRequest(attempt_id=first.id, name='New learner', target_band=7,
                                 daily_study_minutes=30, answers=answers)
        completed = await onboarding.onboarding_complete(req, user, session)
        assert completed.level == 'C1' and completed.exam_date is None
        assert completed.name == 'New learner' and completed.daily_study_minutes == 30
        count = await session.scalar(select(func.count(StoredTestResult.id)))
        repeated = await onboarding.onboarding_complete(req, user, session)
        assert repeated.total == completed.total
        assert await session.scalar(select(func.count(StoredTestResult.id))) == count == 3
    asyncio.run(database_scenario(scenario))


def test_reading_ai_mode_needs_no_cache_or_scraper(monkeypatch):
    async def generate(*args):
        assert args[:3] == ('reading', 'A1', 5)
        return exercise('reading')
    async def forbidden(*args):
        raise AssertionError('AI rejimida kesh va scraper chaqirilmasin')
    monkeypatch.setattr(content, 'generate_exercise', generate)
    monkeypatch.setattr(content, '_resolve_article', forbidden)
    result = asyncio.run(content.reading_generate(ReadingGenerateRequest(difficulty='A1'), SimpleNamespace(), None))
    assert result.source == 'ai' and result.difficulty == 'A1'
    assert len(result.test['questions']) == 5 and result.passage


def test_reading_broken_questions_are_not_returned_as_success(monkeypatch):
    async def resolve(*args):
        return SimpleNamespace(title='Passage', body='Text ' * 300, url='https://example.org', id=1), True
    async def chat(*args):
        return 'No quiz'
    monkeypatch.setattr(content, '_resolve_article', resolve)
    monkeypatch.setattr(content, '_chat', chat)
    with pytest.raises(HTTPException) as exc:
        asyncio.run(content.reading_generate(ReadingGenerateRequest(source='cache'), SimpleNamespace(), None))
    assert exc.value.status_code == 502


def test_rate_limit_wait_is_bounded_and_retried(monkeypatch):
    calls, waits = [], []
    async def chat(*args, **kwargs):
        calls.append(kwargs)
        if len(calls) == 1:
            raise ai_exercises.OllamaError('API limiti (429). 12 soniyadan keyin qayta urinib ko‘ring.')
        return json.dumps(exercise('reading'))
    async def sleep(seconds):
        waits.append(seconds)
    monkeypatch.setattr(ai_exercises.ollama, 'chat', chat)
    monkeypatch.setattr(ai_exercises.asyncio, 'sleep', sleep)
    assert asyncio.run(ai_exercises.generate_exercise('reading', 'A1', 5))['questions']
    assert waits == [12]
    assert calls[-1]['num_predict'] == 1750


def test_placement_resumes_after_partial_generation_failure(monkeypatch):
    calls = []
    failed = False
    async def generate(skill, level, count, topic, *, question_levels=None):
        nonlocal failed
        calls.append(skill)
        if skill == 'reading' and not failed:
            failed = True
            raise HTTPException(503, 'Temporary provider limit')
        result = exercise(skill, count, level)
        for question, value in zip(result["questions"], question_levels or [level] * count):
            question["level"] = value
        return result
    async def synthesize(*args, **kwargs):
        return b'audio', 'audio/mpeg', False
    monkeypatch.setattr(placement, 'generate_exercise', generate)
    monkeypatch.setattr(placement.tts, 'synthesize', synthesize)
    monkeypatch.setattr(placement, 'save_listening_audio', lambda _: 'test.mp3')
    async def scenario(session, user):
        with pytest.raises(HTTPException):
            await placement.prepare(session, user, 'A1', 5)
        stored = await session.scalar(select(LearningAttempt))
        assert [e['skill'] for e in stored.payload['exercises']] == ['grammar']
        resumed = await placement.prepare(session, user, 'A1', 5)
        assert resumed.id == stored.id
        assert len(resumed.payload['exercises']) == 3
        assert calls == ['grammar', 'reading', 'reading', 'listening']
    asyncio.run(database_scenario(scenario))


@pytest.mark.parametrize('failure', ['timeout','disconnect'])
def test_transient_provider_failure_retries_without_losing_generation(monkeypatch,failure,caplog):
    import httpx
    calls,waits=[],[]
    async def chat(*args,**kwargs):
        calls.append(kwargs)
        if len(calls)==1:
            try:
                if failure=='timeout':
                    raise httpx.ReadTimeout('')
                raise httpx.RemoteProtocolError('connection interrupted')
            except httpx.TransportError as cause:
                raise ai_exercises.OllamaError('provider transport failure') from cause
        return json.dumps(exercise('reading'))
    async def sleep(seconds):waits.append(seconds)
    monkeypatch.setattr(ai_exercises.ollama,'chat',chat)
    monkeypatch.setattr(ai_exercises.asyncio,'sleep',sleep)
    result=asyncio.run(ai_exercises.generate_exercise('reading','B2',5,'PRIVATE_LEARNER_TEXT'))
    assert len(result['questions'])==5 and len(calls)==2 and waits==[1]
    assert 'PRIVATE_LEARNER_TEXT' not in caplog.text
    assert 'Exercise request failed' in caplog.text


def test_repeated_provider_timeout_is_bounded_and_explained(monkeypatch):
    import httpx
    calls=[]
    async def chat(*args,**kwargs):
        calls.append(1)
        try:raise httpx.ReadTimeout('')
        except httpx.ReadTimeout as cause:
            raise ai_exercises.OllamaError('timeout') from cause
    async def sleep(seconds):pass
    monkeypatch.setattr(ai_exercises.ollama,'chat',chat)
    monkeypatch.setattr(ai_exercises.asyncio,'sleep',sleep)
    with pytest.raises(HTTPException) as caught:
        asyncio.run(ai_exercises.generate_exercise('reading','B2',5))
    assert caught.value.status_code==503 and len(calls)==2
    assert 'kutish vaqti tugadi' in caught.value.detail


def test_invalid_provider_credentials_are_not_retried(monkeypatch):
    calls=[]
    async def chat(*args,**kwargs):
        calls.append(1)
        raise ai_exercises.OllamaError('Intern API 401: Invalid key')
    monkeypatch.setattr(ai_exercises.ollama,'chat',chat)
    with pytest.raises(HTTPException) as caught:
        asyncio.run(ai_exercises.generate_exercise('reading','B2',5))
    assert caught.value.status_code==503 and len(calls)==1
