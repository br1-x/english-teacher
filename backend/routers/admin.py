"""Admin panel API — faqat is_admin=True yoki ADMIN_EMAILS ro'yxatidagi foydalanuvchilar."""
from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import require_admin
from models import (
    GrammarSharedLesson,
    GrammarProgress,
    LearningAttempt,
    User,
    WritingSubmission,
)
from services.grammar_course import TOPICS
from services import test_pool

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
