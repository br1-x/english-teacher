"""Teaching v3: rich self-study lessons, a quality gate, guidance and version-based refresh."""
import asyncio
import json
from copy import deepcopy
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from routers import grammar
from services import ai_exercises, grammar_pregenerate, test_pool
from services.grammar_course import BY_ID, TOPICS
from services.grammar_guidance import GUIDANCE, guidance_for
from test_grammar_pedagogy import active_teaching, payload, question


def rich():
    return ai_exercises.validate_teaching(active_teaching())


def test_rich_lesson_passes_and_keeps_all_theory():
    result = ai_exercises.validate_rich_teaching(active_teaching(), rich(), 'A1', 'To be: am, is, are')
    assert len(result['examples']) == 6 and len(result['mistakes']) == 3
    assert [row['label_uz'] for row in result['forms']] == ['Darak gap', 'Inkor', 'So‘roq']
    assert result['compare']['topic'] == 'Have / has' and result['usage_cases_uz']
    assert 'ielts_tip_uz' not in result  # Optional below B1.


@pytest.mark.parametrize('mutation', ['few_examples', 'few_mistakes', 'english_explanation', 'no_forms',
                                      'no_compare', 'english_why', 'off_topic'])
def test_quality_gate_rejects_thin_or_wrong_lessons(mutation):
    value = active_teaching()
    title = 'To be: am, is, are'
    if mutation == 'few_examples':
        value['examples'] = value['examples'][:4]
    elif mutation == 'few_mistakes':
        value['mistakes'] = value['mistakes'][:2]
    elif mutation == 'english_explanation':
        value['explanation_uz'] = ('The verb to be shows who or what somebody is. Use am with I, is with he, '
                                   'she and it, and are with you, we and they in every sentence.')
    elif mutation == 'no_forms':
        value['forms'] = []
    elif mutation == 'no_compare':
        del value['compare']
    elif mutation == 'english_why':
        for row in value['mistakes']:
            row['why_uz'] = 'Use the correct form of the verb with this subject here.'
    else:
        title = 'Passive Voice: asosiy zamonlar'
    with pytest.raises(ValueError):
        ai_exercises.validate_rich_teaching(value, ai_exercises.validate_teaching(value), 'A1', title)


def test_ielts_tip_required_from_b1():
    value = active_teaching()
    with pytest.raises(ValueError):
        ai_exercises.validate_rich_teaching(value, ai_exercises.validate_teaching(value), 'B1', 'To be')
    value['ielts_tip_uz'] = 'Writing Task 1 da natijani aytishda bu shaklni ishlating.'
    result = ai_exercises.validate_rich_teaching(value, ai_exercises.validate_teaching(value), 'B1', 'To be')
    assert result['ielts_tip_uz'].startswith('Writing')


def test_uzbek_and_topic_heuristics():
    assert ai_exercises.looks_uzbek('Sifat otni tasvirlaydi va qanday degan savolga javob beradi.')
    assert not ai_exercises.looks_uzbek('An adjective describes a noun and answers the question which one.')
    assert ai_exercises.on_topic('Too va enough', 'We use too before adjectives and enough after them.')
    assert ai_exercises.on_topic('Takrorlanish ravishlari', 'Takrorlanishni bildiruvchi ravishlar: always.')
    assert not ai_exercises.on_topic('Passive Voice: asosiy zamonlar', 'I am a student. She is happy.')


def test_generator_retries_until_quality_gate_passes(monkeypatch):
    thin = payload()
    thin['teaching']['examples'] = thin['teaching']['examples'][:3]
    responses = iter([thin, payload()])
    calls = []

    async def chat(messages, **kwargs):
        if 'strict English examiner' in messages[0]['content']:
            return '{}'
        calls.append(messages)
        return json.dumps(next(responses))

    monkeypatch.setattr(ai_exercises.ollama, 'chat', chat)
    lesson = asyncio.run(ai_exercises.generate_exercise('grammar', 'A1', 5, 'To be'))
    assert len(calls) == 2 and lesson['teaching_version'] == 3
    assert '5 ta izohli misol' in calls[1][1]['content']


