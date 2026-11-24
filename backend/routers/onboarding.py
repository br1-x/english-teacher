"""Birinchi kirish: profil → daraja → AI diagnostikasi → shaxsiy reja.

20 ta grammatika, 5 ta reading va 5/10 ta listening savoli yaratiladi.
Kalit va urinish serverda qoladi. A1 tanlovi ham diagnostikani chetlab o‘tmaydi.
Imtihon sanasi ixtiyoriy, yakunlash qayta yuborilsa natija ikki marta yozilmaydi.
"""

from __future__ import annotations

import logging
import datetime as dt

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from crud import (
    complete_onboarding,
    get_current_plan_day,
    get_plan,
    get_weak_areas,
    plan_total_days,
    regenerate_study_plan,
    resolve_horizon,
    save_test_result,
)
from database import get_session
from deps import get_current_user
from models import User, LearningAttempt
from sqlalchemy import select
from pydantic import BaseModel
from typing import Literal
from services import placement
from services.daily_vocabulary import user_lock
from schemas import (
    ProfileUpdate,
    BeginnerStart,
    DiagnosticSectionResult,
    DiagnosticTestResponse,
    ExamDateUpdate,
    OnboardingRequest,
    OnboardingResponse,
    OnboardingStatus,
    PlanDayOut,
)
from services.plan import horizon_days

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/onboarding", tags=["onboarding"])


def _days_until_exam(user: User) -> int | None:
    """
    Imtihongacha qolgan kun (imtihon kuni = 1) yoki `None`.

    Bu yerda `resolve_horizon` EMAS, `horizon_days` ishlatiladi:
    `resolve_horizon` reja uzunligi uchun (u har doim kamida 1) va
    o'tib ketgan sanani ham 1 ga keltiradi. Panelga esa haqiqiy son
    kerak — o'tgan imtihon "1 kun qoldi" bo'lib ko'rinmasligi kerak.
    """
    return horizon_days(user.exam_date) if user.exam_date else None


def _status(user: User) -> OnboardingStatus:
    """ORM obyektidan holat sxemasini quradi (ikki endpoint ishlatadi)."""
    return OnboardingStatus(
        completed=user.onboarding_completed_at is not None,
        goal_type=user.goal_type, goal_days=user.goal_days, target_level=user.target_level,
        completed_at=(
            user.onboarding_completed_at.isoformat()
            if user.onboarding_completed_at
            else None
        ),
        name=user.name,
        target_band=user.target_band,
        estimated_band=user.estimated_band,
        level=user.level,
        daily_study_minutes=user.daily_study_minutes,
        exam_date=user.exam_date.isoformat() if user.exam_date else None,
        days_until_exam=_days_until_exam(user),
    )


def apply_goal_settings(user, req):
    user.goal_type = req.goal_type
    user.target_level = req.target_level
    if req.goal_days:
        user.goal_days = req.goal_days
        user.exam_date = dt.date.today() + dt.timedelta(days=req.goal_days - 1)
    else:
        user.exam_date = req.exam_date
        user.goal_days = horizon_days(req.exam_date) if req.exam_date else 0


@router.put('/profile', response_model=OnboardingStatus)
async def update_profile(req: ProfileUpdate, user: User = Depends(get_current_user),
                         session: AsyncSession = Depends(get_session)):
    async with user_lock(user.id):
        user.name = req.name
        user.target_band = req.target_band
        user.daily_study_minutes = req.daily_study_minutes
        apply_goal_settings(user, req)
        weak = await get_weak_areas(session, user.id)
        await regenerate_study_plan(session, user, weak_skills=weak,
            daily_study_minutes=user.daily_study_minutes, exam_date=user.exam_date)
        return _status(user)


@router.get("/status", response_model=OnboardingStatus, summary="Onboarding holati")
async def onboarding_status(
    user: User = Depends(get_current_user),
) -> OnboardingStatus:
    """
    O'quvchi diagnostikadan o'tganmi.

    React qobig'i birinchi bo'lib shu endpointni so'raydi:
    `completed=False` bo'lsa — qobiq o'rniga onboarding ekrani
    ko'rsatiladi.
    """
    return _status(user)


