"""Admin panel API — faqat is_admin=True yoki ADMIN_EMAILS ro'yxatidagi foydalanuvchilar."""
from __future__ import annotations

import datetime as dt

from io import BytesIO

from fastapi import APIRouter, Depends, Response
from sqlalchemy import Integer, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import require_admin
from models import (
    GrammarSharedLesson,
    GrammarProgress,
    LearningAttempt,
    MockAttempt,
    TestAnswer,
    TestResult,
    User,
    WritingSubmission,
    XpEvent,
)
from services.engagement import _streaks, daily_minutes
from services.grammar_course import BY_ID, TOPICS
from services.study_clock import study_day
from services.xp import level_for, sync_xp
from services import learning_analytics, test_pool

router = APIRouter(prefix="/api/admin", tags=["admin"])


# ---------------------------------------------------------------------------
# 1. Ko'rinish (overview)
# ---------------------------------------------------------------------------


@router.get("/overview")
async def overview(
    _admin: User = Depends(require_admin),
    session: AsyncSession = Depends(get_session),
):
    """Tizim bo'yicha umumiy statistika."""
    total_users = await session.scalar(select(func.count()).select_from(User))
    active_7d = await session.scalar(
        select(func.count()).select_from(User).where(
            User.last_active_at > dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
            - dt.timedelta(days=7)
        )
    )
    total_writing = await session.scalar(
        select(func.count()).select_from(WritingSubmission)
    )
    total_grammar_attempts = await session.scalar(
        select(func.count()).select_from(LearningAttempt).where(
            LearningAttempt.kind == "grammar"
        )
    )
    grammar_cache_count = await session.scalar(
        select(func.count()).select_from(GrammarSharedLesson)
    )
    return {
        "total_users": total_users,
        "active_last_7_days": active_7d,
        "total_writing_submissions": total_writing,
        "total_grammar_attempts": total_grammar_attempts,
        "grammar_cache_coverage": {
            "cached": grammar_cache_count,
            "total": len(TOPICS),
        },
        "test_pool_coverage": await test_pool.coverage(session),
    }


# ---------------------------------------------------------------------------
# 2. Foydalanuvchilar ro'yxati (paginated, no credentials)
# ---------------------------------------------------------------------------


@router.get("/users")
async def users_list(
    page: int = 1,
    per_page: int = 25,
    _admin: User = Depends(require_admin),
    session: AsyncSession = Depends(get_session),
):
    """Foydalanuvchilar ro'yxati — parol xeshlari va session tokenlari chiqarilmaydi."""
    per_page = min(per_page, 100)
    offset = (page - 1) * per_page
    total = await session.scalar(select(func.count()).select_from(User))
    rows = (await session.scalars(
        select(User).order_by(User.created_at.desc()).offset(offset).limit(per_page)
    )).all()
    return {
        "page": page,
        "per_page": per_page,
        "total": total,
        "users": [
            {
                "id": u.id,
                "name": u.name,
                "username": u.username,
                "level": u.level,
                "target_band": u.target_band,
                "estimated_band": u.estimated_band,
                "streak_days": u.streak_days,
                "total_study_minutes": u.total_study_minutes,
                "is_admin": u.is_admin,
                "onboarding_completed": u.onboarding_completed_at is not None,
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "last_active_at": u.last_active_at.isoformat() if u.last_active_at else None,
            }
            for u in rows
        ],
    }


# ---------------------------------------------------------------------------
# 3. Analitika — modul bo'yicha faollik va grammar kesh holati
# ---------------------------------------------------------------------------


@router.get("/learning", summary="Oʼquv natijalari: faol oʼquvchilar, qiyin mavzular, mashgʼulot turlari")
async def learning(_admin: User = Depends(require_admin), session: AsyncSession = Depends(get_session)):
    return await learning_analytics.learning_overview(session, study_day())


