"""Picture ↔ word game: records and XP, stored in game_scores next to the 60-second game."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import GameScore, User
from routers.gamification import GameResult
from services.study_clock import study_day
from services.xp import award

router = APIRouter(prefix="/api/games", tags=["gamification"])

GAME = "pictures"
MAX_XP = 40


async def _stats(session: AsyncSession, user_id: int, exclude_id: int | None = None) -> dict[str, Any]:
    query = select(func.max(GameScore.score), func.count(GameScore.id)).where(
        GameScore.user_id == user_id, GameScore.game == GAME)
    if exclude_id is not None:
        query = query.where(GameScore.id != exclude_id)
    best, played = (await session.execute(query)).one()
    return {"best_score": int(best or 0), "games_played": int(played or 0)}


@router.get("/pictures", summary="Rasm ↔ soʼz oʼyini rekordlari")
async def picture_stats(user: User = Depends(get_current_user),
                        session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await _stats(session, user.id)


@router.post("/pictures", summary="Rasm ↔ soʼz oʼyini natijasini saqlash")
async def picture_finish(body: GameResult, user: User = Depends(get_current_user),
                         session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    previous = (await _stats(session, user.id))["best_score"]
    inserted = await session.execute(insert(GameScore).values(
        user_id=user.id, game=GAME, session=body.session, score=body.score, correct=body.correct,
        wrong=body.wrong, best_combo=body.best_combo).on_conflict_do_nothing())
    xp = min(MAX_XP, body.correct * 2)
    if inserted.rowcount:
        await award(session, user.id, "game", body.session, xp, study_day())
    else:
        # A retried save reports the original round and never awards twice.
        stored = await session.scalar(select(GameScore).where(
            GameScore.user_id == user.id, GameScore.session == body.session))
        if stored is not None:
            previous = (await _stats(session, user.id, exclude_id=stored.id))["best_score"]
    await session.commit()
    stats = await _stats(session, user.id)
    return {**stats, "xp_awarded": xp, "record": body.score > previous and body.score > 0, "previous_best": previous}
