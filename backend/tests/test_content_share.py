"""Stored AI-corrected Writing versions, the picture game records and the exam countdown date."""
from __future__ import annotations

import asyncio
import datetime as dt
import json

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from crud import save_writing_submission
from database import Base
from models import GameScore, User
from routers import onboarding, picture_game, writing as writing_router
from routers.gamification import GameResult
from schemas import ExamDateUpdate

ESSAY = ("Some people think that public transport should be free. I agree with this idea because it help "
         "poor people and reduce traffic in big city. However the government must pay for it.") * 2


async def scenario(callback):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    try:
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            me = User(name="Learner", target_band=7.0)
            session.add(me)
            await session.commit()
            await callback(session, me)
    finally:
        await engine.dispose()


def test_improved_version_is_stored_and_reused_until_refresh(monkeypatch):
    calls = []

    async def fake_chat(system, prompt, temperature):
        calls.append(prompt)
        return json.dumps({"improved": ESSAY.replace("it help", "it helps") + (" Indeed." * len(calls)),
                           "changes": [{"from": "it help", "to": "it helps", "why_uz": "-s qoʼshiladi."}]})
    monkeypatch.setattr(writing_router, "_chat", fake_chat)

    async def check(session, me):
        row = await save_writing_submission(session, user_id=me.id, body=ESSAY, prompt="Free transport.", band_estimate=6.0)
        listed = await writing_router.writing_submissions(limit=20, user=me, session=session)
        assert listed[0].has_improved is False
        first = await writing_router.writing_improve(row.id, user=me, session=session)
        second = await writing_router.writing_improve(row.id, user=me, session=session)
        assert len(calls) == 1 and second.improved == first.improved
        detail = await writing_router.writing_submission(row.id, user=me, session=session)
        assert detail.improved is not None and detail.improved.changes[0].to == "it helps"
        assert (await writing_router.writing_submissions(limit=20, user=me, session=session))[0].has_improved
        fresh = await writing_router.writing_improve(row.id, refresh=True, user=me, session=session)
        assert len(calls) == 2 and fresh.improved != first.improved
    asyncio.run(scenario(check))


def test_picture_game_record_and_idempotent_save():
    async def check(session, me):
        result = GameResult(session="pictures-0001", score=120, correct=8, wrong=1, best_combo=6)
        saved = await picture_game.picture_finish(result, user=me, session=session)
        assert saved["record"] and saved["xp_awarded"] == 16 and saved["games_played"] == 1
        again = await picture_game.picture_finish(result, user=me, session=session)
        assert again["games_played"] == 1 and again["record"]
        lower = await picture_game.picture_finish(GameResult(session="pictures-0002", score=50, correct=5, wrong=0,
                                                             best_combo=5), user=me, session=session)
        assert not lower["record"] and lower["best_score"] == 120
        games = set((await session.scalars(select(GameScore.game))).all())
        assert games == {"pictures"}
        assert await session.scalar(select(func.count(GameScore.id))) == 2
    asyncio.run(scenario(check))


def test_exam_date_from_countdown_keeps_goal_days_in_step():
    async def check(session, me):
        exam = dt.date.today() + dt.timedelta(days=29)
        status = await onboarding.update_exam_date(ExamDateUpdate(exam_date=exam), user=me, session=session)
        assert status.exam_date == exam.isoformat() and status.days_until_exam == 30
        assert me.goal_days == 30
    asyncio.run(scenario(check))
