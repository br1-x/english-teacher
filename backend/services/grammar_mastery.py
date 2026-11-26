"""Topic mastery crowns (1-5) for the grammar path.

Rules (pure functions below, unit-tested in tests/test_grammar_mastery.py):

* Crown 1: pass the topic's lesson test (at least 80%). Lessons finished before crowns existed
  count as crown 1 from the day they were completed.
* Crowns 2-5: one more crown for a later practice session of the topic (a lesson retake, a
  mistake review with at least two items of the topic, or a finished grammar story) with accuracy
  of at least 80/85/90/95%.
  A topic earns at most one crown per study day, so crowns reward spaced practice, not grinding.
* Decay: a topic not practised for 14 days is "cracked" (zaiflashgan). Every further 14 days
  without practice costs one crown, never below one.
* Any session with at least 60% accuracy counts as practice: it repairs a cracked topic (the
  crowns that already decayed stay lost) and restarts the 14-day clock. Repairing a crack is that
  session's reward; the next good session can earn a crown again.
"""
from __future__ import annotations

import datetime as dt
from dataclasses import dataclass, replace
from typing import Any

from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from models import GrammarMastery, GrammarPracticeLog, GrammarProgress
from services.engagement import _local_day

MAX_CROWNS = 5
# Accuracy needed in one session to reach crown n.
REQUIRED_ACCURACY = {1: 0.80, 2: 0.80, 3: 0.85, 4: 0.90, 5: 0.95}
# Smallest session that can earn a crown, per source.
MIN_ITEMS = {'lesson': 1, 'review': 2, 'story': 3}
PRACTICE_ACCURACY = 0.60
CRACK_DAYS = 14
DROP_EVERY_DAYS = 14
SOURCES = ('lesson', 'review', 'story')


@dataclass(frozen=True)
class MasteryState:
    crowns: int = 0
    practiced_on: dt.date | None = None
    crown_on: dt.date | None = None


def idle_days(state: MasteryState, today: dt.date) -> int:
    return max(0, (today - state.practiced_on).days) if state.practiced_on else 0


def decayed(state: MasteryState, today: dt.date) -> tuple[int, bool]:
    """(crowns after decay, cracked) on `today`; stored rows are only rewritten on practice."""
    if state.crowns <= 0 or state.practiced_on is None:
        return max(0, state.crowns), False
    idle = idle_days(state, today)
    if idle < CRACK_DAYS:
        return state.crowns, False
    lost = (idle - CRACK_DAYS) // DROP_EVERY_DAYS
    return max(1, state.crowns - lost), True


def apply_session(state: MasteryState, source: str, correct: int, total: int, today: dt.date) -> MasteryState:
    """The topic's state after one finished lesson test or review session."""
    if source not in SOURCES or total <= 0:
        return state
    accuracy = max(0, min(correct, total)) / total
    if accuracy < PRACTICE_ACCURACY:
        return state
    crowns, cracked = decayed(state, today)
    practised = replace(state, crowns=crowns, practiced_on=today)
    target = crowns + 1
    if (cracked or target > MAX_CROWNS
            or (crowns == 0 and source != 'lesson')
            or total < MIN_ITEMS[source]
            or accuracy < REQUIRED_ACCURACY[target]
            or (crowns > 0 and state.crown_on == today)):
        return practised
    return replace(practised, crowns=target, crown_on=today)


def view(state: MasteryState, today: dt.date) -> dict[str, Any]:
    crowns, cracked = decayed(state, today)
    target = crowns + 1
    return {
        'crowns': crowns,
        'cracked': cracked,
        'days_idle': idle_days(state, today) if state.practiced_on else None,
        'practiced_on': state.practiced_on.isoformat() if state.practiced_on else None,
        'max': MAX_CROWNS,
        # What the next crown needs, for the topic card.
        'next_accuracy': round(REQUIRED_ACCURACY[target] * 100) if target <= MAX_CROWNS else None,
    }


# --------------------------------------------------------------------------- persistence

async def load_states(session: AsyncSession, user_id: int) -> dict[str, MasteryState]:
    """Stored crowns plus completed lessons that predate crowns (counted as crown 1)."""
    states = {row.topic_id: MasteryState(row.crowns, row.practiced_on, row.crown_on) for row in (await session.scalars(
        select(GrammarMastery).where(GrammarMastery.user_id == user_id))).all()}
    for topic_id, completed in await session.execute(select(GrammarProgress.topic_id, GrammarProgress.completed_at).where(
            GrammarProgress.user_id == user_id, GrammarProgress.completed_at.is_not(None))):
        if topic_id not in states:
            day = _local_day(completed)
            states[topic_id] = MasteryState(1, day, day)
    return states


async def summary(session: AsyncSession, user_id: int, today: dt.date) -> dict[str, dict[str, Any]]:
    return {topic_id: view(state, today) for topic_id, state in (await load_states(session, user_id)).items()}


async def record_session(session: AsyncSession, user_id: int, topic_id: str, ref: str, source: str,
                         correct: int, total: int, today: dt.date) -> dict[str, Any]:
    """Logs one finished session of a topic and updates its crowns, once per (ref, topic).

    The caller holds the learner's lock and commits. An empty topic_id logs the session for the
    weekly summary without touching crowns (old mistakes whose topic is unknown).
    """
    existing = await session.scalar(select(GrammarPracticeLog).where(
        GrammarPracticeLog.user_id == user_id, GrammarPracticeLog.ref == ref[:64], GrammarPracticeLog.topic_id == topic_id))
    if existing is not None:
        return {'topic_id': topic_id, 'before': existing.crowns_before, 'after': existing.crowns_after}
    before_state = after_state = MasteryState()
    if topic_id:
        row = await session.scalar(select(GrammarMastery).where(
            GrammarMastery.user_id == user_id, GrammarMastery.topic_id == topic_id))
        if row is None:
            before_state = (await load_states(session, user_id)).get(topic_id, MasteryState())
            row = GrammarMastery(user_id=user_id, topic_id=topic_id, crowns=before_state.crowns,
                                 practiced_on=before_state.practiced_on, crown_on=before_state.crown_on)
            session.add(row)
        else:
            before_state = MasteryState(row.crowns, row.practiced_on, row.crown_on)
        after_state = apply_session(before_state, source, correct, total, today)
        row.crowns, row.practiced_on, row.crown_on = after_state.crowns, after_state.practiced_on, after_state.crown_on
        row.updated_at = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    before = decayed(before_state, today)[0]
    after = after_state.crowns if topic_id else 0
    await session.execute(insert(GrammarPracticeLog).values(
        user_id=user_id, ref=ref[:64], topic_id=topic_id, source=source, day=today, correct=correct, total=total,
        crowns_before=before, crowns_after=after).on_conflict_do_nothing())
    return {'topic_id': topic_id, 'before': before, 'after': after}
