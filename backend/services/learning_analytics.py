"""Admin learning analytics: who is active, which grammar topics are hard, how practice is used.

Read-only aggregates over records the app already writes (XP events, grammar practice log,
mistakes, mastery, drill reports). No learner names or answers leave this module.
"""
from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import DrillReport, GrammarMastery, GrammarPracticeLog, Mistake, XpEvent
from services.grammar_course import BY_ID
from services.grammar_mastery import CRACK_DAYS

WINDOW_DAYS = 30
MIN_ANSWERS = 10      # a topic needs this many answers before its accuracy is ranked
TOP = 8


def hardest_topics(rows: list[tuple[str, int, int, int]], limit: int = TOP) -> list[dict[str, Any]]:
    """rows: (topic_id, learners, correct, total). Lowest accuracy first; small samples are left out."""
    ranked = []
    for topic_id, learners, correct, total in rows:
        if topic_id not in BY_ID or total < MIN_ANSWERS:
            continue
        ranked.append(dict(topic_id=topic_id, title=BY_ID[topic_id]['title'], level=BY_ID[topic_id]['level'],
                           learners=int(learners), answers=int(total), accuracy=round(correct / total * 100)))
    ranked.sort(key=lambda row: (row['accuracy'], -row['answers']))
    return ranked[:limit]


async def learning_overview(session: AsyncSession, today: dt.date) -> dict[str, Any]:
    since = today - dt.timedelta(days=WINDOW_DAYS - 1)

    async def active(days: int) -> int:
        return int(await session.scalar(select(func.count(func.distinct(XpEvent.user_id))).where(
            XpEvent.day > today - dt.timedelta(days=days))) or 0)

    practice = (await session.execute(
        select(GrammarPracticeLog.topic_id, func.count(func.distinct(GrammarPracticeLog.user_id)),
               func.sum(GrammarPracticeLog.correct), func.sum(GrammarPracticeLog.total))
        .where(GrammarPracticeLog.day >= since, GrammarPracticeLog.topic_id != '')
        .group_by(GrammarPracticeLog.topic_id))).all()
    sessions = dict((await session.execute(
        select(GrammarPracticeLog.source, func.count(func.distinct(GrammarPracticeLog.ref)))
        .where(GrammarPracticeLog.day >= since).group_by(GrammarPracticeLog.source))).all())

    topic = func.json_extract(Mistake.question, '$.topic_id')
    mistakes = (await session.execute(
        select(topic, func.count(Mistake.id), func.count(func.distinct(Mistake.user_id)))
        .where(Mistake.source == 'grammar', Mistake.resolved_at.is_(None), topic.is_not(None))
        .group_by(topic).order_by(func.count(Mistake.id).desc()).limit(TOP))).all()

    cracked = int(await session.scalar(select(func.count(GrammarMastery.id)).where(
        GrammarMastery.crowns > 0, GrammarMastery.practiced_on <= today - dt.timedelta(days=CRACK_DAYS))) or 0)
    crowned = int(await session.scalar(select(func.count(GrammarMastery.id)).where(GrammarMastery.crowns > 0)) or 0)
    open_reports = int(await session.scalar(select(func.count(DrillReport.id)).where(DrillReport.resolved_at.is_(None))) or 0)

    return dict(
        window_days=WINDOW_DAYS,
        active=dict(today=await active(1), week=await active(7), month=await active(WINDOW_DAYS)),
        sessions=dict(lesson=int(sessions.get('lesson', 0)), review=int(sessions.get('review', 0)),
                      story=int(sessions.get('story', 0))),
        hardest=hardest_topics([(t, learners, correct or 0, total or 0) for t, learners, correct, total in practice]),
        mistakes=[dict(topic_id=t, title=BY_ID[t]['title'] if t in BY_ID else t, open=int(count), learners=int(learners))
                  for t, count, learners in mistakes],
        crowns=dict(crowned_topics=crowned, cracked=cracked),
        open_reports=open_reports,
    )
