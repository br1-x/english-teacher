"""Grammar mistake review sessions, topic mastery crowns and the weekly lesson summary."""
from __future__ import annotations

import uuid
from copy import deepcopy
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import LearningAttempt, User
from services import economy, grammar_drills, grammar_mastery, grammar_review, grammar_weekly, xp
from services.daily_vocabulary import user_lock
from services.grammar_course import BY_ID
from services.study_clock import study_day

router = APIRouter(prefix='/api/grammar', tags=['grammar'])


class ReviewAnswer(BaseModel):
    item_id: int = Field(ge=1, le=grammar_review.SESSION_SIZE)
    answer: str = Field(min_length=1, max_length=400)


def _progress(payload: dict) -> dict[str, Any]:
    answers = payload.get('answers', {})
    return {'drills_done': {str(item['id']): bool(answers.get(str(item['id']), {}).get('passed'))
                            for item in payload['items']}}


def _public(attempt: LearningAttempt) -> dict[str, Any]:
    payload = attempt.payload
    return {
        'attempt_id': attempt.id,
        'items': [{**grammar_review.public_step(item['step'], item['id']), 'topic_id': item['topic_id'],
                   'topic_title': BY_ID.get(item['topic_id'], {}).get('title')} for item in payload['items']],
        'progress': _progress(payload),
        'drill_feedback': {key: value['latest'] for key, value in payload.get('answers', {}).items() if 'latest' in value},
        'finished': attempt.result is not None,
    }


async def _owned(session: AsyncSession, user: User, attempt_id: str) -> LearningAttempt:
    attempt = await session.scalar(select(LearningAttempt).where(
        LearningAttempt.id == attempt_id, LearningAttempt.user_id == user.id,
        LearningAttempt.kind == grammar_review.ATTEMPT_KIND))
    if attempt is None:
        raise HTTPException(404, 'Takrorlash sessiyasi topilmadi.')
    return attempt


