"""Background pre-generator for grammar_shared_lessons.

Fills missing lessons and rewrites lessons from an older teaching version, A1 first,
then adds practice drills to lessons that lack them (theory is left untouched).
The old lesson keeps being served until its replacement is saved. It runs before the
test-pool pre-generator in the same startup task, so the two never call the AI at once.
"""
from __future__ import annotations

import asyncio
import datetime as dt
import logging

from sqlalchemy import select

from models import GrammarSharedLesson
from services import grammar_drills
from services.ai_exercises import TEACHING_VERSION, generate_exercise
from services.grammar_course import TOPICS
from services.grammar_guidance import guidance_for

logger = logging.getLogger("selfeng.grammar_pregen")

INTERVAL_SECONDS = 20.0
MAX_BACKOFF_SECONDS = 900.0
MAX_ATTEMPTS_PER_TOPIC = 3


def lesson_version(payload: dict | None) -> int:
    try:
        return int((payload or {}).get("teaching_version") or 0)
    except (TypeError, ValueError):
        return 0


def plan(existing: dict[str, int]) -> list[dict]:
    """Missing lessons first, then outdated ones; each group in syllabus order (A1 -> C1)."""
    missing = [topic for topic in TOPICS if topic["id"] not in existing]
    outdated = [topic for topic in TOPICS
                if topic["id"] in existing and existing[topic["id"]] < TEACHING_VERSION]
    return missing + outdated


def plan_drills(payloads: dict[str, dict]) -> list[dict]:
    """Current lessons without drills, in syllabus order (A1 -> C1)."""
    return [topic for topic in TOPICS
            if lesson_version(payloads.get(topic["id"])) >= TEACHING_VERSION
            and isinstance((payloads[topic["id"]] or {}).get("teaching"), dict)
            and (payloads[topic["id"]]["teaching"]).get("formula")
            and not grammar_drills.has_drills(payloads[topic["id"]])]


async def _generate_drills(topic: dict, payload: dict) -> list[dict]:
    return await grammar_drills.generate_drills(topic["title"], topic["level"], payload["teaching"],
                                                guidance_for(topic["id"]), seed=topic["id"])


async def _save_drills(session_factory, topic_id: str, drills: list[dict]) -> bool:
    async with session_factory() as session:
        row = await session.get(GrammarSharedLesson, topic_id)
        if row is None or grammar_drills.has_drills(row.payload):
            return False
        row.payload = grammar_drills.with_drills(row.payload, drills)
        await session.commit()
        return True


async def _generate(topic: dict) -> dict:
    return await generate_exercise("grammar", topic["level"], 5, topic["title"],
                                   guidance=guidance_for(topic["id"]))


async def _save(session_factory, topic_id: str, payload: dict) -> bool:
    async with session_factory() as session:
        row = await session.get(GrammarSharedLesson, topic_id)
        if row is None:
            session.add(GrammarSharedLesson(topic_id=topic_id, payload=payload))
        elif lesson_version(row.payload) >= TEACHING_VERSION:
            return False  # Current AI lesson, live save, or curated lesson (curated is TEACHING_VERSION + 1).
        else:
            row.payload = payload
            row.generated_at = dt.datetime.now(dt.timezone.utc)
        await session.commit()
        return True


async def pregenerate_missing(session_factory, *, sleep=asyncio.sleep, generate=_generate,
                              generate_drills=_generate_drills) -> int:
    """Startup task; idempotent, rate-limited with exponential backoff, never raises."""
    saved = await _pregenerate_lessons(session_factory, sleep, generate)
    return saved + await _pregenerate_drills(session_factory, sleep, generate_drills)


async def _pregenerate_drills(session_factory, sleep, generate) -> int:
    saved = 0
    try:
        async with session_factory() as session:
            rows = (await session.execute(
                select(GrammarSharedLesson.topic_id, GrammarSharedLesson.payload))).all()
        payloads = {topic_id: payload for topic_id, payload in rows}
        jobs = plan_drills(payloads)
        if not jobs:
            return 0
        logger.info("Grammar drills: %d ta darsga mashqlar qoʼshiladi", len(jobs))
        backoff = INTERVAL_SECONDS
        for index, topic in enumerate(jobs, 1):
            for attempt in range(1, MAX_ATTEMPTS_PER_TOPIC + 1):
                try:
                    drills = await generate(topic, payloads[topic["id"]])
                    if await _save_drills(session_factory, topic["id"], drills):
                        saved += 1
                    logger.info("Grammar drills: %s saqlandi (%d/%d)", topic["id"], index, len(jobs))
                    backoff = INTERVAL_SECONDS
                    await sleep(INTERVAL_SECONDS)
                    break
                except asyncio.CancelledError:
                    raise
                except Exception as exc:
                    backoff = min(backoff * 2, MAX_BACKOFF_SECONDS)
                    logger.warning("Grammar drills: %s muvaffaqiyatsiz (%d/%d): %s — %.0fs dan keyin",
                                   topic["id"], attempt, MAX_ATTEMPTS_PER_TOPIC, exc, backoff)
                    await sleep(backoff)
        logger.info("Grammar drills tugadi: %d ta dars", saved)
    except asyncio.CancelledError:
        raise
    except Exception:
        logger.exception("Grammar drills pre-generator to'xtadi")
    return saved


async def _pregenerate_lessons(session_factory, sleep, generate) -> int:
    saved = 0
    try:
        async with session_factory() as session:
            rows = (await session.execute(
                select(GrammarSharedLesson.topic_id, GrammarSharedLesson.payload))).all()
        jobs = plan({topic_id: lesson_version(payload) for topic_id, payload in rows})
        if not jobs:
            logger.info("Grammar shared cache to'liq (%d mavzu, v%d)", len(TOPICS), TEACHING_VERSION)
            return 0
        logger.info("Grammar pre-generator: %d ta dars yaratiladi yoki v%d ga yangilanadi",
                    len(jobs), TEACHING_VERSION)
        backoff = INTERVAL_SECONDS
        for index, topic in enumerate(jobs, 1):
            for attempt in range(1, MAX_ATTEMPTS_PER_TOPIC + 1):
                try:
                    payload = await generate(topic)
                    if await _save(session_factory, topic["id"], payload):
                        saved += 1
                    logger.info("Grammar kesh: %s saqlandi (%d/%d)", topic["id"], index, len(jobs))
                    backoff = INTERVAL_SECONDS
                    await sleep(INTERVAL_SECONDS)
                    break
                except asyncio.CancelledError:
                    raise
                except Exception as exc:
                    backoff = min(backoff * 2, MAX_BACKOFF_SECONDS)
                    logger.warning("Grammar kesh: %s muvaffaqiyatsiz (%d/%d): %s — %.0fs dan keyin",
                                   topic["id"], attempt, MAX_ATTEMPTS_PER_TOPIC, exc, backoff)
                    await sleep(backoff)
        logger.info("Grammar pre-generator tugadi: %d ta dars saqlandi", saved)
    except asyncio.CancelledError:
        raise
    except Exception:
        logger.exception("Grammar pre-generator to'xtadi")
    return saved
