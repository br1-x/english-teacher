"""
/api/achievements — faoliyat heatmap va yutuqlar statistikasi.
"""
from __future__ import annotations

import datetime as dt
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import LearningAttempt, TestResult, WritingSubmission, User

router = APIRouter(prefix="/api/achievements", tags=["achievements"])


@router.get("/summary")
async def achievements_summary(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    """
    84 kunlik faoliyat heatmap + umumiy statistika.

    Heatmap uchun TestResult va LearningAttempt jadvallaridan
    kunlik yozuvlar soni olinadi va taxminiy daqiqalarga o'giriladi.
    """
    today = dt.date.today()
    start_date = today - dt.timedelta(days=83)

    # --- TestResult kunlik hisob ---
    test_rows = await session.execute(
        select(
            func.date(TestResult.created_at).label("day"),
            func.count().label("cnt"),
        )
        .where(TestResult.user_id == user.id)
        .where(func.date(TestResult.created_at) >= start_date)
        .group_by(func.date(TestResult.created_at))
    )
    daily: dict[str, int] = {}
    for row in test_rows.fetchall():
        daily[str(row.day)] = daily.get(str(row.day), 0) + row.cnt * 5  # ~5 min/test

    # --- LearningAttempt kunlik hisob ---
    attempt_rows = await session.execute(
        select(
            func.date(LearningAttempt.created_at).label("day"),
            func.count().label("cnt"),
        )
        .where(LearningAttempt.user_id == user.id)
        .where(func.date(LearningAttempt.created_at) >= start_date)
        .group_by(func.date(LearningAttempt.created_at))
    )
    for row in attempt_rows.fetchall():
        daily[str(row.day)] = daily.get(str(row.day), 0) + row.cnt * 2  # ~2 min/attempt

    # --- 84 kunlik to'liq ro'yxat ---
    heatmap = [
        {"date": str(today - dt.timedelta(days=i)), "minutes": daily.get(str(today - dt.timedelta(days=i)), 0)}
        for i in range(83, -1, -1)
    ]

    # --- Umumiy statistika ---
    total_tests = await session.scalar(
        select(func.count()).where(TestResult.user_id == user.id)
    ) or 0

    total_attempts = await session.scalar(
        select(func.count()).where(LearningAttempt.user_id == user.id)
    ) or 0

    total_writing = await session.scalar(
        select(func.count()).where(WritingSubmission.user_id == user.id)
    ) or 0

    days_active = sum(1 for x in heatmap if x["minutes"] > 0)

    return {
        "heatmap": heatmap,
        "total_tests": total_tests,
        "total_words": total_attempts,
        "total_writing": total_writing,
        "days_active": days_active,
    }
