"""Optional Selfi lesson drills: generation gate, private keys, grading, resume and scoping."""
import asyncio
import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from models import GrammarSharedLesson, LearningAttempt
from routers import grammar
from services import grammar_drills, grammar_pregenerate
from services.grammar_course import TOPICS
from test_daily_vocabulary import database_scenario
from test_grammar_v3 import FakeSession
from test_learning_course import exercise


def raw_drills():
    return [
        dict(kind='choose', prompt_uz='Qaysi gap toʼgʼri?', options=['She is a doctor.', 'She are a doctor.'],
             answer='She is a doctor.', explanation_uz='She bilan is ishlatiladi.'),
        dict(kind='choose', prompt_uz='Qaysi gap toʼgʼri?', options=['They am happy.', 'They are happy.', 'They is happy.'],
             answer='They are happy.', explanation_uz='They bilan are ishlatiladi.'),
        dict(kind='order', translation_uz='Men talabaman.', answer='I am a student', distractors=['is'],
             explanation_uz='I bilan am.'),
        dict(kind='order', translation_uz='Biz uyda emasmiz.', answer="We aren't at home.", distractors=['isn\'t', 'am'],
             explanation_uz='We bilan are not.'),
        dict(kind='gap', sentence='My brother ___ tall.', hint='(be)', answer='is', explanation_uz='Birlik: is.'),
        dict(kind='gap', sentence='You ___ not late.', hint='(be)', answer='are', explanation_uz='You bilan are.'),
    ]


def lesson_with_drills():
    return grammar_drills.with_drills(exercise(), grammar_drills.validate_drills(raw_drills(), 'a1-be'))


def mock_generation(monkeypatch, payload):
    async def generate(*args, **kwargs):
        return payload
    monkeypatch.setattr(grammar, 'generate_exercise', generate)


def test_quality_gate_rejects_bad_drills():
    drills = grammar_drills.validate_drills(raw_drills(), 'seed')
    assert [d['id'] for d in drills] == [1, 2, 3, 4, 5, 6]
    order = drills[2]
    assert sorted(order['tokens']) == sorted(['I', 'am', 'a', 'student', 'is'])
    assert order['tokens'][:4] != ['I', 'am', 'a', 'student']
    cases = [
        lambda r: r[:5],                                                 # too few
        lambda r: [d for d in r if d['kind'] != 'gap'] + [r[0] | {'options': ['A.', 'B.']}] * 2,  # a kind missing
        lambda r: [r[0] | {'answer': 'She was a doctor.'}, *r[1:]],      # answer not an option
        lambda r: [*r[:2], r[2] | {'distractors': ['am']}, *r[3:]],      # distractor is an answer word
        lambda r: [*r[:4], r[4] | {'sentence': 'My ___ brother ___ tall.'}, r[5]],  # two blanks
        lambda r: [*r[:4], r[4] | {'answer': 'is very very tall indeed'}, r[5]],     # gap answer too long
        lambda r: [r[0], r[0], *r[2:]],                                  # duplicate
        lambda r: [*r[:5], {k: v for k, v in r[5].items() if k != 'hint'}],  # gap without hint
        lambda r: [r[0] | {'explanation_uz': 'Past Simple ham toʼgʼri, lekin bu yaxshiroq.'}, *r[1:]],  # hedged key
        lambda r: [r[0] | {'options': ['The cat is its.', 'It is the cat.'], 'answer': 'It is the cat.'}, *r[1:]],  # not a minimal pair
    ]
    for make in cases:
        with pytest.raises(ValueError):
            grammar_drills.validate_drills(make(raw_drills()), 'seed')


def test_grading_normalises_and_reports_wrong_positions():
    drills = {d['id']: d for d in grammar_drills.validate_drills(raw_drills(), 'seed')}
    assert grammar_drills.grade(drills[3], 'i am a student')['correct']
    wrong = grammar_drills.grade(drills[3], 'I is a student')
    assert not wrong['correct'] and wrong['wrong_positions'] == [1] and wrong['answer'] == 'I am a student'
    # Only the blocks outside the longest in-order run are wrong, not everything after the first slip.
    assert grammar_drills.grade(drills[3], 'a student I am')['wrong_positions'] == [0, 1]
    assert grammar_drills.grade(drills[3], 'I a am student')['wrong_positions'] == [1]
    assert grammar_drills.grade(drills[3], 'am I a student')['wrong_positions'] == [0]
    # Contractions and curly apostrophes are equivalent to the full form.
    assert grammar_drills.grade(drills[4], 'We are not at home')['correct']
    assert grammar_drills.grade(drills[4], 'We aren’t at home.')['correct']
    assert grammar_drills.grade(drills[5], ' IS ')['correct']
    assert not grammar_drills.grade(drills[5], 'are')['correct']
    assert grammar_drills.grade(drills[1], 'She is a doctor.')['correct']
    assert 'wrong_positions' not in grammar_drills.grade(drills[5], 'are')


