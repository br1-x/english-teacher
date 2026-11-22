"""Duolingo-style grammar level tests: checkpoint after a level, or a jump to a higher one."""
import asyncio
import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select

from models import GrammarLevelPass, GrammarProgress, GrammarSharedLesson, User, XpEvent
from routers import grammar
from services import grammar_levels
from services.grammar_course import TOPICS
from test_daily_vocabulary import database_scenario


def lesson_payload(topic_id):
    return {"title": topic_id, "questions": [
        {"id": n, "kind": "multiple_choice", "prompt": f"{topic_id} question {n} ___.",
         "options": ["right", "wrong", "other"], "answer": "right", "explanation_uz": "izoh"}
        for n in range(1, 6)]}


async def seed_lessons(session, levels=("A1", "A2", "B1", "B2")):
    for topic in TOPICS:
        if topic["level"] in levels:
            session.add(GrammarSharedLesson(topic_id=topic["id"], payload=lesson_payload(topic["id"])))
    await session.commit()


def no_ai(monkeypatch):
    async def generate(*args, **kwargs):
        raise AssertionError("the cache should be enough")
    monkeypatch.setattr(grammar, "generate_exercise", generate)


async def start(session, user, target):
    return await grammar.level_test(grammar.LevelTestRequest(target_level=target), user, session)


async def submit(session, user, test, right=True):
    answers = {str(q["id"]): ("right" if right else "wrong") for q in test["questions"]}
    return await grammar.level_test_submit(test["attempt_id"], grammar.LevelTestSubmit(answers=answers), user, session)


def test_checkpoint_hides_keys_covers_the_level_and_is_idempotent(monkeypatch):
    no_ai(monkeypatch)
    async def scenario(session, user):
        user.level = "A1"
        await seed_lessons(session)
        test = await start(session, user, "A2")
        assert test["covers"] == ["A1"] and test["target_level"] == "A2"
        assert test["total"] == len(test["questions"]) == 12 and test["pass_percent"] == 80
        assert "answer" not in json.dumps(test) and "explanation_uz" not in json.dumps(test)
        assert {q["level"] for q in test["questions"]} == {"A1"}
        assert len({q["topic_id"] for q in test["questions"]}) == 12, "spread across topics"
        first = await submit(session, user, test)
        assert first["passed"] and first["percent"] == 100 and first["unlocked_level"] == "A2"
        assert first["xp_awarded"] == grammar_levels.PASS_XP
        assert len(first["details"]) == 12 and all(d["correct"] for d in first["details"])
        again = await submit(session, user, test, right=False)
        assert again == first
        assert await session.scalar(select(func.count(GrammarLevelPass.id))) == 1
        assert await session.scalar(select(func.count(XpEvent.id)).where(XpEvent.source == "level_test")) == 1
    asyncio.run(database_scenario(scenario))


def test_failed_test_does_not_unlock(monkeypatch):
    no_ai(monkeypatch)
    async def scenario(session, user):
        user.level = "A1"
        await seed_lessons(session)
        result = await submit(session, user, await start(session, user, "A2"), right=False)
        assert not result["passed"] and result["unlocked_level"] == "A1" and result["percent"] == 0
        assert await session.scalar(select(func.count(GrammarLevelPass.id))) == 0
        summary = await grammar.curriculum(user, session)
        assert summary["unlocked_level"] == "A1"
        assert [row["status"] for row in summary["levels"]] == ["unlocked", "locked", "locked", "locked", "locked"]
    asyncio.run(database_scenario(scenario))


