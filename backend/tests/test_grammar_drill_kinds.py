"""Extra Selfi drill kinds: listen, spot the mistake, say it (Whisper) and translate."""
import asyncio
import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from routers import grammar
from services import economy, grammar_drills as gd
from test_daily_vocabulary import database_scenario
from test_grammar_drills import mock_generation, raw_drills
from test_learning_course import exercise


def extras():
    return [
        dict(kind='listen', answer='They are at the park', distractors=['is'], explanation_uz='They bilan are.'),
        dict(kind='spot', sentence='My parents is very kind.', wrong='is', correction='are',
             explanation_uz='Koʼplik egasi bilan are ishlatiladi.'),
        dict(kind='say', sentence='My sister is a nurse.', translation_uz='Opam hamshira.',
             explanation_uz='is ni aniq ayting.'),
        dict(kind='translate', source_uz='Men charchaganman.', answer="I am tired",
             distractors=['is', 'are'], alternatives=["I'm tired", 'Tired I am now'], explanation_uz='I bilan am.'),
    ]


def drills_by_kind(raw=None):
    drills = gd.validate_drills(raw or raw_drills() + extras(), 'seed')
    return drills, {d['kind']: d for d in drills}


def test_extra_kinds_validate_as_optional_additions():
    drills, kind = drills_by_kind()
    assert [d['id'] for d in drills] == list(range(1, 11)) and set(kind) == set(gd.KINDS)
    assert sorted(kind['listen']['tokens']) == sorted(['They', 'are', 'at', 'the', 'park', 'is'])
    assert kind['listen']['audio_text'] == 'They are at the park.'
    assert kind['spot']['tokens'][kind['spot']['wrong_index']] == 'is'
    assert kind['spot']['answer'] == 'My parents are very kind.'
    # Only alternatives that can be built from the offered blocks are accepted.
    assert kind['translate']['alternatives'] == []
    # Older payloads with only the three core kinds stay valid.
    assert {d['kind'] for d in gd.validate_drills(raw_drills())} == set(gd.CORE_KINDS)

    broken = extras()
    broken[1] = broken[1] | {'sentence': 'He is sad and is tired.'}           # wrong word appears twice
    broken[2] = broken[2] | {'sentence': 'Hi'}                                 # too short to read aloud
    broken.append(extras()[0] | {'answer': 'We are at the cinema'})           # second listen drill
    drills = gd.validate_drills(raw_drills() + broken, 'seed')
    assert [d['kind'] for d in drills].count('listen') == 1
    assert not {'spot', 'say'} & {d['kind'] for d in drills}
    # A broken core drill still fails the whole set.
    with pytest.raises(ValueError):
        gd.validate_drills([raw_drills()[0] | {'answer': 'nope'}, *raw_drills()[1:], *extras()])
    # Extras alone never make up for missing core drills.
    with pytest.raises(ValueError):
        gd.validate_drills(raw_drills()[:4] + extras())


def test_lesson_stays_short_when_the_model_returns_too_many():
    core = raw_drills() + [dict(kind='gap', sentence='I ___ ready.', hint='(be)', answer='am', explanation_uz='I bilan am.'),
                           dict(kind='gap', sentence='It ___ cold.', hint='(be)', answer='is', explanation_uz='It bilan is.')]
    drills = gd.validate_drills(core + extras(), 'seed')
    assert len(drills) == gd.MAX_DRILLS and [d['kind'] for d in drills][-2:] == ['listen', 'spot']


def test_grading_of_extra_kinds():
    _, kind = drills_by_kind()
    listen, spot, say, translate = kind['listen'], kind['spot'], kind['say'], kind['translate']
    assert gd.grade(listen, 'they are at the park')['correct']
    wrong = gd.grade(listen, 'They is at the park')
    assert not wrong['correct'] and wrong['wrong_positions'] == [1] and wrong['answer'] == 'They are at the park'
    # The spoken sentence is revealed only with the verdict.
    assert wrong['heard'] == 'They are at the park.' and 'heard' not in gd.grade(spot, '0')

    assert gd.grade(translate, 'I am tired')['correct']
    assert not gd.grade(translate, 'I are tired')['correct']

    right = gd.grade(spot, str(spot['wrong_index']))
    assert right['correct'] and right['correction'] == 'are' and right['answer'] == 'My parents are very kind.'
    missed = gd.grade(spot, '0')
    assert not missed['correct'] and missed['wrong_index'] == spot['wrong_index']

    # Whisper noise: case, punctuation and one missed word out of five still pass (80%).
    assert gd.grade(say, 'my sister is a nurse')['correct']
    assert gd.grade(say, 'My sister a nurse.')['correct']
    heard = gd.grade(say, 'My brother a doctor')
    assert not heard['correct'] and heard['accuracy'] < gd.SAY_PASS_ACCURACY
    assert [w['ok'] for w in heard['words']] == [True, False, False, True, False]


