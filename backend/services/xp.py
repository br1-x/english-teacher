"""XP derived idempotently from persisted learning evidence, levels and the weekly league."""
from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from models import DailyVocabulary, GrammarProgress, Mistake, TestResult, User, WritingSubmission, XpEvent
from services.engagement import _local_day, week_start
from services.study_clock import study_day

XP = {'word': 10, 'daily': 20, 'writing': 25, 'grammar': 20, 'mistake': 5, 'test_base': 5, 'test_per_correct': 2, 'test_max': 50}
FIRST_LEVEL_XP = 100
LEVEL_STEP_XP = 50
LABELS = {
    'test': 'Test', 'word': 'Kunlik so‘z', 'daily': 'Kunlik dars yakunlandi', 'writing': 'Writing',
    'grammar': 'Grammatika mavzusi', 'mistake': 'Xato tuzatildi', 'quest': 'Kunlik vazifa', 'game': '60 soniya o‘yini', 'duel': 'Duel g‘alabasi', 'level_test': 'Daraja testi',
    'referral': 'Doʼst taklifi', 'bot_quiz': 'Telegram savoli',
    'chest': 'Kunlik sandiq',
    'reading_bank': 'Reading testi', 'reading_drill': 'Reading savol turi', 'skimming': 'Skimming',
    'dictation': 'Diktant', 'collocation': 'Kollokatsiya oʼyini', 'paraphrase': 'Parafraz zanjiri',
    'reading_challenge': 'Reading chaqiruvi gʼalabasi',
    'weekly_goal': 'Haftalik maqsad',
    'grammar_review': 'Xatolar ustida ishlash',
    'grammar_story': 'Grammatika hikoyasi',
}


def level_for(total: int) -> dict[str, int]:
    """Level n needs 100 + 50·(n-1) more XP than level n-1."""
    level, need, remaining = 1, FIRST_LEVEL_XP, max(0, total)
    while remaining >= need:
        remaining -= need
        level += 1
        need += LEVEL_STEP_XP
    return {'level': level, 'xp_in_level': remaining, 'xp_for_next': need}


async def award(session: AsyncSession, user_id: int, source: str, ref: str, amount: int, day: dt.date) -> bool:
    """Insert one XP event; returns False when this (source, ref) was already awarded."""
    result = await session.execute(insert(XpEvent).values(
        user_id=user_id, source=source, ref=ref[:120], amount=amount, day=day).on_conflict_do_nothing())
    return bool(result.rowcount)


async def _candidates(session: AsyncSession, user_id: int) -> list[tuple[str, str, int, dt.date]]:
    rows: list[tuple[str, str, int, dt.date]] = []
    for id_, correct, created in await session.execute(
            select(TestResult.id, TestResult.correct_count, TestResult.created_at).where(TestResult.user_id == user_id)):
        amount = min(XP['test_max'], XP['test_base'] + XP['test_per_correct'] * (correct or 0))
        rows.append(('test', str(id_), amount, _local_day(created)))
    by_day: dict[dt.date, list[bool]] = {}
    for id_, day, completed in await session.execute(
            select(DailyVocabulary.id, DailyVocabulary.day, DailyVocabulary.completed).where(DailyVocabulary.user_id == user_id)):
        by_day.setdefault(day, []).append(bool(completed))
        if completed:
            rows.append(('word', str(id_), XP['word'], day))
    rows += [('daily', day.isoformat(), XP['daily'], day) for day, done in by_day.items() if done and all(done)]
    for id_, created in await session.execute(
            select(WritingSubmission.id, WritingSubmission.created_at).where(WritingSubmission.user_id == user_id)):
        rows.append(('writing', str(id_), XP['writing'], _local_day(created)))
    for topic, completed in await session.execute(select(GrammarProgress.topic_id, GrammarProgress.completed_at).where(
            GrammarProgress.user_id == user_id, GrammarProgress.completed_at.is_not(None))):
        rows.append(('grammar', topic, XP['grammar'], _local_day(completed)))
    for id_, resolved in await session.execute(select(Mistake.id, Mistake.resolved_at).where(
            Mistake.user_id == user_id, Mistake.resolved_at.is_not(None))):
        rows.append(('mistake', str(id_), XP['mistake'], _local_day(resolved)))
    return rows


async def sync_xp(session: AsyncSession, user_id: int) -> int:
    """Award XP for every recorded action that has none yet. Safe to call any number of times."""
    existing = {(source, ref) for source, ref in await session.execute(
        select(XpEvent.source, XpEvent.ref).where(XpEvent.user_id == user_id))}
    added = 0
    for source, ref, amount, day in await _candidates(session, user_id):
        if (source, ref) not in existing:
            added += await award(session, user_id, source, ref, amount, day)
    if added:
        await session.commit()
    return added


async def xp_summary(session: AsyncSession, user: User, today: dt.date | None = None) -> dict[str, Any]:
    today = today or study_day()
    await sync_xp(session, user.id)
    total = int(await session.scalar(select(func.coalesce(func.sum(XpEvent.amount), 0)).where(XpEvent.user_id == user.id)) or 0)
    weekly = int(await session.scalar(select(func.coalesce(func.sum(XpEvent.amount), 0)).where(
        XpEvent.user_id == user.id, XpEvent.day >= week_start(today))) or 0)
    today_xp = int(await session.scalar(select(func.coalesce(func.sum(XpEvent.amount), 0)).where(
        XpEvent.user_id == user.id, XpEvent.day == today)) or 0)
    recent = (await session.execute(select(XpEvent.source, XpEvent.amount, XpEvent.day).where(XpEvent.user_id == user.id)
                                    .order_by(XpEvent.day.desc(), XpEvent.id.desc()).limit(8))).all()
    return {'total_xp': total, 'weekly_xp': weekly, 'today_xp': today_xp, **level_for(total),
            'recent': [{'label': LABELS.get(source, source), 'amount': amount, 'date': day.isoformat()} for source, amount, day in recent]}


async def league(session: AsyncSession, viewer: User, today: dt.date | None = None, limit: int = 30) -> dict[str, Any]:
    """Weekly XP ranking (Monday–Sunday, Tashkent). Exposes display names and levels only."""
    today = today or study_day()
    start = week_start(today)
    users = (await session.scalars(select(User))).all()
    for user in users:
        await sync_xp(session, user.id)
    weekly = dict((await session.execute(select(XpEvent.user_id, func.sum(XpEvent.amount))
                                         .where(XpEvent.day >= start, XpEvent.day <= today).group_by(XpEvent.user_id))).all())
    totals = dict((await session.execute(select(XpEvent.user_id, func.sum(XpEvent.amount)).group_by(XpEvent.user_id))).all())
    ranked = sorted((user for user in users if weekly.get(user.id) or user.id == viewer.id),
                    key=lambda user: (-int(weekly.get(user.id) or 0), user.id))
    rows = [{'rank': index + 1, 'name': user.name, 'level': level_for(int(totals.get(user.id) or 0))['level'],
             'weekly_xp': int(weekly.get(user.id) or 0), 'is_me': user.id == viewer.id}
            for index, user in enumerate(ranked)]
    me = next(row for row in rows if row['is_me'])
    shown = rows[:limit] + ([me] if me['rank'] > limit else [])
    return {'week_start': start.isoformat(), 'week_end': (start + dt.timedelta(days=6)).isoformat(),
            'days_left': 6 - today.weekday(), 'participants': len(rows), 'me': me, 'rows': shown}
