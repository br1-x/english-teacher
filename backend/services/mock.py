"""Full mock exam: Listening -> Reading -> Writing Task 2, timed and graded on the server.

Content comes from what is already cached (Cambridge listening tests, reading passages in the
shared placement pool, a fixed Task 2 prompt bank); answer keys stay in `MockAttempt.payload`.
"""
from __future__ import annotations

import datetime as dt
import math
import random
import uuid
from typing import Any

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from crud import check_answer, save_test_result, save_writing_submission
from models import ListeningTest, MockAttempt, TestPoolItem, User
from services import writing
from services.ai_exercises import LEVELS, generate_exercise, public_questions
from services.ollama_client import OllamaError, ollama

STAGES = ('listening', 'reading', 'writing')
DURATIONS = {'listening': 30 * 60, 'reading': 60 * 60, 'writing': 40 * 60}
# Late answers (slow network, auto-submit at 0:00) are still accepted for this long.
GRACE_SECONDS = 90
MIN_LISTENING_QUESTIONS = 20
READING_PASSAGES = 3

# Raw score out of 40 -> band (the same tables as the Listening/Reading guides).
LISTENING_BANDS = [(39, 9.0), (37, 8.5), (35, 8.0), (32, 7.5), (30, 7.0), (26, 6.5), (23, 6.0), (18, 5.5),
                   (16, 5.0), (13, 4.5), (10, 4.0), (8, 3.5), (6, 3.0), (4, 2.5), (2, 2.0), (1, 1.0), (0, 0.0)]
READING_BANDS = [(39, 9.0), (37, 8.5), (35, 8.0), (33, 7.5), (30, 7.0), (27, 6.5), (23, 6.0), (19, 5.5),
                 (15, 5.0), (13, 4.5), (10, 4.0), (8, 3.5), (6, 3.0), (4, 2.5), (2, 2.0), (1, 1.0), (0, 0.0)]

KIND_LABELS = {
    'fill_blank': 'Boʼsh joyni toʼldirish', 'short_answer': 'Qisqa javob', 'multiple_choice': 'Test (A/B/C/D)',
    'true_false': 'True / False / Not Given', 'true_false_ng': 'True / False / Not Given', 'matching': 'Moslashtirish',
}
NEXT_STEPS = {
    'listening': [('Listening: savolni tahlil qilish', '/learn/listening/analysis'),
                  ('Sinonim va paraphrase', '/learn/listening/paraphrase'), ('Listening mashqi', '/listening')],
    'reading': [('Reading: savol turlari', '/learn/reading/question-types'),
                ('Skimming va scanning', '/learn/reading/skimming'), ('Reading mashqi', '/reading')],
    'writing': [('Task 2 — Essay qoʼllanmasi', '/learn/writing'), ('Writing mashqi', '/writing'),
                ('Grammatika', '/grammar')],
}

