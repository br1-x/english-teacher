"""Speaking mock (Parts 1-3), shadowing, picture description and pronunciation hints — STT and AI mocked."""
from __future__ import annotations

import asyncio
import json
import random
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base, get_session
from deps import get_current_user
from models import ShadowingCustomSet, SpeakingMockSession, SpeakingPracticeAttempt, User, XpEvent
from routers import speaking as speaking_router
from routers import speaking_mock as mock_router
from routers import speaking_practice as practice_router
from services import ai_rate_limit, shadowing, speaking, speaking_mock
from services.ollama_client import OllamaError

AUDIO = b"\x1a\x45\xdf\xa3" + b"0" * 4000
ANSWER = "I really enjoy cooking traditional food with my grandmother because it reminds me of my childhood"


def grade_reply():
    return json.dumps({
        "criteria": {"fluency_coherence": {"band": 6.5, "comment_uz": "Ravon."},
                     "lexical_resource": {"band": 6.0, "comment_uz": "Yaxshi."},
                     "grammatical_range_accuracy": {"band": 6.0, "comment_uz": "Oddiy."},
                     "pronunciation": {"band": 6.5, "comment_uz": "taxminiy"}},
        "overall_band": 8.0, "summary_uz": "Yaxshi test.",
        "answers": [{"q": 1, "tip_uz": "Sabab qoʼshing.", "better": "I enjoy it a lot."}, {"q": 99, "tip_uz": "x"}],
        "pronunciation_tips": [{"word": "grandmother", "ipa": "/ˈɡrænmʌðə/", "tip_uz": "d aytilmaydi"}],
    })


@asynccontextmanager
async def client_for(tmp_path, monkeypatch, *, chat=None, transcript=ANSWER, duration=12.0):
    engine = create_async_engine("sqlite+aiosqlite:///" + str(tmp_path / "speaking-extras.db"))
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with factory() as session:
        session.add_all([User(name="Speaker", target_band=7.0), User(name="Other")])
        await session.commit()

    calls = {"stt": 0, "llm": 0, "prompts": []}
    heard = {"text": transcript}

    async def fake_transcribe(path, language=None, words=False):
        calls["stt"] += 1
        assert words is True
        text = heard["text"]
        return {"text": text, "duration": duration, "word_confidence": "word",
                "segments": [{"text": text, "confidence": 0.8, "start": 0, "end": duration}],
                "words": [{"word": w, "confidence": 0.3 if w == "grandmother" else 0.95} for w in text.split()]}

    async def fake_chat(messages, **kwargs):
        calls["llm"] += 1
        calls["prompts"].append(messages[1]["content"])
        if chat is not None:
            return chat(messages[1]["content"])
        return grade_reply()

    monkeypatch.setattr(speaking, "BANK_PATH", tmp_path / "no-bank.json")
    speaking.reload_bank()
    monkeypatch.setattr(speaking_router.stt, "transcribe", fake_transcribe)
    for module in (speaking_router, mock_router, practice_router):
        monkeypatch.setattr(module.ollama, "chat", fake_chat)
    speaking_router._transcripts.clear()
    ai_rate_limit._calls.clear()

    app = FastAPI()
    for module in (speaking_router, mock_router, practice_router):
        app.include_router(module.router)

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
            yield client, factory, calls, heard
        finally:
            await engine.dispose()


def post_audio(client, url, user=1):
    return client.post(url, content=AUDIO, headers={"Content-Type": "audio/webm", "X-User": str(user)})


def test_plan_has_three_parts_and_linked_part3(tmp_path, monkeypatch):
    monkeypatch.setattr(speaking, "BANK_PATH", tmp_path / "no-bank.json")
    speaking.reload_bank()
    plan = speaking_mock.build_plan(random.Random(3))
    parts = [item["part"] for item in plan]
    assert parts == [1] * 5 + [2] + [3] * 4
    assert [item["index"] for item in plan] == list(range(10))
    assert plan[0]["intro"] == speaking_mock.INTRO_PART1 and plan[3]["intro"] == speaking_mock.INTRO_PART1_NEXT
    assert len({item["topic_title"] for item in plan[:5]}) == 2
    card = plan[5]
    assert card["points"] and card["intro"] == speaking_mock.INTRO_PART2
    linked = speaking.questions()[card["question_id"]]["part3_topic"]
    assert all(speaking.questions().get(item["question_id"], {}).get("topic") in (linked, None) for item in plan[6:])
    assert [item["adaptive"] for item in plan[6:]] == [False, True, False, True]