def test_guidance_reaches_the_prompt_and_quick_tests_skip_the_lesson_schema(monkeypatch):
    systems = []

    async def chat(messages, **kwargs):
        if 'strict English examiner' in messages[0]['content']:
            return '{}'
        systems.append(messages[0]['content'])
        return json.dumps(payload())

    monkeypatch.setattr(ai_exercises.ollama, 'chat', chat)
    note = guidance_for('a1-parts-of-speech')
    asyncio.run(ai_exercises.generate_exercise('grammar', 'A1', 5, 'To be', guidance=note))
    assert "kim? nima?" in note and note in systems[0]
    assert 'explanation_uz' in systems[0]
    quick = asyncio.run(ai_exercises.generate_exercise('grammar', 'A1', 5, 'Mixed', lesson=False))
    assert 'teaching' not in quick and 'teaching' not in systems[1]


def test_every_guidance_topic_exists_and_key_topics_are_covered():
    assert set(GUIDANCE) <= set(BY_ID)
    for topic_id in ('a1-parts-of-speech', 'a1-word-order', 'a1-adjectives', 'a1-adverbs-basic',
                     'a1-pronouns', 'a1-object-pronouns', 'a1-possessive-adjectives', 'a2-possessive-pronouns',
                     'a2-reflexive-pronouns', 'b1-indefinite-pronouns', 'a2-passive-intro', 'b1-passive',
                     'b1-passive-modals', 'b2-advanced-passive', 'b2-process-passive', 'a1-articles',
                     'b1-perfect-vs-past'):
        assert guidance_for(topic_id), topic_id
    assert 'Task 1' in guidance_for('b2-process-passive')


def test_regeneration_plan_fills_missing_then_upgrades_old_in_syllabus_order():
    ids = [topic['id'] for topic in TOPICS]
    existing = {ids[0]: 3, ids[1]: 2, ids[5]: 2, ids[-1]: 3}
    planned = [topic['id'] for topic in grammar_pregenerate.plan(existing)]
    missing = [topic_id for topic_id in ids if topic_id not in existing]
    assert planned == missing + [ids[1], ids[5]]
    assert ids[0] not in planned and ids[-1] not in planned


class FakeSession:
    def __init__(self, rows):
        self.rows = rows

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False

    async def execute(self, statement):
        return SimpleNamespace(all=lambda: [(key, value.payload) for key, value in self.rows.items()])

    async def get(self, model, key):
        return self.rows.get(key)

    def add(self, row):
        self.rows[row.topic_id] = row

    async def commit(self):
        pass


def test_pregenerator_upgrades_old_lessons_and_serves_them_until_replaced(monkeypatch):
    first, second = TOPICS[0], TOPICS[1]
    rows = {topic['id']: SimpleNamespace(topic_id=topic['id'], payload={'teaching_version': 3}, generated_at=None)
            for topic in TOPICS}
    rows[first['id']].payload = {'teaching_version': 2, 'title': 'old'}
    rows[second['id']].payload = {'teaching_version': 2, 'title': 'old second'}
    sleeps, generated = [], []

    async def sleep(seconds):
        sleeps.append(seconds)

    async def generate(topic):
        generated.append(topic['id'])
        if topic['id'] == second['id'] and generated.count(second['id']) == 1:
            # The old lesson must stay in place while a replacement fails.
            assert rows[second['id']].payload['title'] == 'old second'
            raise HTTPException(503, 'AI so‘rov limiti vaqtincha tugadi.')
        return {'teaching_version': 3, 'title': 'new ' + topic['id']}

    saved = asyncio.run(grammar_pregenerate.pregenerate_missing(lambda: FakeSession(rows), sleep=sleep,
                                                                generate=generate))
    assert saved == 2
    assert generated == [first['id'], second['id'], second['id']]
    assert rows[first['id']].payload['title'] == 'new ' + first['id']
    assert rows[second['id']].payload['teaching_version'] == 3
    assert grammar_pregenerate.INTERVAL_SECONDS * 2 in sleeps  # Backoff after the 429.


def test_pregenerator_does_not_overwrite_a_lesson_saved_meanwhile():
    rows = {TOPICS[0]['id']: SimpleNamespace(topic_id=TOPICS[0]['id'], payload={'teaching_version': 3, 'title': 'live'})}
    assert not asyncio.run(grammar_pregenerate._save(lambda: FakeSession(rows), TOPICS[0]['id'],
                                                     {'teaching_version': 3, 'title': 'background'}))
    assert rows[TOPICS[0]['id']].payload['title'] == 'live'