TASK2_PROMPTS = [
    "Some people believe that university education should be free for all students. Others think students should pay for their own studies. Discuss both views and give your own opinion.",
    "In many countries, people are living longer than ever before. What are the advantages and disadvantages of this trend?",
    "Some people think that the best way to reduce crime is to give longer prison sentences. Others believe there are better ways. Discuss both views and give your opinion.",
    "Many young people today spend a lot of time on social media. Do the advantages of this outweigh the disadvantages?",
    "Governments should spend more money on public transport than on building new roads. To what extent do you agree or disagree?",
    "In some countries, more and more people are choosing to work from home. Why is this happening? Is it a positive or negative development?",
    "Some people believe that children should start learning a foreign language at primary school. Others say it is better to start at secondary school. Discuss both views and give your opinion.",
    "Plastic waste is a serious problem in many parts of the world. What are the causes of this problem, and what measures could be taken to solve it?",
    "Some people think that sport and physical activity should be a compulsory part of every school day. To what extent do you agree or disagree?",
    "Tourism brings many benefits to a country, but it can also cause problems. Do the benefits of tourism outweigh its drawbacks?",
    "Some people say that the internet has made people more isolated. Others think it helps people stay connected. Discuss both views and give your opinion.",
    "Many cities are becoming overcrowded. What problems does this cause, and what can be done to reduce them?",
    "It is more important for schools to teach practical skills, such as cooking and managing money, than academic subjects. To what extent do you agree or disagree?",
    "Some people believe that unpaid community service should be a compulsory part of high school programmes. To what extent do you agree or disagree?",
    "Advertising encourages people to buy things they do not need. Do you agree or disagree?",
    "Some people think that the government should be responsible for people's health. Others believe individuals should take care of their own health. Discuss both views and give your opinion.",
    "More and more people are buying products online instead of in shops. What are the reasons for this, and is it a positive or negative development?",
    "Some people believe that space exploration is a waste of money. Others think it is important for the future of humanity. Discuss both views and give your opinion.",
    "Older people are often better at making decisions than younger people. To what extent do you agree or disagree?",
    "In many countries, the gap between rich and poor is increasing. What problems does this cause, and what solutions can you suggest?",
    "Some people prefer to live in a big city, while others prefer the countryside. Discuss the advantages of both and give your own opinion.",
    "Technology has made it easier for students to cheat in exams. What problems does this cause, and how can they be solved?",
    "Public libraries are no longer necessary because people can find information online. To what extent do you agree or disagree?",
    "Some people think that zoos should be closed. Others believe they play an important role. Discuss both views and give your opinion.",
]


def now_utc() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


def raw_to_40(correct: int, total: int) -> int:
    return round(correct / total * 40) if total else 0


def band_for(raw40: int, table: list[tuple[int, float]]) -> float:
    return next(band for minimum, band in table if raw40 >= minimum)


def overall_band(bands: list[float]) -> float:
    """IELTS rounding of the mean: .25 rounds up to .5 and .75 up to the next whole band."""
    mean = sum(bands) / len(bands)
    whole = math.floor(mean)
    fraction = mean - whole
    return whole + (0.0 if fraction < 0.25 else 0.5 if fraction < 0.75 else 1.0)


def _strip(questions: list[dict]) -> list[dict]:
    return public_questions(questions)


def _strip_parts(parts: list[dict]) -> list[dict]:
    return [{**part, 'questions': _strip(part.get('questions') or [])} for part in parts]


def _used(previous: list[MockAttempt], key: str) -> set:
    return {attempt.payload.get(key) for attempt in previous if attempt.payload.get(key) is not None}


async def _pick_listening(session: AsyncSession, previous: list[MockAttempt]) -> ListeningTest:
    rows = [row for row in (await session.scalars(select(ListeningTest).where(ListeningTest.audio_path.is_not(None)))).all()
            if len(row.questions or []) >= MIN_LISTENING_QUESTIONS]
    if not rows:
        raise HTTPException(503, 'Mock test uchun Listening testi hali tayyor emas. Avval Listening boʼlimidan bitta testni oching.')
    used = _used(previous, 'listening_test_id')
    fresh = [row for row in rows if row.id not in used]
    return random.choice(fresh or rows)


def _reading_levels(level: str) -> list[str]:
    index = LEVELS.index(level) if level in LEVELS else 2
    return [LEVELS[max(0, index - 1)], LEVELS[index], LEVELS[min(len(LEVELS) - 1, index + 1)]]


