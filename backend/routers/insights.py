"""/api/insights — band prediction, daily study plan, weekly goal, year in review and reminder data."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import User
from services import economy, weekly_goal
from services.band_prediction import band_prediction
from services.daily_tasks import daily_plan
from services.engagement import activity_summary
from services.study_clock import study_day
from services.year_review import year_review

router = APIRouter(prefix="/api/insights", tags=["insights"])


class WeeklyGoalBody(BaseModel):
    days_per_week: int
    xp_per_week: int


@router.get("/band", summary="Taxminiy IELTS band, haftalik trend va eng zaif joy")
async def band(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await band_prediction(session, user)


@router.get("/daily-plan", summary="Bugungi 3 ta vazifa (imtihon sanasi va zaif boʼlimga mos)")
async def plan(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await daily_plan(session, user)


@router.get("/weekly-goal", summary="Haftalik maqsad va bu haftadagi natija")
async def get_weekly_goal(user: User = Depends(get_current_user),
                          session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await weekly_goal.weekly_goal(session, user)


@router.put("/weekly-goal", summary="Haftalik maqsadni tanlash")
async def put_weekly_goal(body: WeeklyGoalBody, user: User = Depends(get_current_user),
                          session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    try:
        await weekly_goal.set_goal(session, user, body.days_per_week, body.xp_per_week)
    except weekly_goal.GoalError as exc:
        raise HTTPException(422, str(exc)) from exc
    return await weekly_goal.weekly_goal(session, user)


@router.get("/year", summary="Yil yakuni: soʼzlar, darslar, testlar, eng yaxshi bandlar")
async def year(year: int | None = Query(None, ge=2024, le=2100), user: User = Depends(get_current_user),
               session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    today = study_day()
    if year is not None and year > today.year:
        raise HTTPException(422, "Bu yil hali boshlanmagan.")
    return await year_review(session, user, year or today.year, today)


@router.get("/nudges", summary="Ilova eslatmalari uchun qisqa holat")
async def nudges(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    activity = await activity_summary(session, user)
    chest = await economy.chest_status(session, user)
    today_plan = await daily_plan(session, user)
    return {
        'streak_days': activity['streak_days'],
        'active_today': activity['today_minutes'] > 0,
        'chest': {'ready': chest['ready'], 'opened': chest['opened']},
        'plan': {'done': today_plan['done'], 'total': today_plan['total'], 'countdown': today_plan['countdown']},
    }