@router.get('/review', summary='Xatolar ustida ishlash: bugun takrorlanadigan xatolar')
async def review_overview(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    async with user_lock(user.id):
        result = await grammar_review.overview(session, user.id, study_day())
        await session.commit()
        return result


@router.post('/review/start', summary='Xatolar ustida ishlash sessiyasini boshlash yoki davom ettirish')
async def review_start(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    today = study_day()
    async with user_lock(user.id):
        open_attempt = await session.scalar(select(LearningAttempt).where(
            LearningAttempt.user_id == user.id, LearningAttempt.kind == grammar_review.ATTEMPT_KIND,
            LearningAttempt.result.is_(None)).order_by(LearningAttempt.created_at.desc()).limit(1))
        if open_attempt is not None and open_attempt.payload.get('day') == today.isoformat():
            return _public(open_attempt)
        rows = await grammar_review.due_items(session, user.id, today)
        if not rows:
            await session.commit()
            return {'attempt_id': None, 'items': [], 'progress': {'drills_done': {}}, 'drill_feedback': {},
                    'finished': False, **await grammar_review.overview(session, user.id, today)}
        items = []
        for number, (item, mistake) in enumerate(rows, 1):
            topic_id = mistake.question.get('topic_id')
            items.append(dict(id=number, review_item_id=item.id, mistake_id=mistake.id,
                              topic_id=topic_id if topic_id in BY_ID else '',
                              step=grammar_review.review_step(mistake.question)))
        attempt = LearningAttempt(id=uuid.uuid4().hex, user_id=user.id, kind=grammar_review.ATTEMPT_KIND,
                                  level=user.level or 'A1', payload=dict(day=today.isoformat(), items=items, answers={}))
        session.add(attempt)
        await session.commit()
        return _public(attempt)


@router.post('/review/{attempt_id}/answer', summary='Takrorlash savoliga javob')
async def review_answer(attempt_id: str, req: ReviewAnswer, user: User = Depends(get_current_user),
                        session: AsyncSession = Depends(get_session)):
    """Graded on the server and cached per answer; only an item's first answer moves its schedule."""
    async with user_lock(user.id):
        attempt = await _owned(session, user, attempt_id)
        if attempt.result is not None:
            raise HTTPException(409, 'Sessiya allaqachon yakunlangan.')
        payload = deepcopy(attempt.payload)
        item = next((row for row in payload['items'] if row['id'] == req.item_id), None)
        if item is None:
            raise HTTPException(404, 'Savol topilmadi.')
        step, given = item['step'], ' '.join(req.answer.split())
        try:
            grammar_drills.validate_answer_shape(step, given)
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        record = payload.setdefault('answers', {}).setdefault(str(item['id']), {'passed': False, 'responses': {}})
        key = given if step['kind'] == 'choose' else grammar_drills.normalize(given)
        feedback = record['responses'].get(key)
        if feedback is None:
            try:
                await economy.require_heart(session, user.id)
            except economy.NoHearts as exc:
                raise HTTPException(exc.status, str(exc)) from exc
            feedback = grammar_review.grade_step(step, given)
            record['responses'][key] = feedback
            record['passed'] = record['passed'] or feedback['correct']
            if not feedback['correct']:
                await economy.lose_heart(session, user.id)
            if 'first' not in record:
                record['first'] = feedback['correct']
                await grammar_review.apply_answer(session, user.id, item['review_item_id'], feedback['correct'],
                                                  study_day())
        record['latest'] = feedback
        attempt.payload = payload
        hearts = await economy.hearts_state(session, user.id, compact=True)
        await session.commit()
        return {**feedback, 'progress': _progress(payload), 'hearts': hearts}


@router.post('/review/{attempt_id}/finish', summary='Takrorlash sessiyasini yakunlash')
async def review_finish(attempt_id: str, user: User = Depends(get_current_user),
                        session: AsyncSession = Depends(get_session)):
    """Awards XP and crowns once; a retried finish returns the stored result."""
    async with user_lock(user.id):
        attempt = await _owned(session, user, attempt_id)
        if attempt.result is not None:
            return attempt.result
        today = study_day()
        answers = attempt.payload.get('answers', {})
        by_topic: dict[str, list[bool]] = {}
        for item in attempt.payload['items']:
            record = answers.get(str(item['id']))
            if record and 'first' in record:
                by_topic.setdefault(item['topic_id'], []).append(bool(record['first']))
        correct = sum(sum(values) for values in by_topic.values())
        total = sum(len(values) for values in by_topic.values())
        crowns = []
        for topic_id, values in sorted(by_topic.items()):
            change = await grammar_mastery.record_session(session, user.id, topic_id, attempt.id, 'review',
                                                          sum(values), len(values), today)
            if topic_id:
                crowns.append({**change, 'title': BY_ID[topic_id]['title']})
        amount = grammar_review.session_xp(correct, total)
        awarded = amount if amount and await xp.award(session, user.id, 'grammar_review', attempt.id, amount, today) else 0
        result = dict(correct=correct, total=total, percent=round(correct / total * 100) if total else 0,
                      perfect=bool(total) and correct == total, xp_awarded=awarded,
                      crowns=crowns, crowns_gained=sum(max(0, c['after'] - c['before']) for c in crowns),
                      **await grammar_review.overview(session, user.id, today))
        attempt.result = result
        await session.commit()
        return result


@router.get('/mastery', summary='Mavzular boʼyicha toj (1-5) va zaiflashgan mavzular')
async def mastery(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    topics = await grammar_mastery.summary(session, user.id, study_day())
    return {'topics': topics, 'cracked': sorted(key for key, value in topics.items() if value['cracked']),
            'max': grammar_mastery.MAX_CROWNS}


@router.get('/weekly', summary='Haftalik dars xulosasi')
async def weekly(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    return await grammar_weekly.weekly_summary(session, user, study_day())