async def _pick_reading(session: AsyncSession, level: str, previous: list[MockAttempt]) -> list[dict]:
    used_titles = {title for attempt in previous for title in attempt.payload.get('reading_titles', [])}
    pool: dict[str, list[dict]] = {}
    for item in (await session.scalars(select(TestPoolItem).where(TestPoolItem.kind == 'placement'))).all():
        for exercise in item.payload.get('exercises', []):
            if exercise.get('skill') == 'reading' and exercise.get('material') and exercise.get('questions'):
                pool.setdefault(item.level, []).append(exercise)
    passages: list[dict] = []
    seen: set[str] = set()
    for target in _reading_levels(level) + list(LEVELS):
        if len(passages) == READING_PASSAGES:
            break
        candidates = [e for e in pool.get(target, []) if e.get('title') not in seen]
        candidates.sort(key=lambda e: e.get('title') in used_titles)
        if candidates:
            chosen = candidates[0]
            seen.add(chosen.get('title'))
            passages.append(chosen)
    while len(passages) < READING_PASSAGES:
        target = _reading_levels(level)[len(passages)]
        try:
            passages.append(await generate_exercise('reading', target, 10, 'An academic IELTS-style reading passage'))
        except Exception as exc:
            raise HTTPException(503, 'Reading matnlari hozir tayyorlanmadi. Birozdan soʼng qayta urinib koʼring.') from exc
    numbered, next_id = [], 1
    for passage in passages:
        questions = []
        for question in passage['questions']:
            questions.append({**question, 'id': next_id})
            next_id += 1
        numbered.append({'title': passage.get('title') or 'Reading passage', 'material': passage['material'], 'questions': questions})
    return numbered


async def history(session: AsyncSession, user: User) -> list[MockAttempt]:
    return list((await session.scalars(select(MockAttempt).where(MockAttempt.user_id == user.id)
                                       .order_by(MockAttempt.created_at.desc(), MockAttempt.id))).all())


async def owned(session: AsyncSession, user: User, attempt_id: str) -> MockAttempt:
    attempt = await session.scalar(select(MockAttempt).where(MockAttempt.id == attempt_id, MockAttempt.user_id == user.id))
    if attempt is None:
        raise HTTPException(404, 'Mock test topilmadi.')
    return attempt


async def start(session: AsyncSession, user: User) -> MockAttempt:
    previous = await history(session, user)
    active = next((attempt for attempt in previous if attempt.stage != 'done'), None)
    if active is not None:
        return active
    listening = await _pick_listening(session, previous)
    reading = await _pick_reading(session, user.level, previous)
    used_prompts = _used(previous, 'writing_prompt')
    prompts = [prompt for prompt in TASK2_PROMPTS if prompt not in used_prompts] or TASK2_PROMPTS
    attempt = MockAttempt(
        id=uuid.uuid4().hex, user_id=user.id, stage='listening', drafts={}, sections={},
        stage_deadline=now_utc() + dt.timedelta(seconds=DURATIONS['listening']),
        payload={'listening_test_id': listening.id, 'reading': reading,
                 'reading_titles': [passage['title'] for passage in reading],
                 'writing_prompt': random.choice(prompts), 'level': user.level})
    session.add(attempt)
    await session.commit()
    return attempt


def _grade_questions(questions: list[dict], answers: dict[str, Any]) -> dict[str, Any]:
    details = [{'id': q['id'], 'kind': q.get('kind'), 'correct': check_answer(q['kind'], answers.get(str(q['id'])), q.get('answer'))}
               for q in questions]
    correct = sum(d['correct'] for d in details)
    by_kind: dict[str, list[int]] = {}
    for detail in details:
        by_kind.setdefault(detail['kind'] or 'other', []).append(int(detail['correct']))
    return {'correct': correct, 'total': len(details), 'by_kind': {k: [sum(v), len(v)] for k, v in by_kind.items()}}


async def _grade_objective(session: AsyncSession, user: User, attempt: MockAttempt, stage: str, answers: dict[str, Any]) -> None:
    if stage == 'listening':
        row = await session.get(ListeningTest, attempt.payload['listening_test_id'])
        questions = list(row.questions or []) if row else []
        title = row.title if row else 'Listening'
    else:
        questions = [q for passage in attempt.payload['reading'] for q in passage['questions']]
        title = ' · '.join(attempt.payload.get('reading_titles', []))[:200] or 'Reading'
    graded = _grade_questions(questions, answers)
    raw = raw_to_40(graded['correct'], graded['total'])
    table = LISTENING_BANDS if stage == 'listening' else READING_BANDS
    attempt.sections = {**attempt.sections, stage: {**graded, 'raw40': raw, 'band': band_for(raw, table)}}
    if questions:
        await save_test_result(session, user, user_answers=answers, duration_seconds=DURATIONS[stage],
                               counts_for_band=True, band=band_for(raw, table),
                               payload={'type': 'quiz', 'title': f'Mock test — {title}', 'skill': stage,
                                        'difficulty': attempt.payload.get('level') or user.level, 'questions': questions})


