"""Dictation, the paraphrase chain and the collocation game: server-side scoring, keys and XP."""
from __future__ import annotations

import asyncio
import datetime as dt
import random
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base, get_session
from deps import get_current_user
from models import GameScore, User, WordGameRun, XpEvent
from routers import word_games as router
from services import word_games
from services.word_game_content import COLLOCATIONS, CORE_VERBS, DICTATION, OTHER_VERBS, PARAPHRASES


@asynccontextmanager
async def client_for(tmp_path):
    engine = create_async_engine("sqlite+aiosqlite:///" + str(tmp_path / "games.db"))
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with factory() as session:
        session.add_all([User(name="Player"), User(name="Other")])
        await session.commit()
    app = FastAPI()
    app.include_router(router.router)

    async def session_dependency():
        async with factory() as session:
            yield session

    async def current_user(request: Request):
        async with factory() as session:
            return await session.get(User, int(request.headers.get("X-User", "1")))

    app.dependency_overrides[get_session] = session_dependency
    app.dependency_overrides[get_current_user] = current_user
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        try:
            yield client, factory
        finally:
            await engine.dispose()


def test_dictation_diff_separates_spelling_from_wrong_missing_and_extra_words():
    tokens = word_games.dictation_diff("The committee meets on Wednesday.", "the comittee meet in on Wensday")
    assert [(t["expected"], t["given"], t["status"]) for t in tokens] == [
        ("The", "the", "ok"), ("committee", "comittee", "spelling"), ("meets", "meet", "spelling"),
        (None, "in", "extra"), ("on", "on", "ok"), ("Wednesday", "Wensday", "spelling")]
    tokens = word_games.dictation_diff("Tickets are half price.", "Tickets cost price")
    assert [t["status"] for t in tokens] == ["ok", "wrong", "missing", "ok"]


def test_content_banks_are_playable():
    assert len({row[0] for row in DICTATION}) == len(DICTATION) >= word_games.DICTATION_SET
    verbs = set(CORE_VERBS + OTHER_VERBS)
    assert all(accepted[0] in verbs for _, accepted, _ in COLLOCATIONS)
    assert len(PARAPHRASES) >= word_games.GAMES["paraphrase"]["rounds"]
    for item in word_games.build_rounds("collocation", random.Random(4)):
        assert len(set(item["options"])) == word_games.OPTIONS
        assert item["options"][item["answer"]] in item["accept"]
        assert sum(option in item["accept"] for option in item["options"]) == 1
    rounds = word_games.build_rounds("paraphrase", random.Random(5))
    assert [r["mode"] for r in rounds[:3]] == ["choose", "choose", "type"]
    for item in rounds:
        if item["mode"] == "choose":
            assert sum(option in item["accept"] for option in item["options"]) == 1


def test_dictation_keeps_the_sentence_until_checked_and_awards_xp_once_a_day(tmp_path, monkeypatch):
    spoken = []

    async def fake_tts(text, **kwargs):
        spoken.append((text, kwargs["rate"]))
        return b"mp3", "audio/mpeg", False

    monkeypatch.setattr(router.tts, "synthesize", fake_tts)

    async def run():
        async with client_for(tmp_path) as (client, factory):
            items = (await client.get("/api/word-games/dictation")).json()["items"]
            assert len(items) == word_games.DICTATION_SET and set(items[0]) == {"id", "words"}
            audio = await client.get("/api/word-games/dictation/d01/audio?slow=true")
            assert audio.content == b"mp3" and spoken == [(DICTATION[0][1], "-25%")]
            assert (await client.get("/api/word-games/dictation/zz/audio")).status_code == 404
            weak = (await client.post("/api/word-games/dictation/d01/check", json={"text": "the room"})).json()
            assert not weak["passed"] and weak["xp_awarded"] == 0 and weak["missing"] > 0
            text = "The acommodation is available from the beginning of February."
            good = (await client.post("/api/word-games/dictation/d01/check", json={"text": text})).json()
            assert good["passed"] and good["spelling"] == 1 and good["xp_awarded"] == word_games.DICTATION_XP
            assert good["sentence"] == DICTATION[0][1] and good["translation_uz"]
            again = (await client.post("/api/word-games/dictation/d01/check", json={"text": text})).json()
            assert again["xp_awarded"] == 0
            async with factory() as session:
                assert await session.scalar(select(func.sum(XpEvent.amount))) == word_games.DICTATION_XP
    asyncio.run(run())


