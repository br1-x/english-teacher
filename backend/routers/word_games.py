"""/api/word-games — dictation, the paraphrase chain and the 60-second collocation game."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import User, WordGameRun
from services import tts, word_games
from services.study_clock import study_day
from services.xp import award

router = APIRouter(prefix="/api/word-games", tags=["word-games"])


class DictationAnswer(BaseModel):
    text: str = Field("", max_length=400)


class RunStart(BaseModel):
    session: str = Field(..., min_length=8, max_length=64)


class RunFinish(BaseModel):
    picks: list[int | str | None] = Field(default_factory=list, max_length=200)


def _game_or_404(game: str) -> str:
    if game not in word_games.GAMES:
        raise HTTPException(404, "Bunday oʼyin yoʼq.")
    return game


@router.get("/dictation", summary="Diktant uchun gaplar (matnsiz)")
async def dictation_set() -> dict[str, Any]:
    return {"items": word_games.dictation_set()}


@router.get("/dictation/{item_id}/audio", summary="Diktant gapining ovozi")
async def dictation_audio(item_id: str, slow: bool = False) -> Response:
    _, sentence, _ = word_games.dictation_item(item_id)
    try:
        audio, media_type, _ = await tts.synthesize(sentence, lang="en", rate="-25%" if slow else "-5%")
    except tts.TTSError as exc:
        raise HTTPException(503, str(exc)) from exc
    return Response(content=audio, media_type=media_type, headers={"Cache-Control": "private, max-age=86400"})


@router.post("/dictation/{item_id}/check", summary="Diktantni tekshirish")
async def dictation_check(item_id: str, body: DictationAnswer, user: User = Depends(get_current_user),
                          session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    result = word_games.dictation_result(item_id, body.text)
    xp = 0
    if result["passed"]:
        day = study_day()
        if await award(session, user.id, "dictation", f"{item_id}:{day.isoformat()}", word_games.DICTATION_XP, day):
            xp = word_games.DICTATION_XP
        await session.commit()
    return {**result, "xp_awarded": xp}


def _public_run(run: WordGameRun) -> dict[str, Any]:
    return {"session": run.session, "game": run.game, "items": run.items, "seconds_left": word_games.seconds_left(run),
            "result": run.result}


@router.get("/{game}", summary="Oʼyin rekordlari")
async def game_stats(game: str, user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await word_games.stats(session, user.id, _game_or_404(game))


@router.post("/{game}/start", summary="Yangi oʼyin raundlari")
async def game_start(game: str, body: RunStart, user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    run = await word_games.start(session, user, _game_or_404(game), body.session)
    return _public_run(run)


@router.post("/{game}/{key}/finish", summary="Oʼyin natijasini serverda hisoblash")
async def game_finish(game: str, key: str, body: RunFinish, user: User = Depends(get_current_user),
                      session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    run = await session.scalar(select(WordGameRun).where(
        WordGameRun.user_id == user.id, WordGameRun.session == key, WordGameRun.game == _game_or_404(game)))
    if run is None:
        raise HTTPException(404, "Oʼyin topilmadi.")
    result = await word_games.finish(session, user, run, body.picks)
    return {**result, **await word_games.stats(session, user.id, game)}