def _advance(attempt: MockAttempt, stage: str) -> None:
    following = STAGES[STAGES.index(stage) + 1] if stage != 'writing' else 'grading'
    attempt.stage = following
    if following in DURATIONS:
        attempt.stage_deadline = now_utc() + dt.timedelta(seconds=DURATIONS[following])


async def submit_stage(session: AsyncSession, user: User, attempt: MockAttempt, stage: str, answers: dict[str, Any]) -> None:
    """Grade the current stage once; a retried or late submit for a finished stage is ignored."""
    if attempt.stage != stage:
        return
    attempt.drafts = {**attempt.drafts, stage: answers}
    if stage == 'writing':
        _advance(attempt, stage)
    else:
        await _grade_objective(session, user, attempt, stage, answers)
        _advance(attempt, stage)
    await session.commit()


async def save_draft(session: AsyncSession, attempt: MockAttempt, stage: str, answers: dict[str, Any]) -> bool:
    if attempt.stage != stage or now_utc() > attempt.stage_deadline + dt.timedelta(seconds=GRACE_SECONDS):
        return False
    attempt.drafts = {**attempt.drafts, stage: answers}
    await session.commit()
    return True


async def expire(session: AsyncSession, user: User, attempt: MockAttempt) -> None:
    """Auto-submit stages whose time (plus grace) ran out, e.g. after the app was closed."""
    while attempt.stage in STAGES and now_utc() > attempt.stage_deadline + dt.timedelta(seconds=GRACE_SECONDS):
        await submit_stage(session, user, attempt, attempt.stage, dict(attempt.drafts.get(attempt.stage) or {}))


def _essay(attempt: MockAttempt) -> str:
    return str((attempt.drafts.get('writing') or {}).get('essay') or '').strip()


async def grade_writing(session: AsyncSession, user: User, attempt: MockAttempt) -> None:
    """Grade Task 2 with the existing examiner prompt and build the final report."""
    if attempt.stage != 'grading':
        return
    essay = _essay(attempt)
    words = len(essay.split())
    section: dict[str, Any] = {'words': words, 'prompt': attempt.payload['writing_prompt']}
    if words < 20:
        section.update(band=0.0 if words == 0 else 1.0, criteria=None, submission_id=None,
                       note='Esse yozilmagan yoki juda qisqa.')
    else:
        system, prompt = writing.build_feedback_prompt(prompt=attempt.payload['writing_prompt'], body=essay,
                                                       task_type='task2', target_band=user.target_band)
        try:
            raw = await ollama.chat([{'role': 'system', 'content': system}, {'role': 'user', 'content': prompt}], temperature=0.3)
        except OllamaError as exc:
            raise HTTPException(503, 'Writing hozir baholanmadi. Esse saqlangan — birozdan soʼng qayta urinib koʼring.') from exc
        prose, feedback = writing.extract_feedback(raw or '')
        if feedback is None:
            raise HTTPException(502, 'Writing bahosi oʼqilmadi. Esse saqlangan — qayta urinib koʼring.')
        criteria = feedback.get('criteria') or {}
        bands = {column: (criteria.get(key) or {}).get('band') for key, column in writing.CRITERIA_COLUMNS.items()}
        submission = await save_writing_submission(session, user_id=user.id, body=essay, task_type='task2',
                                                   prompt=attempt.payload['writing_prompt'], band_estimate=feedback['overall_band'],
                                                   feedback_uz=prose or None, **bands)
        section.update(band=float(feedback['overall_band']), submission_id=submission.id,
                       criteria={key: (criteria.get(key) or {}).get('band') for key in writing.CRITERIA_COLUMNS})
    attempt.sections = {**attempt.sections, 'writing': section}
    attempt.result = report(attempt, user)
    attempt.stage = 'done'
    attempt.completed_at = now_utc()
    await session.commit()


