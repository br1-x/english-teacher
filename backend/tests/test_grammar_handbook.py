import importlib.util
import json
import sqlite3
from pathlib import Path

from services.grammar_course import TOPICS

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'export_grammar_handbook.py'
spec = importlib.util.spec_from_file_location('export_grammar_handbook', SCRIPT)
handbook = importlib.util.module_from_spec(spec)
spec.loader.exec_module(handbook)

SECRET = 'SECRET-ANSWER-KEY'


def lesson(version=2):
    question = {'id': 1, 'kind': 'multiple_choice', 'prompt': 'Pick one', 'options': ['a', SECRET],
                'answer': SECRET, 'explanation_uz': SECRET, 'hint_uz': SECRET}
    teaching = {
        'objective_uz': 'Maqsad', 'formula': 'S + be + V3', 'usage_uz': 'Qachon ishlatiladi',
        'examples': [{'en': 'The bridge was built.', 'uz': 'Koʼprik qurildi.', 'note_uz': 'was + V3'}],
        'mistakes': [{'wrong': 'was build', 'right': 'was built', 'why_uz': 'V3 kerak'}],
        'discovery': {'context_uz': 'kontekst', 'question': question},
        'guided': [question, question],
        'production': {'prompt_uz': 'Gap tuzing', 'accepted': [SECRET], 'model_answer': SECRET},
    }
    if version == 3:
        teaching |= {
            'signal_words': ['yesterday', 'by'],
            'compare_with': {'with': 'Active voice', 'difference_uz': 'Bajaruvchi oldinda'},
            'ielts_tip_uz': 'Task 1 process uchun',
            'pitfall_quiz': {'question': question, 'note_uz': 'Faqat matn'},
            'forms': [{'label_uz': 'Darak', 'pattern': 'is done'}, {'label_uz': 'Savol', 'pattern': 'Is it done?'}],
        }
    return {'title': 'Passive', 'material': 'Qoida matni', 'examples': ['A — B'],
            'questions': [question] * 5, 'teaching': teaching, 'teaching_version': version}


def export(tmp_path, payloads):
    db = tmp_path / 'lessons.db'
    connection = sqlite3.connect(db)
    connection.execute('create table grammar_shared_lessons(topic_id text primary key, payload text)')
    connection.executemany('insert into grammar_shared_lessons values (?, ?)',
                           [(key, json.dumps(value)) for key, value in payloads.items()])
    connection.commit(); connection.close()
    return handbook.build(str(db))


def test_export_strips_answer_keys_from_v2_and_v3(tmp_path):
    first, second = TOPICS[0]['id'], TOPICS[1]['id']
    data = export(tmp_path, {first: lesson(2), second: lesson(3)})
    raw = json.dumps(data, ensure_ascii=False)
    assert SECRET not in raw
    for key in ('"answer"', '"options"', '"questions"', '"guided"', '"discovery"', '"explanation_uz"'):
        assert key not in raw
    v2, v3 = data['topics'][0], data['topics'][1]
    assert v2['available'] and v2['formula'] == 'S + be + V3' and v2['examples'][0]['note'] == 'was + V3'
    assert v2['mistakes'] == [{'wrong': 'was build', 'right': 'was built', 'why': 'V3 kerak'}]
    assert v3['signals'] == ['yesterday', 'by']
    assert v3['compare'] == {'with': 'Active voice', 'text': 'Bajaruvchi oldinda'}
    assert v3['ielts'] == 'Task 1 process uchun'
    assert {'title': 'Pitfall quiz', 'text': 'Faqat matn'} in v3['notes']
    assert {'title': 'Shakllar', 'text': 'Darak — is done\nSavol — Is it done?'} in v3['notes']


def test_every_topic_is_listed_and_missing_lessons_are_stubs(tmp_path):
    data = export(tmp_path, {TOPICS[0]['id']: lesson()})
    assert [t['id'] for t in data['topics']] == [t['id'] for t in sorted(TOPICS, key=lambda t: t['order'])]
    stub = data['topics'][1]
    assert stub['available'] is False and stub['rule'] == handbook.STUB