@router.get("/analytics")
async def analytics(
    _admin: User = Depends(require_admin),
    session: AsyncSession = Depends(get_session),
):
    """Modul bo'yicha urinishlar va grammar kesh qamrovi."""
    module_rows = (await session.execute(
        select(LearningAttempt.kind, func.count().label("n"))
        .group_by(LearningAttempt.kind)
    )).all()
    module_breakdown = {row.kind: row.n for row in module_rows}

    cached_ids = set(
        (await session.scalars(select(GrammarSharedLesson.topic_id))).all()
    )
    grammar_topics = [
        {
            "id": t["id"],
            "title": t["title"],
            "level": t["level"],
            "cached": t["id"] in cached_ids,
        }
        for t in TOPICS
    ]

    completed_counts = dict(
        (await session.execute(
            select(GrammarProgress.topic_id, func.count().label("n"))
            .where(GrammarProgress.completed_at.isnot(None))
            .group_by(GrammarProgress.topic_id)
        )).all()
    )
    for t in grammar_topics:
        t["completions"] = completed_counts.get(t["id"], 0)

    return {
        "module_attempts": module_breakdown,
        "grammar_topics": grammar_topics,
    }


# ---------------------------------------------------------------------------
# 4. Statistika — faollik, eng ko'p xato qilinadigan joylar, o'quvchilar jadvali
# ---------------------------------------------------------------------------

ACTIVITY_DAYS = 30
CHART_DAYS = 14


def _day(value) -> str | None:
    return value.date().isoformat() if isinstance(value, dt.datetime) else value.isoformat() if value else None


