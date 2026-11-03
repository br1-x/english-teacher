"""Bosqichli grammatika kursi: qoida → misollar → sinov → keyingi mavzu."""
import datetime as dt
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from crud import check_answer, save_test_result
from database import get_session
from deps import get_current_user
from models import GrammarProgress, LearningAttempt, User, StudyPlanDay
from services.ai_exercises import generate_exercise, public_questions
from services.daily_vocabulary import user_lock
from services.grammar_course import TOPICS, BY_ID

router = APIRouter(prefix='/api/grammar', tags=['grammar'])


class LessonRequest(BaseModel):
    refresh: bool = False


class GradeRequest(BaseModel):
    attempt_id: str = Field(max_length=40)
    answers: dict[str, Any]


def public_lesson(attempt):
    payload = attempt.payload
    return dict(attempt_id=attempt.id, topic_id=attempt.topic_id, title=payload['title'],
                level=attempt.level, rule_uz=payload['material'], examples=payload['examples'],
                questions=public_questions(payload['questions']))


@router.get('/curriculum')
async def curriculum(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    records = {row.topic_id: row for row in (await session.scalars(
        select(GrammarProgress).where(GrammarProgress.user_id == user.id))).all()}
    topics = [{**topic, 'completed': bool(records.get(topic['id']) and records[topic['id']].completed_at),
               'best_score': records[topic['id']].best_score if topic['id'] in records else 0}
              for topic in TOPICS]
    pending = [topic for topic in topics if not topic['completed']]
    recommended = next((topic for topic in pending if topic['level'] == user.level), pending[0] if pending else None)
    plan = await session.scalar(select(StudyPlanDay).where(StudyPlanDay.user_id == user.id, StudyPlanDay.is_completed.is_(False)).order_by(StudyPlanDay.day_number).limit(1))
    planned_ids = (plan.tasks or {}).get('grammar_topic_ids', []) if plan else []
    recommended = next((topic for topic in pending if topic['id'] in planned_ids), recommended)
    return dict(topics=topics, level=user.level, next_topic_id=recommended['id'] if recommended else None,
                completed=sum(topic['completed'] for topic in topics), total=len(topics))


@router.post('/{topic_id}/lesson')
async def lesson(topic_id: str, req: LessonRequest, user: User = Depends(get_current_user),
                 session: AsyncSession = Depends(get_session)):
    topic = BY_ID.get(topic_id)
    if not topic:
        raise HTTPException(404, 'Mavzu topilmadi.')
    async with user_lock(user.id):
        if not req.refresh:
            existing = await session.scalar(select(LearningAttempt).where(
                LearningAttempt.user_id == user.id, LearningAttempt.kind == 'grammar',
                LearningAttempt.topic_id == topic_id, LearningAttempt.result.is_(None)
            ).order_by(LearningAttempt.created_at.desc()).limit(1))
            if existing:
                return public_lesson(existing)
        payload = await generate_exercise('grammar', topic['level'], 5, topic['title'])
        attempt = LearningAttempt(id=uuid.uuid4().hex, user_id=user.id, kind='grammar',
                                  topic_id=topic_id, level=topic['level'], payload=payload)
        session.add(attempt)
        await session.commit()
        return public_lesson(attempt)


@router.post('/{topic_id}/grade')
async def grade(topic_id: str, req: GradeRequest, user: User = Depends(get_current_user),
                session: AsyncSession = Depends(get_session)):
    async with user_lock(user.id):
        attempt = await session.scalar(select(LearningAttempt).where(
            LearningAttempt.id == req.attempt_id, LearningAttempt.user_id == user.id,
            LearningAttempt.kind == 'grammar', LearningAttempt.topic_id == topic_id))
        if not attempt:
            raise HTTPException(404, 'Bu sinov sizga tegishli emas yoki topilmadi.')
        if attempt.result is not None:
            return attempt.result
        questions = attempt.payload['questions']
        if any(not str(req.answers.get(str(q['id']), '')).strip() for q in questions):
            raise HTTPException(422, 'Barcha savollarga javob bering.')
        details = [{**q, 'given': req.answers.get(str(q['id'])),
                    'correct': check_answer(q['kind'], req.answers.get(str(q['id'])), q['answer'])}
                   for q in questions]
        correct = sum(item['correct'] for item in details)
        percent = round(correct / len(questions) * 100, 1)
        record = await session.scalar(select(GrammarProgress).where(
            GrammarProgress.user_id == user.id, GrammarProgress.topic_id == topic_id))
        if record is None:
            record = GrammarProgress(user_id=user.id, topic_id=topic_id, best_score=0)
            session.add(record)
        record.best_score = max(record.best_score, percent)
        if percent >= 80 and not record.completed_at:
            record.completed_at = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
        pending = [topic['id'] for topic in TOPICS if topic['level'] == attempt.level]
        position = pending.index(topic_id)
        result = dict(correct=correct, total=len(questions), percent=percent,
                      completed=bool(record.completed_at), details=details,
                      next_topic_id=pending[position + 1] if position + 1 < len(pending) else None)
        attempt.result = result
        await session.flush()
        await save_test_result(session, user, payload={**attempt.payload, 'title': BY_ID[topic_id]['title']}, user_answers=req.answers)
        await session.commit()
        return result