def test_public_lesson_hides_drill_keys_and_drill_flow_resumes(monkeypatch):
    mock_generation(monkeypatch, lesson_with_drills())

    async def scenario(session, user):
        lesson = await grammar.lesson('a1-be', grammar.LessonRequest(), user, session)
        text = json.dumps(lesson)
        assert 'answer' not in text and 'alternatives' not in text
        public = lesson['teaching']['drills']
        assert {d['kind'] for d in public} == {'choose', 'order', 'gap'} and 'explanation_uz' not in public[0]
        generated = {str(i): False for i in range(1, 7)}
        # Local drills from the lesson's own content follow the generated ones.
        assert {k: v for k, v in lesson['progress']['drills_done'].items() if int(k) <= 6} == generated
        assert all(not v for v in lesson['progress']['drills_done'].values())
        id_ = lesson['attempt_id']

        wrong = await grammar.drill('a1-be', grammar.DrillRequest(attempt_id=id_, drill_id=3, answer='I is a student'), user, session)
        assert not wrong['correct'] and wrong['wrong_positions'] == [1] and not wrong['progress']['drills_done']['3']
        again = await grammar.drill('a1-be', grammar.DrillRequest(attempt_id=id_, drill_id=3, answer='I  is a student'), user, session)
        assert again == wrong  # idempotent per answer
        right = await grammar.drill('a1-be', grammar.DrillRequest(attempt_id=id_, drill_id=3, answer='I am a student'), user, session)
        assert right['correct'] and right['progress']['drills_done']['3']

        with pytest.raises(HTTPException) as exc:  # blocks that were never offered
            await grammar.drill('a1-be', grammar.DrillRequest(attempt_id=id_, drill_id=3, answer='I was a student'), user, session)
        assert exc.value.status_code == 422
        with pytest.raises(HTTPException) as exc:
            await grammar.drill('a1-be', grammar.DrillRequest(attempt_id=id_, drill_id=1, answer='Something else'), user, session)
        assert exc.value.status_code == 422
        with pytest.raises(HTTPException) as exc:
            await grammar.drill('a1-be', grammar.DrillRequest(attempt_id=id_, drill_id=3, answer='I am a student'),
                                SimpleNamespace(id=user.id + 1), session)
        assert exc.value.status_code == 404

        resumed = await grammar.lesson('a1-be', grammar.LessonRequest(), user, session)
        assert resumed['attempt_id'] == id_ and resumed['progress']['drills_done']['3']
        assert resumed['drill_feedback']['3']['correct'] and 'answer' not in json.dumps(resumed['teaching'])
        # Drills are optional: mastery gating is unchanged.
        assert not resumed['progress']['discovery']

    asyncio.run(database_scenario(scenario))


def test_open_lesson_without_drills_gets_them_once_generated(monkeypatch):
    mock_generation(monkeypatch, exercise())

    async def scenario(session, user):
        lesson = await grammar.lesson('a1-be', grammar.LessonRequest(), user, session)
        # Without generated drills the lesson still offers its own local ones (ids above 100).
        local_ids = [d['id'] for d in lesson['teaching']['drills']]
        assert local_ids and min(local_ids) > grammar_drills.LOCAL_ID_BASE
        with pytest.raises(HTTPException) as exc:
            await grammar.drill('a1-be', grammar.DrillRequest(attempt_id=lesson['attempt_id'], drill_id=1, answer='x'), user, session)
        assert exc.value.status_code == 404
        shared = await session.get(GrammarSharedLesson, 'a1-be')
        shared.payload = lesson_with_drills()
        await session.commit()
        resumed = await grammar.lesson('a1-be', grammar.LessonRequest(), user, session)
        assert resumed['attempt_id'] == lesson['attempt_id']
        assert [d['id'] for d in resumed['teaching']['drills'][:6]] == list(range(1, 7))
        stored = (await session.get(LearningAttempt, lesson['attempt_id'])).payload
        assert stored['drills_version'] == grammar_drills.DRILLS_VERSION

    asyncio.run(database_scenario(scenario))


