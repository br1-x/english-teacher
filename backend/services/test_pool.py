"""Shared pool of pre-generated tests.

Placement and grammar quick tests are expensive AI calls and the provider rate-limits us,
so complete tests are generated once, stored here and handed to learners as private
copies. Answer keys stay in the pool payload and in the learner's attempt, never in
public responses.
"""
from __future__ import annotations

import asyncio
import copy
import json
import logging
from collections.abc import Awaitable, Callable, Iterator

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from models import LearningAttempt, TestPoolItem
from services.ai_exercises import LEVELS

logger = logging.getLogger("selfeng.test_pool")

PLACEMENT = "placement"
GRAMMAR = "grammar_quiz"
TARGET_VARIANTS = 10
GRAMMAR_SIZE = 10
GRAMMAR_VERSION = 1
GRAMMAR_TOPIC = "Mixed grammar quick test: varied tenses and structures"
PLACEMENT_LISTENING_COUNTS = (10, 5)

# Pre-generator pacing: one generation per interval, exponential backoff on failure.
INTERVAL_SECONDS = 20.0
START_DELAY_SECONDS = 60.0
MAX_BACKOFF_SECONDS = 900.0
MAX_ATTEMPTS_PER_JOB = 5


def placement_key(listening_count: int) -> str:
    return f"l{listening_count}"


def grammar_key(count: int) -> str:
    return f"q{max(count, GRAMMAR_SIZE)}"


async def _rows(session, kind, level, key, version):
    return (await session.scalars(select(TestPoolItem).where(
        TestPoolItem.kind == kind, TestPoolItem.level == level,
        TestPoolItem.variant_key == key, TestPoolItem.version == version,
    ).order_by(TestPoolItem.variant))).all()


async def count_variants(session, kind, level, key, version) -> int:
    return await session.scalar(select(func.count(TestPoolItem.id)).where(
        TestPoolItem.kind == kind, TestPoolItem.level == level,
        TestPoolItem.variant_key == key, TestPoolItem.version == version,
    )) or 0


async def _last_used(session, user_id: int, attempt_kind: str) -> dict[int, object]:
    """Pool item id -> when this learner last got it, including items merged into longer tests."""
    rows = (await session.execute(
        select(func.json_extract(LearningAttempt.payload, "$.pool_id"),
               func.json_extract(LearningAttempt.payload, "$.pool_ids"),
               LearningAttempt.created_at)
        .where(LearningAttempt.user_id == user_id, LearningAttempt.kind == attempt_kind)
    )).all()
    used: dict[int, object] = {}
    for pool_id, pool_ids, created in rows:
        ids = json.loads(pool_ids) if isinstance(pool_ids, str) else (pool_ids or [])
        for item_id in {pool_id, *ids} - {None}:
            if item_id not in used or used[item_id] < created:
                used[item_id] = created
    return used


async def pick_many(session, user_id: int, kind: str, level: str, key: str, version: int,
                    attempt_kind: str, n: int) -> list[TestPoolItem]:
    """Up to n variants: unseen ones first, then the ones taken longest ago."""
    rows = await _rows(session, kind, level, key, version)
    used = await _last_used(session, user_id, attempt_kind)
    fresh = [row for row in rows if row.id not in used]
    seen = sorted((row for row in rows if row.id in used), key=lambda row: (used[row.id], row.variant))
    return (fresh + seen)[:n]


async def pick(session, user_id: int, kind: str, level: str, key: str, version: int,
               attempt_kind: str) -> TestPoolItem | None:
    """A variant this learner has not taken yet, otherwise the one they took longest ago."""
    items = await pick_many(session, user_id, kind, level, key, version, attempt_kind, 1)
    return items[0] if items else None


def merge_variants(items: list[TestPoolItem], count: int) -> dict:
    """One quick test from several pooled variants, renumbered, without repeated prompts."""
    payload = private_copy(items[0])
    questions, prompts = [], set()
    for item in items:
        for question in copy.deepcopy(item.payload["questions"]):
            prompt = " ".join(str(question.get("prompt", "")).lower().split())
            if prompt in prompts:
                continue
            prompts.add(prompt)
            questions.append(({**question, "id": len(questions) + 1}, item.id))
    chosen = questions[:count]
    payload["questions"] = [question for question, _ in chosen]
    # Only variants that actually contributed count as seen.
    payload["pool_ids"] = list(dict.fromkeys(source for _, source in chosen))
    payload["pool_id"] = payload["pool_ids"][0] if payload["pool_ids"] else payload["pool_id"]
    return payload


async def store(session, kind: str, level: str, key: str, version: int,
                payload: dict) -> TestPoolItem | None:
    """Adds a finished test as the next variant; skips when the pool is already full."""
    for _ in range(3):
        rows = await _rows(session, kind, level, key, version)
        if len(rows) >= TARGET_VARIANTS:
            return None
        item = TestPoolItem(kind=kind, level=level, variant_key=key, version=version,
                            variant=max((row.variant for row in rows), default=0) + 1,
                            payload=copy.deepcopy(payload))
        try:
            async with session.begin_nested():
                session.add(item)
            await session.commit()
            return item
        except IntegrityError:
            # Another worker took the same variant number; recount and try again.
            continue
    return None


def private_copy(item: TestPoolItem) -> dict:
    return {**copy.deepcopy(item.payload), "pool_id": item.id}


