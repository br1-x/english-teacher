"""Speaking Part 1: upload limits, mocked STT + AI grading, idempotent retries and per-learner scoping."""
from __future__ import annotations

import asyncio
import json
from contextlib import asynccontextmanager

import httpx
import pytest
from fastapi import FastAPI, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base, get_session
from deps import get_current_user
from models import SpeakingAttempt, User, XpEvent
from routers import speaking as router
from services import ai_rate_limit, speaking

AUDIO = b"\x1a\x45\xdf\xa3" + b"0" * 4000
TRANSCRIPT = "I live in an apartment in Tashkent with my family. It is near my university, so it is very convenient."


def model_reply(**overrides):
    data = {
        "criteria": {
            "fluency_coherence": {"band": 6.5, "comment_uz": "Ravon gapirdingiz."},
            "lexical_resource": {"band": "6", "comment_uz": "convenient — yaxshi soʼz."},
            "grammatical_range_accuracy": {"band": 6.0, "comment_uz": "Oddiy gaplar."},
            "pronunciation": {"band": 7.0, "comment_uz": "taxminiy: aniq eshitildi."},
        },
        "overall_band": 9.0,
        "summary_uz": "Yaxshi javob.",
        "corrections": [{"original": "with my family", "improved": "together with my family", "why_uz": "Tabiiyroq."},
                        {"original": "same", "improved": "same"}],
        "sample_answer": "I live in a cosy flat in the centre of Tashkent.",
        "useful_phrases": ["to be close to", "a stone's throw from"],
    }
    data.update(overrides)
    return "Here you go:\n" + json.dumps(data)


@asynccontextmanager
async def client_for(tmp_path, monkeypatch, *, reply=None, transcript=TRANSCRIPT, duration=12.0):
    engine = create_async_engine("sqlite+aiosqlite:///" + str(tmp_path / "speaking.db"))
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with factory() as session:
        session.add_all([User(name="Speaker", target_band=7.0), User(name="Other")])
        await session.commit()

    calls = {"stt": 0, "llm": 0}

    async def fake_transcribe(path, language=None):
        calls["stt"] += 1
        assert language == "en"
        return {"text": transcript, "duration": duration,
                "segments": [{"text": transcript, "confidence": 0.82, "start": 0, "end": duration}]}

    async def fake_chat(messages, **kwargs):
        calls["llm"] += 1
        assert "Examiner question" in messages[1]["content"]
        return reply() if callable(reply) else (reply or model_reply())

    monkeypatch.setattr(router.stt, "transcribe", fake_transcribe)
    monkeypatch.setattr(router.ollama, "chat", fake_chat)
    router._transcripts.clear()
    ai_rate_limit._calls.clear()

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
            yield client, factory, calls
        finally:
            await engine.dispose()


def upload(client, attempt="attempt-0001", question="home-1", body=AUDIO, user=1, content_type="audio/webm;codecs=opus"):
    return client.post(f"/api/speaking/attempts?question_id={question}&attempt={attempt}", content=body,
                       headers={"Content-Type": content_type, "X-User": str(user)})


def test_feedback_validation_recomputes_overall_and_drops_empty_corrections():
    parsed = speaking.parse_feedback(model_reply())
    assert parsed is not None
    assert parsed["criteria"]["lexical_resource"]["band"] == 6.0
    assert parsed["overall_band"] == 6.5  # (6.5+6+6+7)/4 = 6.375 -> 6.5, not the model's 9.0
    assert [c["original"] for c in parsed["corrections"]] == ["with my family"]
    assert "taxminiy" in parsed["criteria_labels"]["pronunciation"].lower()
    broken = json.loads(model_reply().split("\n", 1)[1])
    del broken["criteria"]["pronunciation"]
    assert speaking.validate_feedback(broken) is None


def test_question_bank_never_repeats_the_last_question():
    assert len(speaking.QUESTIONS) >= 40
    for _ in range(30):
        picked = speaking.pick_question("home", exclude="home-1")
        assert picked["topic"] == "home" and picked["id"] != "home-1"