def test_sentence_issues_keep_only_real_substrings():
    issues = grammar.sentence_issues([
        {'text': 'goed', 'fix': 'went', 'explanation_uz': 'go notoʼgʼri feʼl.'},
        {'text': 'not in sentence', 'fix': 'x', 'explanation_uz': 'y'},
        {'text': 'yesterday', 'fix': '', 'explanation_uz': 'bo‘sh fix'},
        'junk',
    ], 'I GOED home yesterday.')
    assert issues == [{'text': 'GOED', 'fix': 'went', 'explanation_uz': 'go notoʼgʼri feʼl.'}]


def test_drill_pregenerator_adds_drills_without_touching_theory():
    lesson = exercise() | {'teaching_version': 3}
    rows = {topic['id']: SimpleNamespace(topic_id=topic['id'], payload=dict(lesson), generated_at=None)
            for topic in TOPICS[:3]}
    rows[TOPICS[1]['id']].payload = grammar_drills.with_drills(lesson, grammar_drills.validate_drills(raw_drills()))
    rows[TOPICS[2]['id']].payload = {'teaching_version': 2}
    assert [t['id'] for t in grammar_pregenerate.plan_drills({k: v.payload for k, v in rows.items()})] == [TOPICS[0]['id']]
    calls, sleeps = [], []

    async def sleep(seconds):
        sleeps.append(seconds)

    async def generate(topic, payload):
        calls.append(topic['id'])
        if len(calls) == 1:
            raise RuntimeError('429')
        return grammar_drills.validate_drills(raw_drills(), topic['id'])

    saved = asyncio.run(grammar_pregenerate._pregenerate_drills(lambda: FakeSession(rows), sleep, generate))
    assert saved == 1 and calls == [TOPICS[0]['id']] * 2
    assert grammar_pregenerate.INTERVAL_SECONDS * 2 in sleeps
    updated = rows[TOPICS[0]['id']].payload
    assert grammar_drills.has_drills(updated) and updated['teaching']['formula'] == lesson['teaching']['formula']
    assert updated['questions'] == lesson['questions']


def test_generate_drills_retries_after_a_failed_blind_check(monkeypatch):
    replies = iter([json.dumps({'drills': raw_drills()}), json.dumps({'drills': raw_drills()})])
    verdicts = iter([[3], []])

    async def chat(messages, **kwargs):
        return next(replies)

    async def verify(drills, topic='', strict=False):
        return next(verdicts)

    monkeypatch.setattr(grammar_drills.ollama, 'chat', chat)
    monkeypatch.setattr(grammar_drills, 'verify_drills', verify)
    drills = asyncio.run(grammar_drills.generate_drills('To be', 'A1', exercise()['teaching']))
    assert len(drills) == 6


def test_blind_check_flags_wrong_and_ambiguous_items(monkeypatch):
    drills = grammar_drills.validate_drills(raw_drills(), 'seed')

    async def chat(messages, **kwargs):
        return json.dumps({'answers': {'1': 'She is a doctor.', '3': 'I am student a', '5': 'is'}, 'ambiguous': ['6']})

    monkeypatch.setattr(grammar_drills.ollama, 'chat', chat)
    assert asyncio.run(grammar_drills.verify_drills(drills)) == [3, 6]


def test_background_generation_does_not_save_unchecked_drills(monkeypatch):
    async def chat(messages, **kwargs):
        if 'strict English examiner' in messages[0]['content']:
            raise grammar_drills.OllamaError('busy', status=429, transient=True)
        return json.dumps({'drills': raw_drills()})

    monkeypatch.setattr(grammar_drills.ollama, 'chat', chat)
    with pytest.raises(grammar_drills.OllamaError):
        asyncio.run(grammar_drills.generate_drills('To be', 'A1', exercise()['teaching']))
    # Outside background generation an unavailable check is skipped, as for lessons.
    drills = grammar_drills.validate_drills(raw_drills())
    assert asyncio.run(grammar_drills.verify_drills(drills)) == []


def test_wrong_order_is_compared_with_the_closest_valid_alternative():
    drill = dict(kind="order", answer="Yesterday I went home", alternatives=["I went home yesterday"],
                 explanation_uz="izoh", tokens=["Yesterday", "I", "went", "home"])
    verdict = grammar_drills.grade(drill, "I home went yesterday")
    assert not verdict["correct"] and verdict["answer"] == "I went home yesterday"
    assert verdict["wrong_positions"] == [1]
    assert grammar_drills.grade(drill, "Yesterday went I home")["answer"] == "Yesterday I went home"
