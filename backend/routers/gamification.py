"""XP, weekly league, daily quests, the mistake notebook and the 60-second word game."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import GameScore, User
from services.mistakes import answer_mistake, notebook
from services.quests import daily_quests
from services.study_clock import study_day
from services.xp import award, league, xp_summary

router = APIRouter(prefix="/api", tags=["gamification"])

GAME = 'sixty'
POINTS_PER_HIT = 10
MAX_MULTIPLIER = 5
MAX_HITS = 150


class MistakeAnswer(BaseModel):
    answer: Any = None
    attempt: str = Field(..., min_length=8, max_length=64)


class GameResult(BaseModel):
    session: str = Field(..., min_length=8, max_length=64)
    score: int = Field(..., ge=0)
    correct: int = Field(..., ge=0, le=MAX_HITS)
    wrong: int = Field(..., ge=0, le=MAX_HITS)
    best_combo: int = Field(..., ge=0, le=MAX_HITS)

    @model_validator(mode='after')
    def plausible(self) -> 'GameResult':
        if self.best_combo > self.correct or self.score > self.correct * POINTS_PER_HIT * MAX_MULTIPLIER:
            raise ValueError("O‘yin natijasi noto‘g‘ri.")
        return self


@router.get("/xp/summary", summary="XP va daraja")
async def summary(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await xp_summary(session, user)


@router.get("/xp/league", summary="Haftalik liga")
async def weekly_league(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await league(session, user)


@router.get("/xp/quests", summary="Kunlik vazifalar")
async def quests(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await daily_quests(session, user)


@router.get("/mistakes", summary="Xatolar daftari")
async def mistakes(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await notebook(session, user.id)


@router.post("/mistakes/{mistake_id}/answer", summary="Xatoni qayta yechish")
async def mistake_answer(mistake_id: int, body: MistakeAnswer, user: User = Depends(get_current_user),
                         session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    result = await answer_mistake(session, user.id, mistake_id, body.answer, body.attempt)
    if result is None:
        raise HTTPException(404, "Savol topilmadi.")
    return result


async def _game_stats(session: AsyncSession, user_id: int) -> dict[str, Any]:
    best, played = (await session.execute(select(func.max(GameScore.score), func.count(GameScore.id))
                                          .where(GameScore.user_id == user_id, GameScore.game == GAME))).one()
    return {'best_score': int(best or 0), 'games_played': int(played or 0)}


@router.get("/games/sixty", summary="60 soniya o‘yini rekordlari")
async def game_stats(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await _game_stats(session, user.id)


@router.post("/games/sixty", summary="60 soniya o‘yini natijasini saqlash")
async def game_finish(body: GameResult, user: User = Depends(get_current_user),
                      session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    previous = (await _game_stats(session, user.id))['best_score']
    inserted = await session.execute(insert(GameScore).values(
        user_id=user.id, game=GAME, session=body.session, score=body.score, correct=body.correct,
        wrong=body.wrong, best_combo=body.best_combo).on_conflict_do_nothing())
    xp = min(40, body.correct * 2)
    if inserted.rowcount:
        await award(session, user.id, 'game', body.session, xp, study_day())
    else:
        # A retried save: report the original round, never award twice.
        stored = await session.scalar(select(GameScore).where(GameScore.user_id == user.id, GameScore.session == body.session))
        previous = int(await session.scalar(select(func.max(GameScore.score)).where(
            GameScore.user_id == user.id, GameScore.game == GAME, GameScore.id != stored.id)) or 0) if stored else previous
    await session.commit()
    stats = await _game_stats(session, user.id)
    return {**stats, 'xp_awarded': xp, 'record': body.score > previous and body.score > 0, 'previous_best': previous}