def test_attempt_is_transcribed_graded_stored_and_retry_is_idempotent(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory, calls):
            first = await upload(client)
            assert first.status_code == 200, first.text
            data = first.json()
            assert data["transcript"] == TRANSCRIPT and data["question"] == speaking.QUESTIONS["home-1"]["question"]
            assert data["bands"] == {"fluency_coherence": 6.5, "lexical_resource": 6.0,
                                     "grammatical_range_accuracy": 6.0, "pronunciation": 7.0}
            assert data["overall_band"] == 6.5 and data["xp_awarded"] == speaking.XP_PER_ATTEMPT
            assert data["feedback"]["signals"]["words"] == len(TRANSCRIPT.split())
            again = await upload(client)
            assert again.json()["id"] == data["id"] and again.json()["xp_awarded"] == 0
            assert calls == {"stt": 1, "llm": 1}
            async with factory() as session:
                assert await session.scalar(select(func.count(SpeakingAttempt.id))) == 1
                assert await session.scalar(select(func.sum(XpEvent.amount)).where(XpEvent.source == "speaking")) == 15
            # History and detail are private to the learner.
            assert len((await client.get("/api/speaking/attempts", headers={"X-User": "1"})).json()["attempts"]) == 1
            assert (await client.get("/api/speaking/attempts", headers={"X-User": "2"})).json()["attempts"] == []
            assert (await client.get(f"/api/speaking/attempts/{data['id']}", headers={"X-User": "2"})).status_code == 404
            assert (await client.get(f"/api/speaking/attempts/{data['id']}", headers={"X-User": "1"})).json()["feedback"]
    asyncio.run(run())


def test_failed_ai_step_keeps_the_transcript_for_the_retry(tmp_path, monkeypatch):
    replies = iter(["no json here", model_reply()])

    async def run():
        async with client_for(tmp_path, monkeypatch, reply=lambda: next(replies)) as (client, factory, calls):
            failed = await upload(client)
            assert failed.status_code == 502
            retried = await upload(client)
            assert retried.status_code == 200
            assert calls == {"stt": 1, "llm": 2}
    asyncio.run(run())


@pytest.mark.parametrize("body,content_type,status", [
    (b"0" * (speaking.MAX_UPLOAD_BYTES + 1), "audio/webm", 413),
    (b"0" * 100, "audio/webm", 422),
    (AUDIO, "text/plain", 415),
])
def test_bad_uploads_are_refused_before_the_ai(tmp_path, monkeypatch, body, content_type, status):
    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory, calls):
            response = await upload(client, body=body, content_type=content_type)
            assert response.status_code == status
            assert calls["llm"] == 0
    asyncio.run(run())


@pytest.mark.parametrize("transcript,duration,status", [("Yes.", 3.0, 422), (TRANSCRIPT, 1.0, 422), (TRANSCRIPT, 200.0, 413)])
def test_silent_short_or_long_recordings_are_refused(tmp_path, monkeypatch, transcript, duration, status):
    async def run():
        async with client_for(tmp_path, monkeypatch, transcript=transcript, duration=duration) as (client, factory, calls):
            response = await upload(client)
            assert response.status_code == status
            assert calls["llm"] == 0
    asyncio.run(run())


def test_unknown_question_and_rate_limit(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory, calls):
            assert (await upload(client, question="nope-1")).status_code == 404
            monkeypatch.setattr(ai_rate_limit, "_MAX_CALLS", 1)
            assert (await upload(client, attempt="attempt-a")).status_code == 200
            assert (await upload(client, attempt="attempt-b")).status_code == 429
    asyncio.run(run())


def test_topics_endpoint_lists_questions(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory, calls):
            data = (await client.get("/api/speaking/topics")).json()
            assert data["max_seconds"] == speaking.MAX_RECORD_SECONDS
            assert all(topic["questions"] for topic in data["topics"])
            question = (await client.get("/api/speaking/question?topic=food&exclude=food-1")).json()
            assert question["topic"] == "food" and question["id"] != "food-1"
    asyncio.run(run())
