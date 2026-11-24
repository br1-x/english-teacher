"""Telegram bot settings and the referral card on the Profile page."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import User
from services import bot_growth

router = APIRouter(prefix="/api/bot", tags=["telegram-bot"])


class ReminderChoice(BaseModel):
    enabled: bool


@router.get("/me")
async def bot_me(user: User = Depends(get_current_user),
                 session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return {**await bot_growth.bot_settings(session, user),
            "referral": await bot_growth.referral_summary(session, user)}


@router.post("/reminders")
async def set_reminders(body: ReminderChoice, user: User = Depends(get_current_user),
                        session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await bot_growth.profile(session, user.id)
    row.reminders_enabled = body.enabled
    await session.commit()
    return await bot_growth.bot_settings(session, user)