def test_jump_mixes_every_skipped_level_and_marks_them_passed(monkeypatch):
    no_ai(monkeypatch)
    async def scenario(session, user):
        user.level = "A1"
        await seed_lessons(session)
        test = await start(session, user, "B2")
        assert test["covers"] == ["A1", "A2", "B1"]
        assert test["total"] == 20
        counts = {level: sum(q["level"] == level for q in test["questions"]) for level in test["covers"]}
        assert sorted(counts.values()) == [6, 7, 7]
        result = await submit(session, user, test)
        assert result["passed"] and result["unlocked_level"] == "B2"
        summary = await grammar.curriculum(user, session)
        assert summary["unlocked_level"] == "B2" and summary["level"] == "A1", "user.level is untouched"
        rows = {row["level"]: row for row in summary["levels"]}
        assert [rows[l]["status"] for l in grammar_levels.LEVELS] == ["passed", "passed", "passed", "unlocked", "locked"]
        assert rows["A2"]["test_passed"] and rows["A2"]["best_test_percent"] == 100
        assert rows["A1"]["topics_total"] == sum(t["level"] == "A1" for t in TOPICS)
    asyncio.run(database_scenario(scenario))


def test_rejects_open_levels_and_unknown_targets(monkeypatch):
    no_ai(monkeypatch)
    async def scenario(session, user):
        user.level = "B1"
        await seed_lessons(session)
        for target in ("A2", "B1"):
            with pytest.raises(HTTPException) as exc:
                await start(session, user, target)
            assert exc.value.status_code == 400
        with pytest.raises(Exception):
            grammar.LevelTestRequest(target_level="A1")
        with pytest.raises(Exception):
            grammar.LevelTestRequest(target_level="C2")
    asyncio.run(database_scenario(scenario))


def test_completed_topic_keeps_its_level_unlocked(monkeypatch):
    async def scenario(session, user):
        user.level = "A1"
        b1_topic = next(t["id"] for t in TOPICS if t["level"] == "B1")
        session.add(GrammarProgress(user_id=user.id, topic_id=b1_topic, best_score=100,
                                    completed_at=__import__("datetime").datetime(2026, 11, 1)))
        await session.commit()
        summary = await grammar.curriculum(user, session)
        assert summary["unlocked_level"] == "B1"
        b1 = next(row for row in summary["levels"] if row["level"] == "B1")
        assert b1["status"] == "unlocked" and b1["topics_done"] == 1
    asyncio.run(database_scenario(scenario))


def test_attempts_are_private_to_their_owner(monkeypatch):
    no_ai(monkeypatch)
    async def scenario(session, user):
        user.level = "A1"
        other = User(name="Other learner", level="A1")
        session.add(other)
        await session.commit()
        await seed_lessons(session)
        test = await start(session, user, "A2")
        with pytest.raises(HTTPException) as exc:
            await submit(session, other, test)
        assert exc.value.status_code == 404
        await submit(session, user, test)
        assert (await grammar.curriculum(other, session))["unlocked_level"] == "A1"
    asyncio.run(database_scenario(scenario))


def test_short_cache_falls_back_to_the_pool(monkeypatch):
    calls = []
    async def generate(kind, level, count, **kwargs):
        calls.append(level)
        return {"questions": [{"id": n, "kind": "multiple_choice", "prompt": f"Pool {level} {n} ___.",
                               "options": ["right", "wrong"], "answer": "right"} for n in range(1, count + 1)]}
    monkeypatch.setattr(grammar, "generate_exercise", generate)
    monkeypatch.setattr("routers.ai.throttle_ai", lambda user_id: None)
    async def scenario(session, user):
        user.level = "A1"
        test = await start(session, user, "A2")
        assert calls == ["A1"] and test["total"] == 12
        assert (await submit(session, user, test))["passed"]
    asyncio.run(database_scenario(scenario))


def test_next_lesson_is_never_in_a_locked_level(monkeypatch):
    no_ai(monkeypatch)
    async def scenario(session, user):
        user.level = "A1"
        for topic in TOPICS:
            if topic["level"] == "A1":
                session.add(GrammarProgress(user_id=user.id, topic_id=topic["id"], best_score=100,
                                            completed_at=__import__("datetime").datetime.now()))
        await session.commit()
        summary = await grammar.curriculum(user, session)
        assert summary["unlocked_level"] == "A1" and summary["next_topic_id"] is None
    asyncio.run(database_scenario(scenario))
