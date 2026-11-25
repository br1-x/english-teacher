"""Drill quality: learner reports about faulty grammar drills, the admin review and regeneration.

Learners flag a drill they think is wrong (bad Uzbek translation, wrong key, meaningless sentence).
Reports are keyed by grammar_drills._drill_key, so the same drill is grouped across learners and a
repeat report from one learner updates their row. Admins regenerate a topic's AI drills (replacing
the shared cache, which new lessons copy) or dismiss the reports. Learner attempts and progress are
never changed: open lessons keep the drills they already started with.
"""
from __future__ import annotations

import datetime as dt
from copy import deepcopy

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from models import DrillReport, GrammarSharedLesson
from services import grammar_drills
from services.grammar_course import BY_ID
from services.grammar_guidance import guidance_for

REASONS = ("translation", "answer", "meaningless", "other")
COMMENT_MAX = 500
KEY_MAX = 400


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


def drill_key(drill: dict) -> str:
    return grammar_drills._drill_key(drill)[:KEY_MAX]


async def record_report(session: AsyncSession, user_id: int, topic_id: str, drill: dict,
                        reason: str, comment: str) -> DrillReport:
    """Creates the learner's report or updates it (reason, comment, reopened); caller commits."""
    if reason not in REASONS:
        raise ValueError("Nomaʼlum sabab.")
    comment = " ".join((comment or "").split())[:COMMENT_MAX]
    key = drill_key(drill)
    report = await session.scalar(select(DrillReport).where(
        DrillReport.user_id == user_id, DrillReport.topic_id == topic_id, DrillReport.drill_key == key))
    if report is None:
        report = DrillReport(user_id=user_id, topic_id=topic_id, drill_key=key, reason=reason,
                             comment=comment, drill=deepcopy(drill))
        session.add(report)
    else:
        report.reason, report.comment, report.drill, report.resolved_at = reason, comment, deepcopy(drill), None
    return report


def _cached_keys(payload: dict | None) -> set[str]:
    return {drill_key(d) for d in grammar_drills.all_drills(payload)} if payload else set()


async def open_reports(session: AsyncSession) -> list[dict]:
    """Unresolved reports grouped per topic and drill, most reported first."""
    rows = (await session.scalars(select(DrillReport).where(DrillReport.resolved_at.is_(None))
                                  .order_by(DrillReport.created_at.desc()))).all()
    topic_ids = {row.topic_id for row in rows}
    lessons = {row.topic_id: row.payload for row in (await session.scalars(
        select(GrammarSharedLesson).where(GrammarSharedLesson.topic_id.in_(topic_ids)))).all()} if topic_ids else {}
    cached = {topic_id: _cached_keys(payload) for topic_id, payload in lessons.items()}
    groups: dict[tuple[str, str], dict] = {}
    for row in rows:
        group = groups.get((row.topic_id, row.drill_key))
        if group is None:
            topic = BY_ID.get(row.topic_id) or {}
            drill = row.drill or {}
            group = groups[(row.topic_id, row.drill_key)] = dict(
                topic_id=row.topic_id, title=topic.get("title", row.topic_id), level=topic.get("level"),
                drill_key=row.drill_key, drill=drill,
                source="local" if int(drill.get("id") or 0) > grammar_drills.LOCAL_ID_BASE else "ai",
                in_cache=row.drill_key in cached.get(row.topic_id, set()),
                count=0, reasons={}, comments=[], last_reported=row.created_at.isoformat() if row.created_at else None)
        group["count"] += 1
        group["reasons"][row.reason] = group["reasons"].get(row.reason, 0) + 1
        if row.comment and len(group["comments"]) < 10:
            group["comments"].append(row.comment)
    return sorted(groups.values(), key=lambda g: (-g["count"], g["topic_id"], g["drill_key"]))


async def resolve(session: AsyncSession, topic_id: str, key: str | None = None) -> int:
    """Marks open reports of a topic (or one of its drills) resolved; caller commits."""
    query = update(DrillReport).where(DrillReport.topic_id == topic_id, DrillReport.resolved_at.is_(None))
    if key is not None:
        query = query.where(DrillReport.drill_key == key)
    result = await session.execute(query.values(resolved_at=_now()))
    return result.rowcount or 0


async def _generate(topic: dict, payload: dict) -> list[dict]:
    """The same generation path as the background pre-generator (validated and blind-checked)."""
    return await grammar_drills.generate_drills(topic["title"], topic["level"], payload["teaching"],
                                                guidance_for(topic["id"]), seed=topic["id"])


async def regenerate_topic(session: AsyncSession, topic_id: str) -> dict:
    """Replaces the topic's cached AI drills and resolves its open reports.

    Raises LookupError when there is no cached lesson to attach drills to, and OllamaError/ValueError
    from generation, leaving the cache and reports untouched.
    """
    topic = BY_ID.get(topic_id)
    row = await session.get(GrammarSharedLesson, topic_id) if topic else None
    if row is None or not isinstance((row.payload or {}).get("teaching"), dict) or not row.payload["teaching"].get("formula"):
        raise LookupError("Bu mavzu uchun keshlangan dars yoʼq.")
    payload = deepcopy(row.payload)
    await session.commit()  # end the read transaction before the slow AI call
    drills = await _generate(topic, payload)
    await session.refresh(row)
    row.payload = grammar_drills.with_drills(row.payload, drills)
    resolved = await resolve(session, topic_id)
    await session.commit()
    return dict(topic_id=topic_id, drills=len(drills), resolved=resolved)
