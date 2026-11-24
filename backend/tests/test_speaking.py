"""Speaking Parts 1-3: upload limits, mocked STT + AI grading, idempotent retries and per-learner scoping."""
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

    async def fake_transcribe(path, language=None, words=False):
        calls["stt"] += 1
        assert language == "en"
        return {"text": transcript, "duration": duration,
                "segments": [{"text": transcript, "confidence": 0.82, "start": 0, "end": duration}]}

    async def fake_chat(messages, **kwargs):
        calls["llm"] += 1
        assert "Examiner question" in messages[1]["content"]
        return reply() if callable(reply) else (reply or model_reply())

    monkeypatch.setattr(speaking, "BANK_PATH", tmp_path / "no-bank.json")
    speaking.reload_bank()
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


def test_question_bank_never_repeats_the_last_question(tmp_path, monkeypatch):
    monkeypatch.setattr(speaking, "BANK_PATH", tmp_path / "no-bank.json")
    speaking.reload_bank()
    assert len(speaking.questions()) >= 40
    for _ in range(30):
        picked = speaking.pick_question("home", exclude="home-1")
        assert picked["topic"] == "home" and picked["id"] != "home-1"


def test_attempt_is_transcribed_graded_stored_and_retry_is_idempotent(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory, calls):
            first = await upload(client)
            assert first.status_code == 200, first.text
            data = first.json()
            assert data["transcript"] == TRANSCRIPT and data["question"] == speaking.questions()["home-1"]["question"]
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


SOURCE = {
    1: {"part": 1, "topics": [
        {"id": "how to", "name": "INSTRUCTIONS: how to practice", "questions": [{"text": ["Step 1"], "answers": ["x"]}]},
        {"id": "shoes", "name": "Shoes (September 2026 - April 2027)", "questions": [
            {"text": ["Do you like buying shoes?", "How often do you buy shoes?"], "answers": ["SECRET"], "ideas": ["SECRET"]},
            {"text": ["What shoes do you wear most? (added on 24 June)"], "answers": ["SECRET"]}]},
        {"id": "keys", "name": "Keys (January - August 2026) may not be in use", "questions": [
            {"text": ["Do you often lose your keys?"]}]}]},
    2: {"part": 2, "topics": [
        {"id": "city", "name": "City you want to visit again (September 2026 - April 2027)", "answers": ["SECRET"],
         "card": ["Describe a city you&#x27;ve been to and want to visit again", "You should say:", "what city it was",
                  "when you went there", "why you liked it", "Part 3 for this cue card is 'Cities'"]}]},
    3: {"part": 3, "topics": [
        {"id": "Cities", "name": "Cities (Predicted & Reported:  September 2026 - April 2027)", "questions": [
            {"text": ["Why do people move to cities?"], "answers": ["SECRET"]},
            {"text": ["Is city life better than country life?"]}]}]},
}


def write_bank(tmp_path, monkeypatch):
    import importlib.util
    spec = importlib.util.spec_from_file_location("import_speaking_bank", "scripts/import_speaking_bank.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    bank = module.build(SOURCE[1], SOURCE[2], SOURCE[3])
    path = tmp_path / "speaking" / "bank.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(bank), encoding="utf-8")
    monkeypatch.setattr(speaking, "BANK_PATH", path)
    speaking.reload_bank()
    return bank


def test_importer_keeps_questions_only_and_links_part2_to_part3(tmp_path, monkeypatch):
    bank = write_bank(tmp_path, monkeypatch)
    assert "SECRET" not in json.dumps(bank) and "INSTRUCTIONS" not in json.dumps(bank)
    shoes, keys = bank["parts"]["1"]
    assert shoes["title"] == "Shoes" and shoes["current"] and shoes["in_use"]
    assert shoes["questions"][0] == {"id": shoes["id"] + "-1", "question": "Do you like buying shoes?",
                                     "also": ["How often do you buy shoes?"]}
    assert shoes["questions"][1]["question"] == "What shoes do you wear most?"
    assert keys["title"] == "Keys" and not keys["current"] and not keys["in_use"]
    card = bank["parts"]["2"][0]["questions"][0]
    assert card["question"] == "Describe a city you've been to and want to visit again"
    assert card["points"] == ["what city it was", "when you went there", "why you liked it"]
    assert card["part3_topic"] == bank["parts"]["3"][0]["id"] and card["id"].startswith("p2-")
    assert all(len(q["id"]) <= 32 for p in bank["parts"].values() for t in p for q in t["questions"])


def test_parts_2_and_3_are_graded_with_their_own_limits(tmp_path, monkeypatch):
    long_answer = " ".join([TRANSCRIPT] * 4)

    async def run():
        async with client_for(tmp_path, monkeypatch, transcript=long_answer, duration=110.0) as (client, factory, calls):
            bank = write_bank(tmp_path, monkeypatch)
            listed = (await client.get("/api/speaking/topics?part=2")).json()
            assert listed["rules"]["prep_seconds"] == 60 and listed["max_seconds"] == 120
            assert [p["part"] for p in listed["parts"]] == [1, 2, 3]
            card = (await client.get("/api/speaking/question?part=2")).json()
            assert card["part"] == 2 and card["points"] and card["part3_topic"] == bank["parts"]["3"][0]["id"]
            response = await upload(client, question=card["id"])
            assert response.status_code == 200, response.text
            data = response.json()
            assert data["part"] == 2 and data["points"] == card["points"] and data["xp_awarded"] == 25
            follow = (await client.get(f"/api/speaking/question?part=3&topic={card['part3_topic']}")).json()
            assert follow["part"] == 3 and follow["topic"] == card["part3_topic"]
            # 110 seconds is fine for Part 2 but far too long for Part 1.
            part1 = bank["parts"]["1"][0]["questions"][0]["id"]
            assert (await upload(client, question=part1, attempt="attempt-p1")).status_code == 413
            # Older built-in ids still resolve while the imported bank is active.
            assert (await upload(client, question="home-1", attempt="attempt-old")).status_code == 413
    asyncio.run(run())


def test_short_part2_answer_is_refused(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch, duration=30.0) as (client, factory, calls):
            response = await upload(client, question="p2-b-place-1")
            assert response.status_code == 422 and "1 daqiqa" in response.json()["detail"]
            assert calls["llm"] == 0
    asyncio.run(run())


def test_part2_prompt_includes_the_cue_card():
    _, prompt = speaking.build_feedback_prompt(question="Describe a place", transcript="text", target_band=7.0,
                                               signals={"duration": 100, "words": 180, "words_per_minute": 108,
                                                        "confidence": 0.8}, part=2, points=["where it is"])
    assert "Part 2" in prompt and "- where it is" in prompt and "long turn" in prompt