class PlacementRequest(BaseModel):
    level: Literal['A1', 'A2', 'B1', 'B2', 'C1']
    listening_count: Literal[5, 10] = 10
    refresh: bool = False


@router.post('/diagnostic', response_model=DiagnosticTestResponse, summary='Darajaga mos AI diagnostikasi')
async def create_diagnostic(req: PlacementRequest, user: User = Depends(get_current_user),
                            session: AsyncSession = Depends(get_session)):
    async with user_lock(user.id):
        attempt = await placement.prepare(session, user, req.level, req.listening_count, req.refresh)
        return placement.public_test(attempt)


BEGINNER_BAND = 1.0
BEGINNER_FOCUS = ['grammar', 'reading', 'listening']


@router.post('/beginner', response_model=OnboardingStatus, summary="Testsiz, 0 dan boshlash")
async def start_from_zero(req: BeginnerStart, user: User = Depends(get_current_user),
                          session: AsyncSession = Depends(get_session)) -> OnboardingStatus:
    """
    Umuman bilmaydigan o'quvchi diagnostikasiz A1 dan boshlaydi.

    Daraja klientdan olinmaydi: bu yo'l faqat A1 ni o'rnatadi. Aniq daraja
    keyin Profildagi diagnostika orqali o'lchanadi.
    """
    async with user_lock(user.id):
        apply_goal_settings(user, req)
        try:
            user = await complete_onboarding(
                session, user, name=req.name, target_band=req.target_band,
                daily_study_minutes=req.daily_study_minutes, estimated_band=BEGINNER_BAND,
                level='A1', weak_skills=BEGINNER_FOCUS, exam_date=user.exam_date)
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc
        await session.commit()
        logger.info("Onboarding 0 dan: %s — A1, testsiz", user.name)
        return _status(user)