def test_speaking_attempt_stores_unclear_words_with_tips(tmp_path, monkeypatch):
    def chat(prompt):
        assert "grandmother" in prompt and "pronunciation_tips" in prompt
        data = json.loads(grade_reply())
        data.update(corrections=[], sample_answer="x", useful_phrases=[])
        return json.dumps(data)

    async def run():
        async with client_for(tmp_path, monkeypatch, chat=chat) as (client, factory, calls, heard):
            response = await post_audio(client, "/api/speaking/attempts?question_id=home-1&attempt=attempt-pron-1")
            assert response.status_code == 200, response.text
            pron = response.json()["feedback"]["pronunciation"]
            assert pron["unclear"] == ["grandmother"] and pron["source"] == "word"
            assert pron["tips"]["grandmother"]["ipa"] == "/ˈɡrænmʌðə/"
            assert "pronunciation_tips" not in response.json()["feedback"]
    asyncio.run(run())


def test_full_mock_flow_adapts_part3_resumes_and_grades_once(tmp_path, monkeypatch):
    def chat(prompt):
        if "next Part 3 question" in prompt:
            return '{"question": "Why do you think grandparents pass on cooking skills?"}'
        return grade_reply()

    async def run():
        async with client_for(tmp_path, monkeypatch, chat=chat) as (client, factory, calls, heard):
            state = (await client.post("/api/speaking/mock/start")).json()
            mock_id = state["id"]
            assert state["current"] == 0 and len(state["plan"]) == 10 and "question_id" not in state["plan"][0]
            # Starting again resumes the same mock; another learner cannot see it.
            assert (await client.post("/api/speaking/mock/start")).json()["id"] == mock_id
            assert (await client.get(f"/api/speaking/mock/{mock_id}", headers={"X-User": "2"})).status_code == 404
            assert (await client.post(f"/api/speaking/mock/{mock_id}/finish")).status_code == 409
            assert (await post_audio(client, f"/api/speaking/mock/{mock_id}/answers?index=3")).status_code == 409

            for index in range(10):
                if index == 4:
                    state = (await client.post(f"/api/speaking/mock/{mock_id}/answers/{index}/skip")).json()
                    continue
                state = (await post_audio(client, f"/api/speaking/mock/{mock_id}/answers?index={index}")).json()
                assert state["current"] == index + 1
            # A retried upload for an answered question changes nothing and skips Whisper.
            before = calls["stt"]
            assert (await post_audio(client, f"/api/speaking/mock/{mock_id}/answers?index=2")).json()["current"] == 10
            assert calls["stt"] == before == 9
            assert state["answers"][4]["skipped"] is True
            assert state["plan"][7]["question"] == "Why do you think grandparents pass on cooking skills?"
            assert state["plan"][9]["question"].startswith("Why do you think grandparents")
            assert (await client.get("/api/speaking/mock")).json()["active"]["id"] == mock_id

            done = (await client.post(f"/api/speaking/mock/{mock_id}/finish")).json()
            assert done["status"] == "done" and done["xp_awarded"] == speaking_mock.XP_MOCK
            result = done["result"]
            assert result["overall_band"] == 6.5  # recomputed, not the model's 8.0
            assert result["answers"] == [{"index": 0, "tip_uz": "Sabab qoʼshing.", "better": "I enjoy it a lot."}]
            assert result["pronunciation"]["unclear"] == ["grandmother"]
            assert result["signals"]["skipped"] == 1 and result["signals"]["answered"] == 9
            grade_prompt = calls["prompts"][-1]
            assert "A5: (no answer)" in grade_prompt and "== Part 3 (Discussion) ==" in grade_prompt

            again = (await client.post(f"/api/speaking/mock/{mock_id}/finish")).json()
            assert again["xp_awarded"] == 0 and again["result"] == result
            overview = (await client.get("/api/speaking/mock")).json()
            assert overview["active"] is None and overview["history"][0]["overall_band"] == 6.5
            async with factory() as session:
                assert await session.scalar(select(func.sum(XpEvent.amount)).where(XpEvent.source == "speaking")) == 60
    asyncio.run(run())


