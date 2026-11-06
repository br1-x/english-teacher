"""Self-estimated CEFR must not cap a measured diagnostic result."""
import asyncio
from collections import Counter
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from services import ai_exercises, placement
from test_learning_course import exercise


@pytest.mark.parametrize('selected', ai_exercises.LEVELS)
@pytest.mark.parametrize('listening_count', [5, 10])
def test_schedule_covers_base_and_challenge_levels(selected, listening_count):
    grammar = placement.question_level_schedule(selected, 'grammar', 20)
    assert len(grammar) == 20 and grammar.count(selected) >= 12
    if selected != 'C1':
        assert any(ai_exercises.LEVELS.index(value) > ai_exercises.LEVELS.index(selected) for value in grammar)
    assert len(placement.question_level_schedule(selected, 'reading', 5)) == 5
    assert len(placement.question_level_schedule(selected, 'listening', listening_count)) == listening_count


def test_a2_grammar_distribution():
    assert Counter(placement.question_level_schedule('A2', 'grammar', 20)) == {'A1': 2, 'A2': 12, 'B1': 3, 'B2': 2, 'C1': 1}


def attempt_for(selected):
    sections = []
    number = 0
    for skill, count in [('grammar', 20), ('reading', 5), ('listening', 5)]:
        section = exercise(skill, count, selected)
        for question, level in zip(section['questions'], placement.question_level_schedule(selected, skill, count)):
            number += 1
            question.update(id=number, level=level)
        sections.append(section)
    return SimpleNamespace(level=selected, payload={'calibration_version': placement.CALIBRATION_VERSION, 'exercises': sections})


@pytest.mark.parametrize('supported', ['A2', 'B1', 'B2', 'C1'])
def test_a2_selection_can_measure_multiple_levels(supported):
    attempt = attempt_for('A2')
    ceiling = ai_exercises.LEVELS.index(supported)
    answers = {str(q['id']): q['answer'] if ai_exercises.LEVELS.index(q['level']) <= ceiling else 'wrong'
               for section in attempt.payload['exercises'] for q in section['questions']}
    result = placement.grade(attempt, answers)
    assert result['level'] == supported
    assert sum(row['total'] for row in result['level_evidence'].values()) == 30


def test_hard_answers_alone_do_not_establish_high_level():
    attempt = attempt_for('A2')
    answers = {str(q['id']): q['answer'] if q['level'] in ('B2', 'C1') else 'wrong'
               for section in attempt.payload['exercises'] for q in section['questions']}
    assert placement.grade(attempt, answers)['level'] == 'A1'


def test_old_single_level_attempt_requires_new_test():
    attempt = attempt_for('A2')
    del attempt.payload['calibration_version']
    with pytest.raises(HTTPException) as error:
        placement.grade(attempt, {})
    assert error.value.status_code == 409


def test_ai_must_follow_actual_level_schedule(monkeypatch):
    schedule = ['A2', 'A2', 'B1', 'B2', 'C1']
    payload = exercise('reading')
    for question, level in zip(payload['questions'], schedule):
        question['level'] = level
    assert [q['level'] for q in ai_exercises.validate_questions(payload, 5, schedule)] == schedule
    payload['questions'][-1]['level'] = 'A2'
    with pytest.raises(ValueError):
        ai_exercises.validate_questions(payload, 5, schedule)


def test_voice_routes_keep_tts_and_remove_microphone_upload():
    from routers.voice import router
    paths = {route.path for route in router.routes}
    assert '/api/voice/stt' not in paths
    assert {'/api/voice/tts', '/api/voice/voices', '/api/voice/tts/cache'} <= paths


def test_removed_chat_mode_is_rejected():
    from schemas import ChatRequest
    from pydantic import ValidationError
    with pytest.raises(ValidationError):
        ChatRequest(message='hello', mode='speaking')


def test_historical_plan_no_longer_points_to_speaking():
    from schemas import PlanDayOut
    day = SimpleNamespace(day_number=1, title='Speaking', focus_skills=['speaking', 'writing'],
        objectives=['Say a sentence'], ai_note='Speak', phase='skills', span_days=1,
        is_completed=False, completed_at=None, notes=None, tasks={})
    public = PlanDayOut.from_model(day)
    assert public.focus_skills == ['writing']
    assert 'Speaking' not in public.title