@router.get('/diagnostic', response_model=DiagnosticTestResponse, deprecated=True)
async def diagnostic_test(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    return await create_diagnostic(PlacementRequest(level=user.level), user, session)


@router.post(
    "/complete",
    response_model=OnboardingResponse,
    summary="Onboardingni yakunlash",
)
async def onboarding_complete(
    req: OnboardingRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> OnboardingResponse:
    """
    Javoblarni baholaydi, profilni saqlaydi va shaxsiy rejani tuzadi.

    Bu ATOMIK qadam: daraja, zaif tomonlar va reja bir o'lchovdan
    chiqadi, shuning uchun ular bir so'rovda yoziladi.

    Qayta chaqirish mumkin ("diagnostikani qayta topshirish") — reja
    yangi o'lchov bo'yicha qaytadan quriladi va 1-kundan boshlanadi.
    """
    async with user_lock(user.id):
        return await _finish_onboarding(req, user, session)


async def _finish_onboarding(req, user, session):
    attempt = await session.scalar(select(LearningAttempt).where(
        LearningAttempt.id == req.attempt_id, LearningAttempt.user_id == user.id,
        LearningAttempt.kind == 'placement'))
    if attempt is None:
        raise HTTPException(404, 'Diagnostika topilmadi. Avval darajani tanlab test oling.')
    if attempt.result is not None:
        return OnboardingResponse(**attempt.result)
    result = placement.grade(attempt, req.answers)
    apply_goal_settings(user, req)

    # Har bo'lim alohida saqlanadi: `save_test_result` bitta `skill` ni
    # oladi, va `skill_stats` aynan shu bilan yangilanadi. Shu tufayli
    # zaif tomonlar ro'yxati (crud.get_weak_areas) haqiqiy natijaga
    # tayanadi.
    for section in attempt.payload['exercises']:
        await save_test_result(
            session,
            user,
            payload=section,
            user_answers=req.answers,
        )

    try:
        user = await complete_onboarding(
            session,
            user,
            name=req.name,
            target_band=req.target_band,
            daily_study_minutes=req.daily_study_minutes,
            # DIQQAT: `save_test_result` ichida `user.estimated_band`
            # evristikadan (crud.estimate_band) yangilanadi. Keyin biz uni
            # KALIBRLANGAN qiymat bilan almashtiramiz — diagnostika uchun
            # o'lchov shu, evristika emas. Shu sababli bu chaqiruv
            # yuqoridagi sikldan KEYIN turadi.
            estimated_band=result["overall_band"],
            level=result["level"],
            weak_skills=result["weak_skills"],
            exam_date=user.exam_date,
        )
    except ValueError as exc:
        # Ism boshqa o'quvchida band (bir foydalanuvchili ilovada amalda
        # uchramaydi, lekin `users.name` da unikal cheklov bor).
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    current = await get_current_plan_day(session, user.id)
    current_number = current.day_number if current else None
    plan = await get_plan(session, user.id)

    logger.info(
        "Onboarding yakunlandi: %s — band=%s (%s), %d/%d to'g'ri, zaif=%s, "
        "imtihon=%s (%s kun)",
        user.name,
        result["overall_band"],
        result["level"],
        result["correct"],
        result["total"],
        result["weak_skills"] or "yo'q",
        user.exam_date or "belgilanmagan",
        plan_total_days(user),
    )

    response = OnboardingResponse(
        goal_type=user.goal_type, goal_days=user.goal_days, target_level=user.target_level,
        name=user.name,
        target_band=user.target_band,
        daily_study_minutes=user.daily_study_minutes,
        estimated_band=result["overall_band"],
        level=result["level"],
        level_evidence=result['level_evidence'],
        exam_date=user.exam_date.isoformat() if user.exam_date else None,
        days_until_exam=_days_until_exam(user),
        sections=[DiagnosticSectionResult(**s) for s in result["sections"]],
        weak_skills=result["weak_skills"],
        correct=result["correct"],
        total=result["total"],
        percent=result["percent"],
        plan=[
            PlanDayOut.from_model(d, is_current=(d.day_number == current_number))
            for d in plan
        ],
    )

    attempt.result = response.model_dump(mode='json')
    await session.commit()
    return response


@router.put(
    "/exam-date",
    response_model=OnboardingStatus,
    summary="Imtihon sanasini o'zgartirish",
)
async def update_exam_date(
    req: ExamDateUpdate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> OnboardingStatus:
    """
    Imtihon sanasini yangilaydi va butun rejani qaytadan quradi.

    Nega alohida endpoint? Imtihon sanalari ko'chadi — markaz jadvalni
    o'zgartiradi, viza kechikadi, o'quvchi kasal bo'ladi. Sana faqat
    onboardingda kiritilib, keyin o'zgarmasa, o'quvchi butunlay
    noto'g'ri jadval bilan qolardi: reja "imtihongacha" deb da'vo
    qilardi, lekin boshqa sanaga qarab qurilgan bo'lardi.

    DIQQAT: reja TO'LIQ qayta quriladi, ya'ni tugallangan kunlar ham
    nolga tushadi (`regenerate_study_plan` izohiga qarang). Sana
    o'zgarsa eski "bajarildi" belgilari yangi jadvalga ma'nosiz bo'lardi.

    `weak_skills` bazadagi zaif tomonlardan olinadi
    (`skill_stats` -> `crud.get_weak_areas`), shuning uchun yangi reja
    ham o'quvchining haqiqiy holatiga mos bo'ladi.
    """
    weak_areas = await get_weak_areas(session, user.id)
    # The countdown on the Today page sets the date directly: keep goal_days in step so the
    # detailed goal plan (daily topics, word goal) is rebuilt for the remaining days too.
    user.goal_days = horizon_days(req.exam_date)
    days = await regenerate_study_plan(
        session,
        user,
        weak_skills=weak_areas,
        daily_study_minutes=user.daily_study_minutes,
        exam_date=req.exam_date,
    )
    await session.refresh(user)

    logger.info(
        "Imtihon sanasi o'zgartirildi: %s -> %s (%d qatorli reja qayta qurildi)",
        user.name,
        req.exam_date,
        len(days),
    )
    return _status(user)