def report(attempt: MockAttempt, user: User) -> dict[str, Any]:
    sections = attempt.sections
    bands = {stage: float(sections[stage]['band']) for stage in STAGES if stage in sections}
    overall = overall_band(list(bands.values())) if bands else 0.0
    target = float(user.target_band or 0)
    weak_skills = [stage for stage, band in bands.items() if band < overall or (target and band < target - 0.5)]
    if not weak_skills and bands:
        weak_skills = [min(bands, key=bands.get)]
    weak_types: list[dict[str, Any]] = []
    for stage in ('listening', 'reading'):
        for kind, (right, total) in (sections.get(stage, {}).get('by_kind') or {}).items():
            if total >= 3 and right / total < 0.6:
                weak_types.append({'skill': stage, 'kind': kind, 'label': KIND_LABELS.get(kind, kind),
                                   'correct': right, 'total': total})
    return {
        'overall_band': overall, 'bands': bands, 'target_band': target or None,
        'listening': {key: sections.get('listening', {}).get(key) for key in ('correct', 'total', 'raw40', 'band')},
        'reading': {key: sections.get('reading', {}).get(key) for key in ('correct', 'total', 'raw40', 'band')},
        'writing': {key: sections.get('writing', {}).get(key) for key in ('band', 'words', 'criteria', 'submission_id', 'note')},
        'weak_skills': weak_skills, 'weak_question_types': weak_types,
        'next_steps': [{'label': label, 'path': path} for stage in weak_skills for label, path in NEXT_STEPS[stage]],
    }


async def public_state(session: AsyncSession, attempt: MockAttempt) -> dict[str, Any]:
    """What the learner may see now: only the current stage's content, never answer keys."""
    current = now_utc()
    state: dict[str, Any] = {
        'id': attempt.id, 'stage': attempt.stage, 'created_at': attempt.created_at.isoformat() if attempt.created_at else None,
        'server_now': current.replace(microsecond=0).isoformat() + 'Z', 'stages': list(STAGES), 'durations': DURATIONS,
        'deadline': attempt.stage_deadline.replace(microsecond=0).isoformat() + 'Z' if attempt.stage in STAGES else None,
        'seconds_left': max(0, int((attempt.stage_deadline - current).total_seconds())) if attempt.stage in STAGES else 0,
        'draft': attempt.drafts.get(attempt.stage) or {}, 'content': None, 'result': attempt.result,
    }
    if attempt.stage == 'listening':
        row = await session.get(ListeningTest, attempt.payload['listening_test_id'])
        if row is not None:
            state['content'] = {
                'title': row.title, 'audio_url': f'/api/content/listening/audio/{row.audio_path}' if row.audio_path else '',
                'parts': _strip_parts(row.parts or []), 'questions': _strip(row.questions or []),
            }
    elif attempt.stage == 'reading':
        state['content'] = {'passages': [{'title': p['title'], 'material': p['material'], 'questions': _strip(p['questions'])}
                                         for p in attempt.payload['reading']]}
    elif attempt.stage in ('writing', 'grading'):
        state['content'] = {'prompt': attempt.payload['writing_prompt'], 'min_words': writing.min_words_for('task2')}
    return state


def summary_row(attempt: MockAttempt) -> dict[str, Any]:
    result = attempt.result or {}
    return {'id': attempt.id, 'stage': attempt.stage,
            'created_at': attempt.created_at.isoformat() if attempt.created_at else None,
            'completed_at': attempt.completed_at.isoformat() if attempt.completed_at else None,
            'overall_band': result.get('overall_band'), 'bands': result.get('bands') or {}}
