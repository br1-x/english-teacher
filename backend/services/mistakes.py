"""Mistake notebook: wrong answers are kept server-side and re-graded with crud.check_answer."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import Mistake

RESOLVE_AFTER = 2
SECRET_KEYS = {'answer', 'explanation_uz', 'explanation', 'evidence', 'drill'}
SOURCES = {'grammar', 'vocabulary', 'reading', 'listening', 'writing', 'speaking'}
# Listening questions only make sense with their audio, so they never enter the notebook.
# Older Listening rows stay in the table but are hidden from every notebook query.
EXCLUDED_SOURCES = ("listening",)


def visible():
    """Filter for notebook rows the learner can see and practise."""
    return Mistake.source.not_in(EXCLUDED_SOURCES)


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


def fingerprint(question: dict[str, Any]) -> str:
    key = {name: question.get(name) for name in ('kind', 'prompt', 'options', 'items', 'targets', 'answer')}
    return hashlib.sha256(json.dumps(key, sort_keys=True, ensure_ascii=False, default=str).encode()).hexdigest()


def public_question(question: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in question.items() if key not in SECRET_KEYS}


async def record_mistakes(session: AsyncSession, user_id: int, skill: str, questions: list[dict[str, Any]]) -> None:
    """Add (or reopen) wrongly answered questions. The caller commits."""
    source = skill if skill in SOURCES else 'quiz'
    if source in EXCLUDED_SOURCES:
        return
    for question in questions:
        if question.get('answer') in (None, '', [], {}) or not question.get('prompt') or not question.get('kind'):
            continue
        key = fingerprint(question)
        row = await session.scalar(select(Mistake).where(Mistake.user_id == user_id, Mistake.fingerprint == key))
        if row is None:
            session.add(Mistake(user_id=user_id, source=source, fingerprint=key, question=dict(question),
                                times_wrong=1, correct_streak=0, updated_at=_now()))
        else:
            row.times_wrong += 1
            row.correct_streak = 0
            row.resolved_at = None
            # Keep the newest copy: it may carry context added later (e.g. the grammar topic).
            row.question = dict(question)
            row.updated_at = _now()


def serialize(row: Mistake) -> dict[str, Any]:
    return {'id': row.id, 'source': row.source, 'question': public_question(row.question),
            'times_wrong': row.times_wrong, 'correct_streak': row.correct_streak, 'needed': RESOLVE_AFTER,
            'resolved': row.resolved_at is not None, 'created_at': row.created_at.isoformat() if row.created_at else None}


async def notebook(session: AsyncSession, user_id: int, limit: int = 100) -> dict[str, Any]:
    rows = (await session.scalars(select(Mistake).where(Mistake.user_id == user_id, Mistake.resolved_at.is_(None), visible())
                                  .order_by(Mistake.correct_streak.desc(), Mistake.updated_at.desc()).limit(limit))).all()
    counts = dict((await session.execute(select(Mistake.source, func.count(Mistake.id)).where(
        Mistake.user_id == user_id, Mistake.resolved_at.is_(None), visible()).group_by(Mistake.source))).all())
    resolved = await session.scalar(select(func.count(Mistake.id)).where(
        Mistake.user_id == user_id, Mistake.resolved_at.is_not(None), visible())) or 0
    return {'items': [serialize(row) for row in rows], 'open': sum(counts.values()), 'resolved': int(resolved),
            'by_source': {key: int(value) for key, value in counts.items()}}


async def answer_mistake(session: AsyncSession, user_id: int, mistake_id: int, given: Any, attempt: str) -> dict[str, Any] | None:
    """Grade one re-practice answer. Repeating the same `attempt` returns the stored result unchanged."""
    from crud import check_answer

    row = await session.scalar(select(Mistake).where(Mistake.id == mistake_id, Mistake.user_id == user_id, visible()))
    if row is None:
        return None
    if row.last_attempt != attempt:
        correct = check_answer(str(row.question.get('kind', '')), given, row.question.get('answer'))
        row.last_attempt, row.last_correct, row.updated_at = attempt, correct, _now()
        row.correct_streak = row.correct_streak + 1 if correct else 0
        if correct and row.correct_streak >= RESOLVE_AFTER:
            row.resolved_at = _now()
        if not correct:
            row.times_wrong += 1
        await session.commit()
    return {**serialize(row), 'correct': bool(row.last_correct), 'answer': row.question.get('answer'),
            'explanation_uz': row.question.get('explanation_uz')}
