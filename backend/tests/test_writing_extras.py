"""Task 2 bank, Band 7+ phrase upgrades and the essay rewrite loop (AI mocked)."""
import asyncio
import json

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base
from models import User, WritingRevision, XpEvent
from prompts import FEEDBACK_CLOSE, FEEDBACK_OPEN
from routers import writing as router
from routers import writing_extras as extras
from schemas import WritingSubmitRequest
from services import task2_bank, writing, writing_phrases, writing_revision

ESSAY = ("Many people think that public transport should be free. This is a big problem in big cities "
         "because of traffic. I think it help poor people and it is very important for the environment.")
PROMPT = task2_bank.questions()["env-2"]["question"]


def graded(overall=6.0, upgrades=None):
    data = {
        "criteria": {key: {"band": overall, "comment_uz": "izoh"} for key in writing.CRITERIA_KEYS},
        "overall_band": overall,
        "corrected_examples": [
            {"original": "it help poor people", "improved": "it helps poor people", "why_uz": "Uchinchi shaxs -s."},
            {"original": "not in the essay", "improved": "x", "why_uz": "-"},
        ],
        "phrase_upgrades": upgrades if upgrades is not None else [
            {"plain": "big problem", "better": "pressing issue", "why_uz": "Aniqroq."},
            {"plain": "invented phrase", "better": "x", "why_uz": "-"},
        ],
    }
    return f"Izoh.\n{FEEDBACK_OPEN}\n{json.dumps(data)}\n{FEEDBACK_CLOSE}"


async def scenario(callback):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    try:
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            me, other = User(name="Writer", target_band=7.0), User(name="Other")
            session.add_all([me, other])
            await session.commit()
            await callback(session, me, other)
    finally:
        await engine.dispose()


def test_bank_has_sixty_plus_questions_across_topics_and_types():
    data = task2_bank.payload(set())
    questions = data["questions"]
    assert len(questions) >= 60
    assert {q["topic"] for q in questions} == set(task2_bank.TOPICS)
    assert {q["type"] for q in questions} == set(task2_bank.TYPES)
    assert len({q["question"] for q in questions}) == len(questions)
    for q in questions:
        assert q["plan"]["thesis"] and len(q["plan"]["ideas"]) >= 2 and len(q["plan"]["paragraphs"]) == 4
        assert q["question"].endswith(("?", ".")) and not q["written"]


def test_static_upgrades_prefer_longer_phrases_and_merge_keeps_only_real_ones():
    found = writing_phrases.static_upgrades("This is A big problem. Kids like it; I think so.")
    assert [item["plain"] for item in found] == ["a big problem", "I think", "kids"]
    merged = writing_phrases.merge_upgrades(
        [{"plain": "Kids", "better": "Young children", "why_uz": "ai"}, {"plain": "ghost", "better": "x", "why_uz": ""}],
        "Kids like it.")
    assert merged == [{"plain": "Kids", "better": "Young children", "why_uz": "ai"}]
    assert writing_phrases.parse_upgrades([{"plain": "same", "better": "Same"}, "junk"]) == []


def test_submit_stores_the_rewrite_loop_and_bank_marks_written(monkeypatch):
    async def fake_chat(system, prompt, temperature):
        return graded()
    monkeypatch.setattr(router, "_chat", fake_chat)

    async def check(session, me, other):
        result = await router.writing_submit(WritingSubmitRequest(task_type="task2", prompt=PROMPT, body=ESSAY),
                                             user=me, session=session)
        plains = [u["plain"] for u in result.feedback["phrase_upgrades"]]
        assert plains[0] == "big problem" and "invented phrase" not in plains
        assert {"I think", "very important", "big cities", "because of"} <= set(plains)
        state = await extras.get_revision(result.id, user=me, session=session)
        assert [s["original"] for s in state["sentences"]] == ["it help poor people"]
        assert state["sentences"][0]["improved"] is None and state["sentences"][0]["status"] == "open"
        with pytest.raises(HTTPException) as error:
            await extras.get_revision(result.id, user=other, session=session)
        assert error.value.status_code == 404
        bank = await extras.task2_questions(user=me, session=session)
        assert next(q for q in bank["questions"] if q["id"] == "env-2")["written"] is True
        assert not any(q["written"] for q in (await extras.task2_questions(user=other, session=session))["questions"])
    asyncio.run(scenario(check))


