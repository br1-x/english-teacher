"""«Xatolar ustida ishlash»: a grammar review session built from the learner's own mistakes.

Grammar mistakes (wrong lesson-test answers and wrong drill answers) get a spaced-repetition
schedule: due 1 day after the mistake, then 3, 7, 14 and 30 days after each right answer; a wrong
answer starts again at 1 day. A right answer after the 30-day wait graduates the item and closes
it in the mistake notebook. Only the first answer to an item in a session moves its schedule, so
retries and the in-session retry round never advance it twice. Answer keys stay on the server.
"""
from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from crud import check_answer
from models import GrammarReviewItem, Mistake
from services import grammar_drills
from services.engagement import _local_day
from services.mistakes import record_mistakes

INTERVALS = (1, 3, 7, 14, 30)
SESSION_SIZE = 10
ATTEMPT_KIND = 'grammar_review'
XP_BASE, XP_PER_CORRECT, XP_MAX = 5, 2, 25
REVIEW_KINDS = ('choose', 'order', 'gap')


def next_review(step: int, correct: bool, today: dt.date) -> tuple[int, dt.date | None]:
    """(step, due_on) after one review answer; due_on None means the item graduated."""
    if not correct:
        return 0, today + dt.timedelta(days=INTERVALS[0])
    if step + 1 >= len(INTERVALS):
        return step, None
    return step + 1, today + dt.timedelta(days=INTERVALS[step + 1])


def first_due(mistake_day: dt.date) -> dt.date:
    return mistake_day + dt.timedelta(days=INTERVALS[0])


# --------------------------------------------------------------------------- mistakes → steps

async def record_drill_mistake(session: AsyncSession, user_id: int, topic_id: str, drill: dict) -> None:
    """Keeps a wrongly answered lesson drill for review. The caller commits."""
    if drill.get('kind') not in REVIEW_KINDS:
        return
    if drill['kind'] == 'choose':
        question = dict(kind='multiple_choice', prompt=drill.get('prompt_uz') or 'Qaysi gap toʼgʼri?',
                        options=list(drill['options']), answer=drill['answer'])
    elif drill['kind'] == 'gap':
        prompt = drill['sentence'] + (f" {drill['hint']}" if drill.get('hint') else '')
        question = dict(kind='fill_blank', prompt=prompt, answer=[drill['answer'], *drill.get('alternatives', [])])
    else:
        question = dict(kind='fill_blank', prompt=f"Gapni tuzing: {drill['translation_uz']}",
                        answer=[drill['answer'], *drill.get('alternatives', [])])
    question.update(explanation_uz=drill.get('explanation_uz', ''), topic_id=topic_id,
                    drill={key: value for key, value in drill.items() if key != 'id'})
    await record_mistakes(session, user_id, 'grammar', [question])


def review_step(question: dict) -> dict | None:
    """The question as a drill (with its key) for the drill UI, or None when it cannot be shown."""
    drill = question.get('drill')
    if isinstance(drill, dict) and drill.get('kind') in REVIEW_KINDS:
        return dict(drill)
    options = question.get('options')
    if (question.get('kind') == 'multiple_choice' and isinstance(options, list) and len(options) >= 2
            and all(isinstance(o, str) for o in options) and isinstance(question.get('answer'), str)
            and question.get('prompt')):
        return dict(kind='choose', prompt_uz=str(question['prompt']), options=options, answer=question['answer'],
                    explanation_uz=question.get('explanation_uz') or '', converted=True)
    return None


def grade_step(step: dict, given: str) -> dict:
    if step.get('converted'):
        correct = check_answer('multiple_choice', given, step['answer'])
        return dict(correct=correct, given=given, answer=step['answer'], explanation_uz=step.get('explanation_uz', ''))
    return grammar_drills.grade(step, given)


def public_step(step: dict, item_id: int) -> dict:
    return {**grammar_drills.public_drills([step])[0], 'id': item_id}


