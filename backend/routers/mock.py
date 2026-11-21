"""/api/mock — full timed mock exam (Listening -> Reading -> Writing Task 2) with a band report."""
from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import User
from services import mock
from services.daily_vocabulary import user_lock

router = APIRouter(prefix='/api/mock', tags=['mock'])


class StageAnswers(BaseModel):
    stage: Literal['listening', 'reading', 'writing']
    answers: dict[str, Any] = Field(default_factory=dict)


@router.get('', summary='Mock testlar tarixi')
async def mock_history(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    attempts = await mock.history(session, user)
    active = next((a for a in attempts if a.stage != 'done'), None)
    return {'active_id': active.id if active else None, 'attempts': [mock.summary_row(a) for a in attempts[:30]]}


@router.post('/start', summary='Mock testni boshlash yoki davom ettirish')
async def mock_start(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    async with user_lock(user.id):
        attempt = await mock.start(session, user)
        await mock.expire(session, user, attempt)
        return await mock.public_state(session, attempt)


@router.get('/{attempt_id}', summary='Mock test holati')
async def mock_state(attempt_id: str, user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    async with user_lock(user.id):
        attempt = await mock.owned(session, user, attempt_id)
        await mock.expire(session, user, attempt)
        return await mock.public_state(session, attempt)


@router.put('/{attempt_id}/draft', summary='Javoblarni avtomatik saqlash')
async def mock_draft(attempt_id: str, body: StageAnswers, user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_session)):
    async with user_lock(user.id):
        attempt = await mock.owned(session, user, attempt_id)
        return {'saved': await mock.save_draft(session, attempt, body.stage, body.answers)}


@router.post('/{attempt_id}/submit', summary='Bosqichni topshirish')
async def mock_submit(attempt_id: str, body: StageAnswers, user: User = Depends(get_current_user),
                      session: AsyncSession = Depends(get_session)):
    async with user_lock(user.id):
        attempt = await mock.owned(session, user, attempt_id)
        await mock.submit_stage(session, user, attempt, body.stage, body.answers)
        await mock.expire(session, user, attempt)
        return await mock.public_state(session, attempt)


@router.post('/{attempt_id}/grade', summary='Writingni baholash va yakuniy hisobot')
async def mock_grade(attempt_id: str, user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    async with user_lock(user.id):
        attempt = await mock.owned(session, user, attempt_id)
        await mock.expire(session, user, attempt)
        await mock.grade_writing(session, user, attempt)
        return await mock.public_state(session, attempt)