def test_follow_up_failure_keeps_the_bank_question_and_bad_grade_can_be_retried(tmp_path, monkeypatch):
    grades = iter(["not json", grade_reply()])

    def chat(prompt):
        if "next Part 3 question" in prompt:
            raise OllamaError("down")
        return next(grades)

    async def run():
        async with client_for(tmp_path, monkeypatch, chat=chat) as (client, factory, calls, heard):
            state = (await client.post("/api/speaking/mock/start")).json()
            planned = [item["question"] for item in state["plan"]]
            for index in range(10):
                state = (await post_audio(client, f"/api/speaking/mock/{state['id']}/answers?index={index}")).json()
            assert [item["question"] for item in state["plan"]] == planned
            assert (await client.post(f"/api/speaking/mock/{state['id']}/finish")).status_code == 502
            assert (await client.post(f"/api/speaking/mock/{state['id']}/finish")).json()["status"] == "done"
    asyncio.run(run())


def test_abandoned_mock_starts_fresh(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory, calls, heard):
            first = (await client.post("/api/speaking/mock/start")).json()["id"]
            assert (await client.post(f"/api/speaking/mock/{first}/abandon")).json()["status"] == "abandoned"
            assert (await client.post("/api/speaking/mock/start")).json()["id"] != first
            async with factory() as session:
                assert await session.scalar(select(func.count(SpeakingMockSession.id))) == 2
    asyncio.run(run())


def test_shadowing_scores_words_awards_xp_once_per_day_and_is_idempotent(tmp_path, monkeypatch):
    sentence = shadowing.sentence_index()["a2-daily:2"]  # We often go to the park on Sunday afternoons.

    async def run():
        async with client_for(tmp_path, monkeypatch, transcript="We often go to park on Sunday afternoons") as (client, factory, calls, heard):
            url = "/api/speaking/shadowing/attempts?set=a2-daily&index=2&attempt="
            first = (await post_audio(client, url + "shadow-0001")).json()
            assert first["sentence"] == sentence and first["missed"] == ["the"]
            assert first["accuracy"] == 89 and first["xp_awarded"] == shadowing.XP_PER_SENTENCE
            assert (await post_audio(client, url + "shadow-0001")).json()["xp_awarded"] == 0
            assert (await post_audio(client, url + "shadow-0002")).json()["xp_awarded"] == 0  # same sentence, same day
            heard["text"] = "something else entirely"
            assert (await post_audio(client, url + "shadow-0003")).json()["accuracy"] == 0
            assert calls["stt"] == 3 and calls["llm"] == 0
            sets = (await client.get("/api/speaking/shadowing")).json()
            daily = next(s for s in sets["sets"] if s["id"] == "a2-daily")
            assert daily["sentences"][2]["best"] == 89 and daily["sentences"][0]["best"] is None
            other = (await client.get("/api/speaking/shadowing", headers={"X-User": "2"})).json()
            assert next(s for s in other["sets"] if s["id"] == "a2-daily")["sentences"][2]["best"] is None
            assert (await post_audio(client, "/api/speaking/shadowing/attempts?set=nope&index=0&attempt=shadow-0009")).status_code == 404
    asyncio.run(run())


CUSTOM_REPLY = json.dumps({"title": "Freight rate talks", "sentences": [
    "Could you give us a better rate if we commit to ten loads a month?",
    "Our budget for this route is around two thousand dollars.",
    "What is included in the price, apart from transport?",
    "We need the goods to arrive in Tashkent by Friday.",
    "I am afraid that rate is higher than we expected.",
    "Can you confirm the pickup time in writing?",
    "Can you confirm the pickup time in writing?",
    "Bad <b>html</b> sentence that should be dropped here.",
    42,
    "Let us agree on the terms and sign the contract tomorrow",
]})


def test_parse_custom_keeps_clean_unique_sentences():
    parsed = shadowing.parse_custom(CUSTOM_REPLY)
    assert parsed["title"] == "Freight rate talks" and len(parsed["sentences"]) == 7
    assert parsed["sentences"][-1].endswith("tomorrow.")
    assert shadowing.parse_custom('{"sentences": ["Too few.", "Only two here."]}') is None
    assert shadowing.parse_custom("not json") is None
    assert shadowing.parse_custom_id("u12") == 12 and shadowing.parse_custom_id("a2-daily") is None
    assert shadowing.parse_custom_id("u0") is None


