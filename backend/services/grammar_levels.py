"""Duolingo-style grammar level tests: an end-of-level checkpoint or a jump to a higher level.

The unlocked level is the highest of: the placement level (user.level), any level with a
completed topic, and the level after the highest level proven by a level test. user.level is
never changed here; other modules depend on it.
"""
from __future__ import annotations

import random
from types import SimpleNamespace
from typing import Any, Awaitable, Callable

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import GrammarLevelPass, GrammarProgress, GrammarSharedLesson, LearningAttempt, User
from services import grammar_drills, test_pool
from services.grammar_course import BY_ID, TOPICS

LEVELS = ("A1", "A2", "B1", "B2", "C1")
PASS_PERCENT = 80
SINGLE_LEVEL_COUNT = 12
MAX_COUNT = 20
ATTEMPT_KIND = "grammar_level"
PASS_XP = 50


def level_index(level: str | None) -> int:
    return LEVELS.index(level) if level in LEVELS else 0


async def _passed_levels(session: AsyncSession, user_id: int) -> dict[str, float]:
    rows = await session.execute(select(GrammarLevelPass.level, GrammarLevelPass.score)
                                 .where(GrammarLevelPass.user_id == user_id))
    return {level: score for level, score in rows}


async def _completed_topics(session: AsyncSession, user_id: int) -> set[str]:
    return set(await session.scalars(select(GrammarProgress.topic_id).where(
        GrammarProgress.user_id == user_id, GrammarProgress.completed_at.is_not(None))))


def _unlocked_index(user: User, completed: set[str], passed: dict[str, float]) -> int:
    index = level_index(getattr(user, "level", None))
    for topic_id in completed:
        topic = BY_ID.get(topic_id)
        if topic:
            index = max(index, level_index(topic["level"]))
    for level in passed:
        if level in LEVELS:
            index = max(index, min(level_index(level) + 1, len(LEVELS) - 1))
    return index


async def unlocked_level(session: AsyncSession, user: User) -> str:
    completed = await _completed_topics(session, user.id)
    passed = await _passed_levels(session, user.id)
    return LEVELS[_unlocked_index(user, completed, passed)]


async def _best_percents(session: AsyncSession, user_id: int) -> dict[str, int]:
    best: dict[str, int] = {}
    for payload, result in await session.execute(select(LearningAttempt.payload, LearningAttempt.result).where(
            LearningAttempt.user_id == user_id, LearningAttempt.kind == ATTEMPT_KIND,
            LearningAttempt.result.is_not(None))):
        percent = int(round((result or {}).get("percent", 0)))
        for level in (payload or {}).get("covers", []):
            best[level] = max(best.get(level, 0), percent)
    return best


async def level_summary(session: AsyncSession, user: User) -> dict[str, Any]:
    """The curriculum's `unlocked_level` and per-level `levels` rows."""
    completed = await _completed_topics(session, user.id)
    passed = await _passed_levels(session, user.id)
    best = await _best_percents(session, user.id)
    unlocked = _unlocked_index(user, completed, passed)
    rows = []
    for index, level in enumerate(LEVELS):
        topic_ids = [topic["id"] for topic in TOPICS if topic["level"] == level]
        test_passed = level in passed
        status = "passed" if index < unlocked or test_passed else "unlocked" if index == unlocked else "locked"
        rows.append(dict(level=level, status=status, topics_done=sum(t in completed for t in topic_ids),
                         topics_total=len(topic_ids), test_passed=test_passed,
                         best_test_percent=max(best.get(level, 0), int(round(passed.get(level, 0))))))
    return dict(unlocked_level=LEVELS[unlocked], levels=rows)


def _counts(covers: list[str]) -> dict[str, int]:
    if len(covers) == 1:
        return {covers[0]: SINGLE_LEVEL_COUNT}
    base, extra = divmod(MAX_COUNT, len(covers))
    return {level: base + (1 if i < extra else 0) for i, level in enumerate(covers)}


def _topic_candidates(topic_id: str, level: str, payload: dict) -> list[dict]:
    """Verified multiple-choice questions of a cached shared lesson: its mastery questions and drills."""
    found = []
    for q in payload.get("questions") or []:
        if q.get("kind") == "multiple_choice" and q.get("answer") and len(q.get("options") or []) >= 2:
            found.append(q)
    for drill in grammar_drills.all_drills(payload):
        question = grammar_drills._as_question(drill, 0)
        if question:
            found.append(question)
    return [dict(kind="multiple_choice", prompt=q["prompt"], options=list(q["options"]), answer=q["answer"],
                 explanation_uz=q.get("explanation_uz", ""), level=level, topic_id=topic_id) for q in found]


async def _cached_questions(session: AsyncSession, level: str, count: int, rng: random.Random) -> list[dict]:
    """Round-robin across the level's topics so the test covers the whole level."""
    topic_ids = [topic["id"] for topic in TOPICS if topic["level"] == level]
    lessons = {row.topic_id: row.payload for row in (await session.scalars(
        select(GrammarSharedLesson).where(GrammarSharedLesson.topic_id.in_(topic_ids)))).all()}
    pools = []
    for topic_id in topic_ids:
        candidates = _topic_candidates(topic_id, level, lessons[topic_id]) if topic_id in lessons else []
        rng.shuffle(candidates)
        if candidates:
            pools.append(candidates)
    rng.shuffle(pools)
    picked, prompts = [], set()
    while len(picked) < count and any(pools):
        for pool in pools:
            while pool:
                question = pool.pop()
                key = grammar_drills.normalize(question["prompt"])
                if key not in prompts:
                    prompts.add(key)
                    picked.append(question)
                    break
            if len(picked) >= count:
                break
    return picked


async def build_test(session: AsyncSession, user: User, covers: list[str],
                     generate: Callable[..., Awaitable[dict]],
                     on_live: Callable[[], None] | None = None, seed: Any = None) -> list[dict]:
    """Private questions (with answers) for the covered levels; AI only when the cache is short."""
    rng = random.Random(seed)
    questions: list[dict] = []
    for level, count in _counts(covers).items():
        picked = await _cached_questions(session, level, count, rng)
        if len(picked) < count:
            pooled = await test_pool.grammar_test(session, SimpleNamespace(id=user.id, level=level),
                                                  count - len(picked), generate, on_live=on_live)
            prompts = {grammar_drills.normalize(q["prompt"]) for q in picked}
            for q in pooled["questions"]:
                if len(picked) >= count:
                    break
                if q.get("answer") and grammar_drills.normalize(q.get("prompt", "")) not in prompts:
                    picked.append(dict(kind=q.get("kind", "multiple_choice"), prompt=q["prompt"],
                                       options=list(q.get("options") or []), answer=q["answer"],
                                       explanation_uz=q.get("explanation_uz", ""), level=level, topic_id=None))
        questions += picked
    rng.shuffle(questions)
    for index, question in enumerate(questions, start=1):
        options = question["options"]
        rng.shuffle(options)
        question["id"] = index
    return questions


async def record_pass(session: AsyncSession, user_id: int, covers: list[str], percent: float) -> None:
    passed = await _passed_levels(session, user_id)
    mode = "checkpoint" if len(covers) == 1 else "jump"
    for level in covers:
        if level not in passed:
            session.add(GrammarLevelPass(user_id=user_id, level=level, score=percent, mode=mode))
        else:
            row = await session.scalar(select(GrammarLevelPass).where(
                GrammarLevelPass.user_id == user_id, GrammarLevelPass.level == level))
            row.score = max(row.score, percent)
    await session.flush()
