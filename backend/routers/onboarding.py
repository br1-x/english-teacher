"""
/api/onboarding — birinchi ishga tushirish oqimi (Phase 3.3).

To'rt qadam:

    GET  /status      o'quvchi onboardingdan o'tganmi?
    GET  /diagnostic  qat'iy kalibrlangan test (javoblarsiz)
    POST /complete    profil + javoblar -> o'lchangan daraja + shaxsiy reja
    PUT  /exam-date   imtihon sanasini o'zgartirish -> reja qayta quriladi

=== Nega bu router alohida? ===
Bu oqim bir marta ishlaydi va u butun ilovaning boshlanish nuqtasi:
ism, maqsad band, kunlik vaqt, IMTIHON SANASI va daraja shu yerdan
o'rnatiladi. Uni `/api/progress` ichiga aralashtirish "taraqqiyot"
tushunchasini buzardi — bu yerda taraqqiyot emas, O'LCHOV bor.

=== Imtihon sanasi (Phase 4) ===
Sana profilning bir qismi, lekin u YAGONA maydonki reja SHAKLINI
belgilaydi: 6 oy qolsa reja bosqichlarga bo'linadi, 5 kun qolsa —
siqiladi. Shuning uchun u `OnboardingRequest` ning majburiy maydoni va
`PUT /exam-date` orqali keyin ham o'zgartiriladi.

=== Javoblar frontendga yuborilmaydi ===
`GET /diagnostic` to'g'ri javoblarni (`answer`) qaytarmaydi. Test qat'iy
bo'lgani uchun kalit faqat serverda turadi — aks holda brauzer
konsolidan javoblarni o'qib, diagnostika ma'nosiz bo'lardi.

=== Saqlash ===
Har bir bo'lim `crud.save_test_result` ga ALOHIDA topshiriladi, ya'ni
diagnostika oddiy testlar bilan bir xil yo'ldan o'tadi: `test_results`
yozuvi, xatolar jurnali va `skill_stats` yangilanadi. Shu sababli zaif
tomonlar va reja HAQIQIY o'lchovdan kelib chiqadi — diagnostika uchun
alohida jadval yo'q (models.py tamoyili).
"""

from __future__ import annotations

import logging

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
from models import User
from schemas import (
    DiagnosticSectionResult,
    DiagnosticTestResponse,
    ExamDateUpdate,
    OnboardingRequest,
    OnboardingResponse,
    OnboardingStatus,
    PlanDayOut,
)
from services import diagnostic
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


@router.get(
    "/diagnostic",
    response_model=DiagnosticTestResponse,
    summary="Diagnostik testni olish",
)
async def diagnostic_test(
    user: User = Depends(get_current_user),
) -> DiagnosticTestResponse:
    """
    Qat'iy kalibrlangan test — savollar va variantlar, javoblarsiz.

    Savollar `services/diagnostic.py` da qo'lda yozilgan: har o'lchov
    bir xil bo'lishi kerak, aks holda natijani oldingi urinish bilan
    solishtirib bo'lmaydi.
    """
    return DiagnosticTestResponse(**diagnostic.public_test())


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
    result = diagnostic.grade(req.answers)

    # Har bo'lim alohida saqlanadi: `save_test_result` bitta `skill` ni
    # oladi, va `skill_stats` aynan shu bilan yangilanadi. Shu tufayli
    # zaif tomonlar ro'yxati (crud.get_weak_areas) haqiqiy natijaga
    # tayanadi.
    for section in diagnostic.SECTIONS:
        await save_test_result(
            session,
            user,
            payload=section.as_payload(),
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
            exam_date=req.exam_date,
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

    return OnboardingResponse(
        name=user.name,
        target_band=user.target_band,
        daily_study_minutes=user.daily_study_minutes,
        estimated_band=result["overall_band"],
        level=result["level"],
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
