"""Hand-written grammar lessons from backend/curriculum/grammar_lessons/<topic_id>.json.

Each file is validated with the same helpers the AI pipeline uses (ai_exercises and grammar_drills),
so a curated payload has the same stored shape as an AI lesson, with teaching_version set to
CURATED_TEACHING_VERSION. Answer keys stay in the stored payload only and are never sent to the browser.

seed_curated() runs at startup in the background. It upserts rows of grammar_shared_lessons, skips rows
that already hold the same payload, and never raises: a bad or missing file is logged and skipped.
"""
from __future__ import annotations

import asyncio
import datetime as dt
import json
import logging
from pathlib import Path

from models import GrammarSharedLesson
from services import grammar_drills
from services.ai_exercises import (CURATED_TEACHING_VERSION, validate_questions, validate_rich_teaching,
                                   validate_teaching)
from services.grammar_course import BY_ID

logger = logging.getLogger("selfeng.grammar_curated")

DATA_DIR = Path(__file__).resolve().parents[1] / "curriculum" / "grammar_lessons"
QUESTION_COUNT = 5


def _practice_prompts(rich: dict, questions: list[dict]) -> list[str]:
    practice = [rich['discovery']['question'], *rich['guided']]
    return [' '.join(q['prompt'].casefold().split()) for q in [*practice, *questions]]


def build_payload(topic_id: str, data: dict) -> dict:
    """Validate one curated lesson and return the payload stored in grammar_shared_lessons.

    Raises ValueError with a description when the file is not a valid lesson.
    """
    topic = BY_ID[topic_id]
    level, title = topic['level'], topic['title']
    if not isinstance(data, dict):
        raise ValueError('JSON obyekt emas.')
    for key in ('title', 'material', 'examples', 'teaching', 'questions', 'drills'):
        if key not in data:
            raise ValueError(f'{key} yetishmayapti.')
    lesson_title = data['title']
    if not isinstance(lesson_title, str) or not lesson_title.strip():
        raise ValueError('Sarlavha yetishmayapti.')
    material = data['material']
    if not isinstance(material, str) or not 40 <= len(material.strip()) <= 5000:
        raise ValueError('Matn yetishmayapti yoki juda uzun.')
    examples = data['examples']
    if (not isinstance(examples, list) or len(examples) < 3
            or any(not isinstance(e, str) or not e.strip() for e in examples)):
        raise ValueError('Kamida uchta misol kerak.')

    base = validate_teaching(data['teaching'])
    rich = validate_rich_teaching(data['teaching'], base, level, title)
    questions = validate_questions({'questions': data['questions']}, QUESTION_COUNT,
                                   [level] * QUESTION_COUNT)
    prompts = _practice_prompts(rich, questions)
    if len(set(prompts)) != len(prompts):
        raise ValueError('Mashq va mustaqil sinov savollari takrorlanmasin.')

    payload = dict(title=lesson_title.strip()[:250], material=material, examples=examples[:6],
                   questions=questions, difficulty=level, skill='grammar', teaching=rich,
                   teaching_version=CURATED_TEACHING_VERSION)
    drills = grammar_drills.validate_drills(data['drills'], seed=topic_id)
    if not {'choose', 'order', 'gap'} <= {d['kind'] for d in drills}:
        raise ValueError('Drillarda choose, order va gap turlari bo‘lishi kerak.')
    return grammar_drills.with_drills(payload, drills)


def load_curated(data_dir: Path = DATA_DIR) -> dict[str, dict]:
    """Return {topic_id: payload} for every valid file; invalid files are logged and skipped."""
    if not data_dir.is_dir():
        logger.info("Curated grammar lessons: %s topilmadi, o'tkazib yuboriladi", data_dir)
        return {}
    payloads: dict[str, dict] = {}
    for path in sorted(data_dir.glob('*.json')):
        topic_id = path.stem
        if topic_id not in BY_ID:
            logger.warning("Curated grammar: %s syllabusda yo'q, o'tkazib yuboriladi", topic_id)
            continue
        try:
            data = json.loads(path.read_text(encoding='utf-8'))
            payloads[topic_id] = build_payload(topic_id, data)
        except Exception as exc:  # one bad file must not stop the others
            logger.warning("Curated grammar: %s noto'g'ri, o'tkazib yuboriladi: %s", topic_id, exc)
    return payloads


async def _upsert(session_factory, topic_id: str, payload: dict) -> bool:
    async with session_factory() as session:
        row = await session.get(GrammarSharedLesson, topic_id)
        if row is None:
            session.add(GrammarSharedLesson(topic_id=topic_id, payload=payload))
        elif row.payload == payload:
            return False
        else:
            row.payload = payload
            row.generated_at = dt.datetime.now(dt.timezone.utc)
        await session.commit()
        return True


async def seed_curated(session_factory, data_dir: Path = DATA_DIR) -> int:
    """Startup task; idempotent and never raises. Returns the number of rows written."""
    written = 0
    try:
        payloads = load_curated(data_dir)
        for topic_id, payload in payloads.items():
            try:
                if await _upsert(session_factory, topic_id, payload):
                    written += 1
                    logger.info("Curated grammar: %s saqlandi", topic_id)
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("Curated grammar: %s saqlanmadi", topic_id)
        if payloads:
            logger.info("Curated grammar tugadi: %d ta yozildi, %d ta fayl", written, len(payloads))
    except asyncio.CancelledError:
        raise
    except Exception:
        logger.exception("Curated grammar seeding to'xtadi")
    return written