@router.get("/stats")
async def stats(
    _admin: User = Depends(require_admin),
    session: AsyncSession = Depends(get_session),
):
    """Admin statistikasi. Parol xeshlari va session tokenlari hech qachon qaytarilmaydi."""
    today = study_day()
    users = (await session.scalars(select(User).order_by(User.id))).all()

    learners = []
    last_seen: dict[int, dt.date] = {}
    for user in users:
        await sync_xp(session, user.id)
        minutes = await daily_minutes(session, user.id, today - dt.timedelta(days=365))
        active = {day for day, value in minutes.items() if value > 0 and day <= today}
        streak, _best = _streaks(active, today)
        if active:
            last_seen[user.id] = max(active)
        if user.last_active_at:
            last_seen[user.id] = max(last_seen.get(user.id, user.last_active_at.date()), user.last_active_at.date())
        total_xp = int(await session.scalar(select(func.coalesce(func.sum(XpEvent.amount), 0)).where(XpEvent.user_id == user.id)) or 0)
        learners.append({
            "id": user.id, "name": user.name, "username": user.username, "level": user.level,
            "target_band": user.target_band, "is_admin": bool(user.is_admin),
            "created_at": _day(user.created_at), "last_active": _day(last_seen.get(user.id)),
            "streak_days": streak, "total_xp": total_xp, "xp_level": level_for(total_xp)["level"],
            "active_days_30": sum(1 for day in active if day > today - dt.timedelta(days=ACTIVITY_DAYS)),
        })
    learners.sort(key=lambda row: (row["last_active"] or "", row["total_xp"]), reverse=True)

    def active_within(days: int) -> int:
        cutoff = today - dt.timedelta(days=days - 1)
        return sum(1 for day in last_seen.values() if day >= cutoff)

    chart_start = today - dt.timedelta(days=CHART_DAYS - 1)
    days = [(chart_start + dt.timedelta(days=offset)).isoformat() for offset in range(CHART_DAYS)]
    registrations = {day: 0 for day in days}
    for user in users:
        key = _day(user.created_at)
        if key in registrations:
            registrations[key] += 1
    since = dt.datetime.combine(chart_start, dt.time()) - dt.timedelta(days=1)
    per_day: dict[str, dict[str, int]] = {day: {} for day in days}
    for kind, created in (await session.execute(select(LearningAttempt.kind, LearningAttempt.created_at)
                                                .where(LearningAttempt.created_at >= since))).all():
        key = _day(created)
        if key in per_day:
            per_day[key][kind] = per_day[key].get(kind, 0) + 1
    for created, in (await session.execute(select(TestResult.created_at).where(TestResult.created_at >= since))).all():
        key = _day(created)
        if key in per_day:
            per_day[key]["tests"] = per_day[key].get("tests", 0) + 1

    grammar_rows = (await session.execute(
        select(GrammarProgress.topic_id, func.avg(GrammarProgress.best_score), func.count(GrammarProgress.id))
        .group_by(GrammarProgress.topic_id))).all()
    missed_topics = sorted(
        ({"id": topic_id, "title": BY_ID.get(topic_id, {}).get("title", topic_id), "level": BY_ID.get(topic_id, {}).get("level"),
          "average_score": round(float(average or 0), 1), "learners": int(count)}
         for topic_id, average, count in grammar_rows), key=lambda row: row["average_score"])[:10]

    kind_rows = (await session.execute(
        select(TestAnswer.kind, func.count(TestAnswer.id), func.sum(TestAnswer.is_correct.cast(Integer)))
        .group_by(TestAnswer.kind))).all()
    question_types = sorted(
        ({"kind": kind, "answers": int(total), "wrong": int(total) - int(right or 0),
          "accuracy": round(int(right or 0) / int(total) * 100, 1) if total else 0.0}
         for kind, total, right in kind_rows if total), key=lambda row: row["accuracy"])

    band_rows = (await session.execute(
        select(TestResult.skill, func.avg(TestResult.band_estimate), func.count(TestResult.id))
        .where(TestResult.band_estimate.is_not(None)).group_by(TestResult.skill))).all()
    average_bands = {skill: {"band": round(float(band), 2), "count": int(count)} for skill, band, count in band_rows}
    writing_avg, writing_count = (await session.execute(
        select(func.avg(WritingSubmission.band_estimate), func.count(WritingSubmission.id))
        .where(WritingSubmission.band_estimate.is_not(None)))).one()
    if writing_count:
        average_bands["writing"] = {"band": round(float(writing_avg), 2), "count": int(writing_count)}
    mock_bands = [float(row.result["overall_band"]) for row in (await session.scalars(
        select(MockAttempt).where(MockAttempt.stage == "done"))).all() if row.result]
    if mock_bands:
        average_bands["mock_overall"] = {"band": round(sum(mock_bands) / len(mock_bands), 2), "count": len(mock_bands)}

    lessons = (await session.scalars(select(GrammarSharedLesson))).all()
    v3 = sum(1 for lesson in lessons if (lesson.payload or {}).get("teaching_version") == 3)

    return {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "active_users": {"day": active_within(1), "week": active_within(7), "month": active_within(30)},
        "total_users": len(users),
        "registrations": [{"date": day, "count": registrations[day]} for day in days],
        "activity": [{"date": day, **per_day[day]} for day in days],
        "missed_grammar_topics": missed_topics,
        "question_types": question_types,
        "average_bands": average_bands,
        "cache": {"grammar": {"cached": len(lessons), "v3": v3, "total": len(TOPICS)},
                  "test_pool": await test_pool.coverage(session)},
        "learners": learners,
    }


@router.get("/users.xlsx", summary="Foydalanuvchilar jadvali (Excel): daraja, ism, telefon")
async def users_xlsx(_admin: User = Depends(require_admin), session: AsyncSession = Depends(get_session)):
    import openpyxl  # local import: only the admin export needs it

    rows = (await session.execute(select(User.level, User.name, User.phone).order_by(User.created_at, User.id))).all()
    workbook = openpyxl.Workbook()
    sheet = workbook.active
    sheet.title = "Foydalanuvchilar"
    sheet.append(["Daraja", "Ism", "Telefon"])
    for level, name, phone in rows:
        sheet.append([level or "", name or "", phone or ""])
    for column, width in zip("ABC", (12, 32, 18)):
        sheet.column_dimensions[column].width = width
    buffer = BytesIO()
    workbook.save(buffer)
    return Response(
        content=buffer.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="selfeng-foydalanuvchilar.xlsx"'},
    )