def test_answer_shapes_of_extra_kinds():
    _, kind = drills_by_kind()
    gd.validate_answer_shape(kind['spot'], '2')
    for bad in ('99', 'x', '-1', '²'):
        with pytest.raises(ValueError):
            gd.validate_answer_shape(kind['spot'], bad)
    gd.validate_answer_shape(kind['listen'], 'They are at the park')
    with pytest.raises(ValueError):
        gd.validate_answer_shape(kind['listen'], 'They were at the park')
    with pytest.raises(ValueError):
        gd.validate_answer_shape(kind['translate'], 'I am am tired')
    with pytest.raises(ValueError):
        gd.validate_answer_shape(kind['say'], ' ')


def test_public_drills_do_not_leak_keys_of_extra_kinds():
    drills, _ = drills_by_kind()
    public = gd.public_drills(drills)
    text = json.dumps(public)
    for key in ('"answer"', 'alternatives', 'explanation_uz', 'wrong_index', 'correction'):
        assert key not in text
    by_kind = {d['kind']: d for d in public}
    assert set(by_kind['spot']) == {'id', 'kind', 'sentence', 'tokens'}
    assert set(by_kind['translate']) == {'id', 'kind', 'source_uz', 'tokens'}
    assert set(by_kind['say']) == {'id', 'kind', 'sentence', 'translation_uz'}
    # The listen sentence is the answer: the server speaks it and reveals it only with the verdict.
    assert set(by_kind['listen']) == {'id', 'kind', 'tokens'}


def test_old_payloads_get_local_extras_and_stay_capped():
    teaching = {
        'examples': [{'en': 'She is a teacher.', 'uz': 'U oʼqituvchi.'}, {'en': 'We are friends now.', 'uz': 'Biz doʼstmiz.'},
                     {'en': 'They are very busy today.', 'uz': 'Ular bugun band.'},
                     {'en': 'I am at home.', 'uz': 'Men uydaman.'}, {'en': 'It is very cold.', 'uz': 'Sovuq.'}],
        'mistakes': [{'wrong': 'She are a teacher.', 'right': 'She is a teacher.', 'why_uz': 'She bilan is.'}],
    }
    local = gd.local_drills(teaching)
    assert local == gd.local_drills(teaching)
    kinds = [d['kind'] for d in local]
    assert {'listen', 'spot', 'say'} <= set(kinds) and kinds.index('listen') > kinds.index('order')
    spot = next(d for d in local if d['kind'] == 'spot')
    assert spot['tokens'][spot['wrong_index']] == 'are' and spot['answer'] == 'She is a teacher.'
    say = next(d for d in local if d['kind'] == 'say')
    assert gd.grade(say, say['sentence'].lower())['correct']

    old = gd.with_drills({'teaching': teaching}, gd.validate_drills(raw_drills()))
    merged = gd.all_drills(old)
    assert len(merged) <= gd.TOTAL_LIMIT and [d['id'] for d in merged[:6]] == list(range(1, 7))
    assert {'listen', 'spot', 'say'} <= {d['kind'] for d in merged}
    # A generated drill of an extra kind replaces the local one.
    new = gd.with_drills({'teaching': teaching}, gd.validate_drills(raw_drills() + extras()))
    assert [d['kind'] for d in gd.all_drills(new)].count('spot') == 1
    # Extra kinds never become mastery questions.
    assert all(gd._as_question(d, 1) is None for d in merged if d['kind'] in gd.EXTRA_KINDS)


def test_blind_check_of_extra_kinds_drops_only_the_disputed_extra(monkeypatch):
    drills, kind = drills_by_kind()

    async def chat(messages, **kwargs):
        return json.dumps({'answers': {str(kind['spot']['id']): 'is', str(kind['say']['id']): 'My sister is nurse.',
                                       str(kind['listen']['id']): 'They are at the park'}})

    monkeypatch.setattr(gd.ollama, 'chat', chat)
    assert asyncio.run(gd.verify_drills(drills)) == [kind['say']['id']]
    kept, core = gd.drop_disputed(drills, [kind['say']['id']])
    assert core == [] and 'say' not in {d['kind'] for d in kept} and [d['id'] for d in kept] == list(range(1, 10))
    _, core = gd.drop_disputed(drills_by_kind()[0], [3, 8])
    assert core == [3]

    replies = iter([json.dumps({'drills': raw_drills() + extras()})])

    async def generate_chat(messages, **kwargs):
        return next(replies)

    async def verify(drills, topic='', strict=False):
        return [d['id'] for d in drills if d['kind'] == 'spot']

    monkeypatch.setattr(gd.ollama, 'chat', generate_chat)
    monkeypatch.setattr(gd, 'verify_drills', verify)
    generated = asyncio.run(gd.generate_drills('To be', 'A1', exercise()['teaching']))
    assert len(generated) == 9 and 'spot' not in {d['kind'] for d in generated}