def test_runs_are_idempotent_and_rescored_on_the_server(tmp_path):
    async def run():
        async with client_for(tmp_path) as (client, factory):
            start = (await client.post("/api/word-games/paraphrase/start", json={"session": "para-0001"})).json()
            assert start["seconds_left"] is None and len(start["items"]) == 12
            assert (await client.post("/api/word-games/paraphrase/start", json={"session": "para-0001"})).json() == start
            assert (await client.post("/api/word-games/collocation/start", json={"session": "para-0001"})).status_code == 409
            items = start["items"]
            picks = [item["accept"][0].upper() if item["mode"] == "type" else item["answer"] for item in items]
            picks[1] = (items[1]["answer"] + 1) % 4
            async with factory() as session:
                row = await session.scalar(select(WordGameRun))
                row.started_at -= dt.timedelta(seconds=60)
                await session.commit()
            result = (await client.post("/api/word-games/paraphrase/para-0001/finish", json={"picks": picks})).json()
            assert result["correct"] == 11 and result["wrong"] == 1 and result["best_combo"] == 10
            assert result["record"] and result["best_score"] == result["score"] and result["xp_awarded"] == 22
            # A tampered resend changes nothing and earns nothing.
            replay = (await client.post("/api/word-games/paraphrase/para-0001/finish",
                                        json={"picks": [i["answer"] if i["mode"] == "choose" else i["accept"][0]
                                                        for i in items]})).json()
            assert replay["correct"] == 11 and replay["games_played"] == 1
            assert (await client.post("/api/word-games/paraphrase/para-0001/finish", json={"picks": []},
                                      headers={"X-User": "2"})).status_code == 404
            assert (await client.get("/api/word-games/paraphrase")).json() == {"best_score": result["score"],
                                                                                 "games_played": 1}
            assert (await client.get("/api/word-games/chess")).status_code == 404
    asyncio.run(run())


def test_timed_game_cuts_impossible_picks_and_caps_daily_xp(tmp_path):
    async def run():
        async with client_for(tmp_path) as (client, factory):
            start = (await client.post("/api/word-games/collocation/start", json={"session": "coll-0001"})).json()
            assert 55 <= start["seconds_left"] <= 60
            perfect = [item["answer"] for item in start["items"]]
            # Finishing at once: 80 instant picks are cut to what fits in the elapsed time.
            quick = (await client.post("/api/word-games/collocation/coll-0001/finish", json={"picks": perfect})).json()
            assert quick["correct"] <= 5
            for index in range(2, 6):
                key = f"coll-000{index}"
                run_ = (await client.post("/api/word-games/collocation/start", json={"session": key})).json()
                async with factory() as session:
                    row = await session.scalar(select(WordGameRun).where(WordGameRun.session == key))
                    row.started_at -= dt.timedelta(seconds=90)
                    await session.commit()
                result = (await client.post(f"/api/word-games/collocation/{key}/finish",
                                            json={"picks": [i["answer"] for i in run_["items"]]})).json()
                assert result["correct"] == 80 and result["score"] <= 80 * 50
            async with factory() as session:
                assert await session.scalar(select(func.count(XpEvent.id)).where(
                    XpEvent.source == "collocation")) == word_games.XP_RUNS_PER_DAY
                assert await session.scalar(select(func.count(GameScore.id))) == 5
    asyncio.run(run())
