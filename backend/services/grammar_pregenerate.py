"""Background pre-generator: grammar_shared_lessons jadvalini to'ldiradi."""
from __future__ import annotations

import asyncio
import logging

from sqlalchemy import select

from models import GrammarSharedLesson
from services.ai_exercises import generate_exercise
from services.grammar_course import TOPICS

logger = logging.getLogger("selfeng.grammar_pregen")


async def pregenerate_missing(session_factory) -> None:
    """Startup da ishga tushadi; mavjud bo'lmagan shared lessonlarni
    15 soniya oraliq bilan generatsiya qiladi.

    Har restart da faqat yo'q bo'lganlarni to'ldiradi (idempotent).
    Rate limit: ~4 ta/daqiqa — AI provayderini haddan oshirmaslik uchun.
    """
    try:
        async with session_factory() as session:
            existing_ids = set(
                (await session.scalars(select(GrammarSharedLesson.topic_id))).all()
            )
        missing = [t for t in TOPICS if t["id"] not in existing_ids]
        if not missing:
            logger.info("Grammar shared cache to'liq (%d mavzu)", len(TOPICS))
            return
        logger.info("Grammar pre-generator: %d ta mavzu keshlanmagan", len(missing))
    except Exception:
        logger.exception("Grammar pre-generator: DB tekshiruvida xato")
        return

    for topic in missing:
        await asyncio.sleep(15)
        try:
            payload = await generate_exercise(
                "grammar", topic["level"], 5, topic["title"]
            )
            async with session_factory() as session:
                # Ikki parallel ishga tushirishda race condition bo'lmasin
                existing = await session.get(GrammarSharedLesson, topic["id"])
                if existing is None:
                    session.add(GrammarSharedLesson(topic_id=topic["id"], payload=payload))
                    await session.commit()
                    logger.debug("Grammar kesh: %s saqlandi", topic["id"])
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.warning("Grammar kesh: %s generatsiyasi muvaffaqiyatsiz", topic["id"])