# --------------------------------------------------------------------------- schedule

def _grammar_mistakes():
    return select(Mistake).where(Mistake.source == 'grammar', Mistake.resolved_at.is_(None))


async def sync_items(session: AsyncSession, user_id: int) -> None:
    """Schedules new grammar mistakes and restarts items that were answered wrong again elsewhere."""
    mistakes = (await session.scalars(_grammar_mistakes().where(Mistake.user_id == user_id))).all()
    items = {row.mistake_id: row for row in (await session.scalars(
        select(GrammarReviewItem).where(GrammarReviewItem.user_id == user_id))).all()}
    for mistake in mistakes:
        if review_step(mistake.question) is None:
            continue
        day = _local_day(mistake.updated_at or mistake.created_at)
        item = items.get(mistake.id)
        if item is None:
            session.add(GrammarReviewItem(user_id=user_id, mistake_id=mistake.id, step=0, due_on=first_due(day),
                                          wrong_seen=mistake.times_wrong))
        elif mistake.times_wrong > item.wrong_seen or item.due_on is None:
            # A new wrong answer in a lesson (or a reopened notebook item) starts the schedule again.
            item.step, item.due_on, item.wrong_seen = 0, first_due(day), mistake.times_wrong
    await session.flush()


def _due(user_id: int, today: dt.date):
    return (select(GrammarReviewItem, Mistake).join(Mistake, Mistake.id == GrammarReviewItem.mistake_id)
            .where(GrammarReviewItem.user_id == user_id, Mistake.user_id == user_id, Mistake.source == 'grammar',
                   Mistake.resolved_at.is_(None), GrammarReviewItem.due_on.is_not(None),
                   GrammarReviewItem.due_on <= today))


async def overview(session: AsyncSession, user_id: int, today: dt.date) -> dict[str, Any]:
    await sync_items(session, user_id)
    due = await session.scalar(select(func.count()).select_from(_due(user_id, today).subquery())) or 0
    scheduled = (await session.execute(
        select(GrammarReviewItem.due_on).join(Mistake, Mistake.id == GrammarReviewItem.mistake_id)
        .where(GrammarReviewItem.user_id == user_id, Mistake.resolved_at.is_(None), Mistake.source == 'grammar',
               GrammarReviewItem.due_on.is_not(None)))).scalars().all()
    upcoming = sorted(day for day in scheduled if day > today)
    return {'due': int(due), 'scheduled': len(scheduled), 'next_due_on': upcoming[0].isoformat() if upcoming else None,
            'intervals': list(INTERVALS), 'session_size': SESSION_SIZE}


async def due_items(session: AsyncSession, user_id: int, today: dt.date) -> list[tuple[GrammarReviewItem, Mistake]]:
    await sync_items(session, user_id)
    rows = (await session.execute(_due(user_id, today).order_by(
        GrammarReviewItem.due_on, GrammarReviewItem.step, GrammarReviewItem.id))).all()
    return [(item, mistake) for item, mistake in rows if review_step(mistake.question)][:SESSION_SIZE]


async def apply_answer(session: AsyncSession, user_id: int, review_item_id: int, correct: bool, today: dt.date) -> None:
    """Moves one item's schedule; the caller guarantees this runs once per item per session."""
    item = await session.scalar(select(GrammarReviewItem).where(
        GrammarReviewItem.id == review_item_id, GrammarReviewItem.user_id == user_id))
    if item is None:
        return
    item.step, item.due_on = next_review(item.step, correct, today)
    item.reviewed_on = today
    if item.due_on is None:
        mistake = await session.scalar(select(Mistake).where(Mistake.id == item.mistake_id, Mistake.user_id == user_id))
        if mistake is not None:
            mistake.resolved_at = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


def session_xp(correct: int, total: int) -> int:
    return min(XP_MAX, XP_BASE + XP_PER_CORRECT * correct) if total else 0
