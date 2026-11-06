"""Active grammar lessons need a discoverable pattern and independent transfer."""
import asyncio
from copy import deepcopy
import json

from fastapi import HTTPException
import pytest

from services import ai_exercises


def question(prompt, answer='am', options=None):
    return dict(prompt=prompt, options=options or ['am', 'is', 'are'], answer=answer,
                explanation_uz='Ega bilan mos shaklni tanlaymiz.')


def active_teaching():
    return dict(
        objective_uz='O‘zingizni va do‘stingizni tanishtira olasiz.',
        formula='I am / He or she is / You are',
        usage_uz='Kim ekanimizni aytish uchun shu shakllarni ishlatamiz.',
        examples=[dict(en=en, uz='Tarjima', note_uz='Egaga mos shakl.') for en in
                  ['I am a student.', 'She is a teacher.', 'You are a doctor.']],
        mistakes=[dict(wrong='I is a student.', right='I am a student.', why_uz='I bilan am ishlatiladi.')],
        discovery=dict(
            context_uz='Yangi sinfda ikki kishi o‘zini tanishtiryapti.',
            examples=[dict(en='I am a student.', uz='Men o‘quvchiman.'),
                      dict(en='She is a student.', uz='U o‘quvchi.')],
            question=question('Ega o‘zgarganda qaysi so‘z o‘zgardi?', 'am → is', ['am → is', 'student → teacher'])),
        guided=[dict(**question('I ___ a new neighbour.'), hint_uz='I bilan qaysi shakl kelishini eslang.'),
                dict(**question('Repair: She are a nurse.', 'She is a nurse.',
                                ['She is a nurse.', 'She am a nurse.']), hint_uz='She bitta odamni bildiradi.')],
        production=dict(prompt_uz='O‘zingiz haqingizda bitta inglizcha gap yozing.',
                        context_uz='Yangi tanishingizga o‘zingizni tanishtiring.', starter='I am '),
    )


def payload():
    return dict(title='Introducing people', skill='grammar',
                material='Kim ekanimizni aytishda egaga mos am, is yoki are shaklini tanlaymiz.',
                examples=['I am a student. — Men o‘quvchiman.'] * 3,
                teaching=active_teaching(),
                questions=[question(f'New situation {index}: I ___ at the library.') for index in range(5)])


@pytest.mark.parametrize('stage', ['discovery', 'guided', 'production'])
def test_passive_lesson_cannot_silently_replace_active_learning(monkeypatch, stage):
    response = payload()
    del response['teaching'][stage]
    calls = []

    async def chat(messages, **kwargs):
        calls.append(messages)
        return json.dumps(response)

    monkeypatch.setattr(ai_exercises.ollama, 'chat', chat)
    with pytest.raises(HTTPException) as error:
        asyncio.run(ai_exercises.generate_exercise('grammar', 'A1', 5, 'To be'))
    assert error.value.status_code == 502
    assert len(calls) == 2
    assert 'Previous response was invalid' in calls[1][1]['content']


def test_active_generation_versions_lesson_and_keeps_keys_server_side(monkeypatch):
    async def chat(messages, **kwargs):
        return json.dumps(payload())

    monkeypatch.setattr(ai_exercises.ollama, 'chat', chat)
    lesson = asyncio.run(ai_exercises.generate_exercise('grammar', 'A1', 5, 'To be'))
    assert lesson['teaching_version'] == 2
    guided = lesson['teaching']['guided']
    assert [q['id'] for q in guided] == [1, 2]
    assert guided[0]['hint_uz']
    assert guided[0]['answer'] == 'am'  # Persisted privately for server grading.
    public = ai_exercises.public_questions(guided)
    assert all('answer' not in q and 'explanation_uz' not in q for q in public)
    assert public[0]['hint_uz']
    assert 'answer' in guided[0]  # Serialization must not mutate private records.


def test_practice_cannot_reveal_a_repeated_mastery_question(monkeypatch):
    original = payload()
    repeated = deepcopy(original)
    repeated['questions'][0]['prompt'] = repeated['teaching']['guided'][0]['prompt']
    responses = iter([repeated, original])
    calls = []

    async def chat(messages, **kwargs):
        calls.append(messages)
        return json.dumps(next(responses))

    monkeypatch.setattr(ai_exercises.ollama, 'chat', chat)
    result = asyncio.run(ai_exercises.generate_exercise('grammar', 'A1', 5, 'To be'))
    assert len(calls) == 2
    assert result['questions'][0]['prompt'] != result['teaching']['guided'][0]['prompt']


@pytest.mark.parametrize('mutation', ['bad_answer', 'missing_hint', 'duplicate_examples', 'missing_transfer_context'])
def test_incomplete_or_ambiguous_practice_is_rejected(mutation):
    value = active_teaching()
    if mutation == 'bad_answer':
        value['guided'][0]['answer'] = 'not an option'
    elif mutation == 'missing_hint':
        del value['guided'][1]['hint_uz']
    elif mutation == 'duplicate_examples':
        value['discovery']['examples'][1] = deepcopy(value['discovery']['examples'][0])
    else:
        value['production']['context_uz'] = '   '
    with pytest.raises(ValueError):
        ai_exercises.validate_teaching(value)


def test_optional_sentence_starter_does_not_require_copying_an_answer():
    value = active_teaching()
    value['production']['starter'] = ''
    assert ai_exercises.validate_teaching(value)['production']['starter'] == ''