def test_custom_shadowing_topic_is_private_and_practisable(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch, chat=lambda prompt: CUSTOM_REPLY,
                              transcript="Our budget for this route is around two thousand dollars") as (client, factory, calls, heard):
            made = await client.post("/api/speaking/shadowing/custom",
                                     json={"topic": "  Negotiation with   logistics broker ", "level": "B2"})
            assert made.status_code == 200
            data = made.json()
            assert data["title"] == "Negotiation with logistics broker" and data["custom"] and data["level"] == "B2"
            assert len(data["sentences"]) == 7 and "logistics broker" in calls["prompts"][0]
            set_id = data["id"]
            listed = (await client.get("/api/speaking/shadowing")).json()
            assert [s["id"] for s in listed["custom"]] == [set_id]
            assert (await client.get("/api/speaking/shadowing", headers={"X-User": "2"})).json()["custom"] == []
            url = f"/api/speaking/shadowing/attempts?set={set_id}&index=1&attempt="
            scored = (await post_audio(client, url + "custom-0001")).json()
            assert scored["accuracy"] == 100 and scored["xp_awarded"] == shadowing.XP_PER_SENTENCE
            assert (await post_audio(client, url + "custom-0002", user=2)).status_code == 404
            assert (await post_audio(client, f"/api/speaking/shadowing/attempts?set={set_id}&index=9&attempt=custom-0003")).status_code == 404
            listed = (await client.get("/api/speaking/shadowing")).json()
            assert listed["custom"][0]["sentences"][1]["best"] == 100
            assert (await client.post("/api/speaking/shadowing/custom", json={"topic": "x", "level": "B2"})).status_code == 422
            assert (await client.post("/api/speaking/shadowing/custom", json={"topic": "Shopping", "level": "Z9"})).status_code == 422
            assert (await client.delete(f"/api/speaking/shadowing/custom/{set_id}", headers={"X-User": "2"})).status_code == 404
            assert (await client.delete(f"/api/speaking/shadowing/custom/{set_id}")).json() == {"ok": True}
            async with factory() as session:
                assert await session.scalar(select(func.count(ShadowingCustomSet.id))) == 0
    asyncio.run(run())


def test_custom_shadowing_daily_limit_and_ai_failure(tmp_path, monkeypatch):
    monkeypatch.setattr(shadowing, "CUSTOM_PER_DAY", 1)

    async def run():
        replies = iter(["nonsense", "still nonsense", CUSTOM_REPLY])
        async with client_for(tmp_path, monkeypatch, chat=lambda prompt: next(replies)) as (client, factory, calls, heard):
            body = {"topic": "Airport check-in", "level": "A2"}
            assert (await client.post("/api/speaking/shadowing/custom", json=body)).status_code == 502
            assert (await client.post("/api/speaking/shadowing/custom", json=body)).status_code == 200
            assert (await client.post("/api/speaking/shadowing/custom", json=body)).status_code == 429
            assert calls["llm"] == 3
    asyncio.run(run())


def test_picture_description_matches_words_and_survives_ai_failure(tmp_path, monkeypatch):
    replies = iter([json.dumps({"feedback_uz": "Yaxshi tasvir.", "good_words": ["winding"],
                                "suggestions": [{"word": "fountain", "example": "There is a fountain."}],
                                "model_answer": "In this picture..."}), OllamaError("down")])

    def chat(prompt):
        assert "A sunny park" in prompt
        reply = next(replies)
        if isinstance(reply, Exception):
            raise reply
        return reply

    said = "In the park a woman is reading on a bench and a boy runs after a football on the grass"

    async def run():
        async with client_for(tmp_path, monkeypatch, chat=chat, transcript=said) as (client, factory, calls, heard):
            listed = (await client.get("/api/speaking/pictures")).json()["pictures"]
            assert listed[0]["image"] == "/vocab-images/park.jpg" and "words" not in listed[0]
            result = (await post_audio(client, "/api/speaking/pictures/park/attempts?attempt=picture-0001")).json()
            assert set(result["used"]) == {"bench", "reading", "football", "grass"}
            assert "fountain" in result["missed"] and result["feedback"]["suggestions"][0]["word"] == "fountain"
            assert result["xp_awarded"] == 10
            offline = (await post_audio(client, "/api/speaking/pictures/park/attempts?attempt=picture-0002")).json()
            assert offline["feedback"] is None and offline["used"] == result["used"] and offline["xp_awarded"] == 0
            assert (await client.get("/api/speaking/pictures")).json()["pictures"][0]["attempts"] == 2
            async with factory() as session:
                assert await session.scalar(select(func.count(SpeakingPracticeAttempt.id))) == 2
            assert (await post_audio(client, "/api/speaking/pictures/moon/attempts?attempt=picture-0003")).status_code == 404
    asyncio.run(run())