def test_say_drill_is_graded_from_the_shared_transcription(monkeypatch):
    mock_generation(monkeypatch, gd.with_drills(exercise(), gd.validate_drills(raw_drills() + extras(), 'a1-be')))
    heard = {'text': ''}

    async def read_audio(request):
        return b'x' * 2048

    async def transcribe(audio, content_type):
        return {'text': heard['text'], 'duration': 3.0}

    monkeypatch.setattr(grammar, 'read_audio', read_audio)
    monkeypatch.setattr(grammar, 'transcribe_upload', transcribe)
    request = SimpleNamespace(headers={'content-type': 'audio/webm'})

    async def scenario(session, user):
        lesson = await grammar.lesson('a1-be', grammar.LessonRequest(), user, session)
        assert 'answer' not in json.dumps(lesson['teaching'])
        id_ = lesson['attempt_id']
        say = next(d for d in lesson['teaching']['drills'] if d['kind'] == 'say')
        spot = next(d for d in lesson['teaching']['drills'] if d['kind'] == 'spot')

        # A typed transcript cannot answer a read-aloud drill.
        with pytest.raises(HTTPException) as exc:
            await grammar.drill('a1-be', grammar.DrillRequest(attempt_id=id_, drill_id=say['id'], answer='My sister is a nurse'), user, session)
        assert exc.value.status_code == 422
        # Recordings only go to read-aloud drills.
        with pytest.raises(HTTPException) as exc:
            await grammar.say_drill('a1-be', request, spot['id'], id_, user, session)
        assert exc.value.status_code == 404

        with pytest.raises(HTTPException) as exc:  # silence costs nothing
            await grammar.say_drill('a1-be', request, say['id'], id_, user, session)
        assert exc.value.status_code == 422
        before = (await economy.hearts_state(session, user.id))['hearts']
        heard['text'] = 'My brother a doctor.'
        wrong = await grammar.say_drill('a1-be', request, say['id'], id_, user, session)
        assert not wrong['correct'] and wrong['given'] == 'My brother a doctor.' and 'words' in wrong
        assert wrong['hearts']['hearts'] == before - 1
        heard['text'] = 'my sister is a nurse'
        right = await grammar.say_drill('a1-be', request, say['id'], id_, user, session)
        assert right['correct'] and right['progress']['drills_done'][str(say['id'])]

        tapped = await grammar.drill('a1-be', grammar.DrillRequest(attempt_id=id_, drill_id=spot['id'], answer='2'), user, session)
        assert tapped['correct'] and tapped['correction'] == 'are'

    asyncio.run(database_scenario(scenario))


def test_listen_audio_is_spoken_by_the_server_for_the_owner_only(monkeypatch):
    mock_generation(monkeypatch, gd.with_drills(exercise(), gd.validate_drills(raw_drills() + extras(), 'a1-be')))
    spoken = []

    async def synthesize(text, **kwargs):
        spoken.append((text, kwargs.get('rate')))
        return b'ID3mp3', 'audio/mpeg', False

    monkeypatch.setattr(grammar.tts, 'synthesize', synthesize)

    async def scenario(session, user):
        lesson = await grammar.lesson('a1-be', grammar.LessonRequest(), user, session)
        id_ = lesson['attempt_id']
        listen = next(d for d in lesson['teaching']['drills'] if d['kind'] == 'listen')
        spot = next(d for d in lesson['teaching']['drills'] if d['kind'] == 'spot')
        assert 'They are at the park' not in json.dumps(lesson['teaching'])

        normal = await grammar.listen_drill_audio('a1-be', listen['id'], id_, False, user, session)
        slow = await grammar.listen_drill_audio('a1-be', listen['id'], id_, True, user, session)
        assert normal.body == b'ID3mp3' and normal.media_type == 'audio/mpeg'
        assert spoken == [('They are at the park.', '+0%'), ('They are at the park.', '-35%')] and slow.body
        # Only listen drills have audio, and only the attempt's owner gets it.
        with pytest.raises(HTTPException) as exc:
            await grammar.listen_drill_audio('a1-be', spot['id'], id_, False, user, session)
        assert exc.value.status_code == 404
        stranger = SimpleNamespace(id=user.id + 999)
        with pytest.raises(HTTPException) as exc:
            await grammar.listen_drill_audio('a1-be', listen['id'], id_, False, stranger, session)
        assert exc.value.status_code == 404

    asyncio.run(database_scenario(scenario))