def test_v2_and_v3_lessons_are_both_servable_and_public_payload_hides_keys():
    lesson = payload()
    lesson['teaching'] = ai_exercises.validate_rich_teaching(
        active_teaching(), ai_exercises.validate_teaching(active_teaching()), 'A1', 'To be')
    lesson['teaching']['discovery']['question']['id'] = 1
    lesson['questions'] = [dict(question(f'Q{index}'), id=index, kind='multiple_choice') for index in range(1, 6)]
    for version in (2, 3):
        assert grammar.current_lesson({**lesson, 'teaching_version': version})
    assert not grammar.current_lesson({**lesson, 'teaching_version': 1})
    attempt = SimpleNamespace(id='a' * 32, topic_id='a1-be', level='A1', payload={**lesson, 'teaching_version': 3})
    public = grammar.public_lesson(attempt)
    teaching = public['teaching']
    assert teaching['explanation_uz'] and teaching['forms'] and teaching['compare']
    for item in [teaching['discovery']['question'], *teaching['guided'], *public['questions']]:
        assert 'answer' not in item and 'explanation_uz' not in item
    assert attempt.payload['teaching']['guided'][0]['answer'] == 'am'  # Private copy untouched.


def test_quick_test_pool_requests_questions_without_a_lesson():
    seen = {}

    async def generate(skill, level, count, topic=None, **kwargs):
        seen.update(kwargs)
        return {'questions': [question(f'Q{i}') for i in range(count)]}

    class Session:
        async def scalars(self, statement):
            return SimpleNamespace(all=lambda: [])

    user = SimpleNamespace(id=1, level='Z9')  # Not a pool level: generated live, not stored.
    result = asyncio.run(test_pool.grammar_test(Session(), user, 5, generate))
    assert seen.get('lesson') is False and len(result['questions']) == 5


def keyed_answers(lesson_payload, override=None):
    answers = {f'guided-{index}': q['answer'] for index, q in enumerate(lesson_payload['teaching']['guided'], 1)}
    answers.update({f'mastery-{index}': q['answer'] for index, q in enumerate(lesson_payload['questions'], 1)})
    answers.update(override or {})
    return answers


def test_blind_key_check_sends_a_wrong_key_back_for_repair(monkeypatch):
    verifier_replies = iter([
        {'answers': keyed_answers(payload(), {'mastery-3': 'is'}), 'ambiguous': []},
        {'answers': keyed_answers(payload()), 'ambiguous': []},
    ])
    calls = []

    async def chat(messages, **kwargs):
        if 'strict English examiner' in messages[0]['content']:
            items = json.loads(messages[1]['content'])
            assert all('answer' not in item for item in items.values())  # Blind: no key is sent.
            return json.dumps(next(verifier_replies))
        calls.append(messages)
        return json.dumps(payload())

    monkeypatch.setattr(ai_exercises.ollama, 'chat', chat)
    lesson = asyncio.run(ai_exercises.generate_exercise('grammar', 'A1', 5, 'To be'))
    assert len(calls) == 2 and lesson['teaching_version'] == 3
    assert 'mastery-3' in calls[1][1]['content']


def test_ambiguous_items_are_flagged_and_provider_errors_do_not_block(monkeypatch):
    item = {'prompt': 'I ___ my phone, so I cannot call you.', 'options': ['lost', 'have lost'], 'answer': 'have lost'}

    async def ambiguous(messages, **kwargs):
        return json.dumps({'answers': {'mastery-1': 'have lost'}, 'ambiguous': ['mastery-1']})

    monkeypatch.setattr(ai_exercises.ollama, 'chat', ambiguous)
    assert asyncio.run(ai_exercises.verify_answer_keys({'mastery-1': item})) == ['mastery-1']

    async def down(messages, **kwargs):
        raise ai_exercises.OllamaError('429 Too Many Requests')

    monkeypatch.setattr(ai_exercises.ollama, 'chat', down)
    assert asyncio.run(ai_exercises.verify_answer_keys({'mastery-1': item})) == []
