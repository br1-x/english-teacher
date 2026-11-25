"""Lessons get word-bank, gap and choose drills from their own content, without AI."""
import json

from services import grammar_drills as gd

TEACHING = {
    'examples': [
        {'en': 'The classroom is cleaned every evening.', 'uz': 'Sinf har kech tozalanadi.', 'note_uz': 'is + V3'},
        {'en': 'The tickets were booked online.', 'uz': 'Chiptalar onlayn band qilindi.', 'note_uz': ''},
        {'en': 'Hi.', 'uz': 'Salom.'},
    ],
    'discovery': {'examples': [{'en': 'My laptop has been fixed.', 'uz': 'Noutbukim tuzatilgan.'}]},
    'mistakes': [
        {'wrong': 'The letter written by Ali.', 'right': 'The letter was written by Ali.', 'why_uz': 'was kerak'},
        {'wrong': 'The house was build in 2005.', 'right': 'The house was built in 2005.', 'why_uz': 'V3 kerak'},
    ],
}


def test_local_drills_are_deterministic_and_cover_all_kinds():
    first, second = gd.local_drills(TEACHING), gd.local_drills(TEACHING)
    assert first == second
    assert {'choose', 'order', 'gap'} <= {d['kind'] for d in first} <= set(gd.KINDS)
    assert [d['id'] for d in first] == list(range(gd.LOCAL_ID_BASE + 1, gd.LOCAL_ID_BASE + 1 + len(first)))
    gap = next(d for d in first if d['kind'] == 'gap')
    assert gap['sentence'] == 'The house was ___ in 2005.' and gap['answer'] == 'built' and gap['hint'] == '(build)'
    order = next(d for d in first if d['kind'] == 'order')
    # Distractors come from the lesson's typical wrong forms and are not answer words.
    assert 'build' in order['tokens'] and len(order['tokens']) > len(gd.tokenize(order['answer']))
    assert all(len(gd.tokenize(d['answer'])) >= 3 for d in first if d['kind'] == 'order')


def test_public_drills_hide_answers_and_grading_works():
    drills = gd.all_drills({'teaching': TEACHING})
    public = json.dumps(gd.public_drills(drills))
    assert '"answer"' not in public and 'explanation_uz' not in public and 'alternatives' not in public
    order = next(d for d in drills if d['kind'] == 'order')
    assert gd.grade(order, order['answer'])['correct']
    wrong = ' '.join(reversed(gd.tokenize(order['answer'])))
    verdict = gd.grade(order, wrong)
    assert not verdict['correct'] and verdict['wrong_positions']
    gap = next(d for d in drills if d['kind'] == 'gap')
    assert gd.grade(gap, 'built')['correct'] and not gd.grade(gap, 'build')['correct']
    choose = next(d for d in drills if d['kind'] == 'choose')
    assert gd.grade(choose, choose['answer'])['correct']


def test_generated_drills_merge_with_local_without_duplicates():
    generated = [dict(id=1, kind='order', translation_uz='x', tokens=['The', 'classroom', 'is', 'cleaned', 'every', 'evening', 'are'],
                      answer='The classroom is cleaned every evening', alternatives=[], explanation_uz='x')]
    payload = {'teaching': {**TEACHING, 'drills': generated}, 'drills_version': gd.DRILLS_VERSION}
    merged = gd.all_drills(payload)
    assert merged[0]['id'] == 1
    assert sum(gd.normalize(d.get('answer', '')) == 'the classroom is cleaned every evening' for d in merged) == 1
    assert len(merged) <= gd.TOTAL_LIMIT