def test_rewrite_loop_checks_reveals_and_regrades_once(monkeypatch):
    replies = []

    async def fake_chat(system, prompt, temperature):
        replies.append(prompt)
        if "The learner's rewrite" in prompt:
            accepted = "helps the poor" in prompt
            return json.dumps({"accepted": accepted, "feedback_uz": "Zoʼr!" if accepted else "Feʼlga qarang."})
        return graded(overall=6.5 if "helps" in prompt else 6.0)
    monkeypatch.setattr(router, "_chat", fake_chat)

    async def check(session, me, other):
        submitted = await router.writing_submit(WritingSubmitRequest(prompt=PROMPT, body=ESSAY), user=me, session=session)
        sid = submitted.id
        text = extras.RewriteRequest
        # Unchanged text is rejected locally; reveal needs two real attempts first.
        state = await extras.check_sentence(sid, 0, text(text="it help poor people."), user=me, session=session)
        assert state["sentences"][0]["attempts"] == 1 and "oʼzgarmadi" in state["sentences"][0]["hint_uz"]
        calls_before = len(replies)
        with pytest.raises(HTTPException) as error:
            await extras.reveal_sentence(sid, 0, user=me, session=session)
        assert error.value.status_code == 409
        state = await extras.check_sentence(sid, 0, text(text="it helping poor people"), user=me, session=session)
        assert state["sentences"][0]["hint_uz"] == "Feʼlga qarang." and state["sentences"][0]["can_reveal"]
        # The same text again returns the stored verdict without another AI call.
        await extras.check_sentence(sid, 0, text(text="it helping poor people"), user=me, session=session)
        assert len(replies) == calls_before + 1
        state = await extras.check_sentence(sid, 0, text(text="it helps the poor"), user=me, session=session)
        assert state["sentences"][0]["status"] == "accepted" and state["sentences"][0]["improved"] == "it helps poor people"

        revised = ESSAY.replace("it help poor", "it helps the poor").replace("big problem", "pressing issue")
        done = await extras.finish_revision(sid, extras.RevisedEssayRequest(body=revised), user=me, session=session)
        assert done["revised_band"] == 6.5 and done["xp_awarded"] == writing_revision.REWRITE_XP
        assert set(done["revised_criteria"]) == set(writing.CRITERIA_KEYS)
        calls_before = len(replies)
        again = await extras.finish_revision(sid, extras.RevisedEssayRequest(body=revised), user=me, session=session)
        assert again["xp_awarded"] == 0 and len(replies) == calls_before
        assert await session.scalar(select(func.sum(XpEvent.amount)).where(XpEvent.ref == f"rewrite:{sid}")) == 15
        assert await session.scalar(select(func.count(WritingRevision.id))) == 1
    asyncio.run(scenario(check))


def test_exact_suggestion_is_accepted_without_ai(monkeypatch):
    async def fake_chat(system, prompt, temperature):
        assert "The learner's rewrite" not in prompt
        return graded()
    monkeypatch.setattr(router, "_chat", fake_chat)

    async def check(session, me, other):
        submitted = await router.writing_submit(WritingSubmitRequest(prompt=PROMPT, body=ESSAY), user=me, session=session)
        state = await extras.check_sentence(submitted.id, 0, extras.RewriteRequest(text="It helps poor people!"),
                                            user=me, session=session)
        assert state["sentences"][0]["status"] == "accepted"
    asyncio.run(scenario(check))