async def grammar_test(session, user, count: int,
                       generate: Callable[..., Awaitable[dict]],
                       on_live: Callable[[], None] | None = None) -> dict:
    """Grammar quick-test exercise for the learner's level, from the pool when possible."""
    if count > GRAMMAR_SIZE and user.level in LEVELS:
        # Longer tests are stitched from several pooled 10-question variants: no AI wait.
        needed = -(-count // GRAMMAR_SIZE)
        items = await pick_many(session, user.id, GRAMMAR, user.level, grammar_key(GRAMMAR_SIZE),
                                GRAMMAR_VERSION, GRAMMAR, needed + 1)
        if len(items) >= needed:
            payload = merge_variants(items, count)
            if len(payload["questions"]) >= count:
                return payload
    key = grammar_key(count)
    item = None
    if user.level in LEVELS:
        item = await pick(session, user.id, GRAMMAR, user.level, key, GRAMMAR_VERSION, GRAMMAR)
    if item is None:
        if on_live:
            on_live()
        # Short tests are served from a full-size test, so the stored variant is reusable.
        # A quick test needs only questions, not the full lesson schema.
        exercise = await generate("grammar", user.level, max(count, GRAMMAR_SIZE), topic=GRAMMAR_TOPIC, lesson=False)
        item = await store(session, GRAMMAR, user.level, key, GRAMMAR_VERSION, exercise) \
            if user.level in LEVELS else None
        payload = private_copy(item) if item else copy.deepcopy(exercise)
    else:
        payload = private_copy(item)
    payload["questions"] = payload["questions"][:count]
    return payload


def _jobs() -> Iterator[tuple[str, str, int]]:
    """(kind, level, shape) in fill order: one placement per level first, then grammar."""
    for target in range(1, TARGET_VARIANTS + 1):
        for level in LEVELS:
            yield PLACEMENT, level, PLACEMENT_LISTENING_COUNTS[0], target
        for level in LEVELS:
            yield GRAMMAR, level, GRAMMAR_SIZE, target
        for level in LEVELS:
            yield PLACEMENT, level, PLACEMENT_LISTENING_COUNTS[1], target


async def _generate(kind: str, level: str, shape: int) -> dict:
    if kind == PLACEMENT:
        from services import placement
        return await placement.generate_pool_payload(level, shape)
    from services.ai_exercises import generate_exercise
    return await generate_exercise("grammar", level, GRAMMAR_SIZE, topic=GRAMMAR_TOPIC, lesson=False)


def _identity(kind: str, shape: int) -> tuple[str, int]:
    if kind == PLACEMENT:
        from services.placement import CALIBRATION_VERSION
        return placement_key(shape), CALIBRATION_VERSION
    return grammar_key(shape), GRAMMAR_VERSION


async def pregenerate(session_factory, *, sleep=asyncio.sleep, generate=_generate) -> int:
    """Fills missing pool variants at startup. Idempotent, rate-limited, never raises."""
    created = 0
    try:
        await sleep(START_DELAY_SECONDS)
        backoff = INTERVAL_SECONDS
        for kind, level, shape, target in _jobs():
            key, version = _identity(kind, shape)
            async with session_factory() as session:
                if await count_variants(session, kind, level, key, version) >= target:
                    continue
            for attempt in range(1, MAX_ATTEMPTS_PER_JOB + 1):
                try:
                    payload = await generate(kind, level, shape)
                    async with session_factory() as session:
                        if await store(session, kind, level, key, version, payload):
                            created += 1
                    logger.info("Test pool: %s %s %s variant %d/%d saved", kind, level, key,
                                target, TARGET_VARIANTS)
                    backoff = INTERVAL_SECONDS
                    await sleep(INTERVAL_SECONDS)
                    break
                except asyncio.CancelledError:
                    raise
                except Exception as exc:
                    backoff = min(backoff * 2, MAX_BACKOFF_SECONDS)
                    logger.warning("Test pool: %s %s %s failed (%s/%s): %s — retry in %.0fs",
                                   kind, level, key, attempt, MAX_ATTEMPTS_PER_JOB, exc, backoff)
                    await sleep(backoff)
        logger.info("Test pool full: %d new variants this run", created)
    except asyncio.CancelledError:
        raise
    except Exception:
        logger.exception("Test pool pre-generator stopped")
    return created


async def coverage(session) -> dict:
    """Fill status for the admin panel."""
    from services.placement import CALIBRATION_VERSION
    rows = (await session.execute(
        select(TestPoolItem.kind, TestPoolItem.level, TestPoolItem.variant_key, func.count(TestPoolItem.id))
        .where(((TestPoolItem.kind == PLACEMENT) & (TestPoolItem.version == CALIBRATION_VERSION))
               | ((TestPoolItem.kind == GRAMMAR) & (TestPoolItem.version == GRAMMAR_VERSION)))
        .group_by(TestPoolItem.kind, TestPoolItem.level, TestPoolItem.variant_key)
    )).all()
    counts = {(kind, level, key): number for kind, level, key, number in rows}
    return {
        "target": TARGET_VARIANTS,
        "placement": {level: {str(n): counts.get((PLACEMENT, level, placement_key(n)), 0)
                              for n in PLACEMENT_LISTENING_COUNTS} for level in LEVELS},
        "grammar": {level: counts.get((GRAMMAR, level, grammar_key(GRAMMAR_SIZE)), 0) for level in LEVELS},
    }
