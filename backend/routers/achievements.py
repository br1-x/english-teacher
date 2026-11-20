"""/api/achievements — activity heatmap, streaks and badges for the signed-in learner."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import User
from services.engagement import activity_summary

router = APIRouter(prefix="/api/achievements", tags=["achievements"])


@router.get("/summary", summary="Faoliyat, seriya va yutuqlar")
async def achievements_summary(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    return await activity_summary(session, user)
