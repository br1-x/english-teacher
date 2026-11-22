"""Three daily quests chosen from the learner's plan and weak skills; progress comes from real activity."""
from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from crud import get_current_plan_day
from models import DailyQuest, DailyVocabulary, Mistake, SkillStat, TestResult, User, WritingSubmission
from services import mistakes
from services.engagement import day_bounds, daily_minutes
from services.study_clock import study_day
from services.xp import award

SKILLS = ('listening', 'reading', 'grammar', 'writing')
SKILL_NAMES = {'listening': 'Listening', 'reading': 'Reading', 'grammar': 'Grammar', 'writing': 'Writing'}
SKILL_PATHS = {'listening': '/listening', 'reading': '/reading', 'grammar': '/grammar-test', 'writing': '/writing'}
REWARD = {'words': 20, 'skill': 30, 'minutes': 20, 'mistakes': 25}


async def _focus_skill(session: AsyncSession, user: User, today: dt.date) -> str:
    plan = await get_current_plan_day(session, user.id)
    for skill in (plan.focus_skills if plan else []) or []:
        if skill in SKILLS:
            return skill
    stats = {row.skill: row for row in (await session.scalars(select(SkillStat).where(SkillStat.user_id == user.id))).all()}
    # Untried skills first, then the least accurate; rotate ties by date so days differ.
    order = sorted(SKILLS, key=lambda s: (stats[s].attempts > 0 if s in stats else False,
                                          stats[s].accuracy if s in stats else 0, (SKILLS.index(s) + today.toordinal()) % 4))
    return order[0]


async def ensure_quests(session: AsyncSession, user: User, today: dt.date) -> list[DailyQuest]:
    existing = (await session.scalars(select(DailyQuest).where(DailyQuest.user_id == user.id, DailyQuest.day == today)
                                      .order_by(DailyQuest.id))).all()
    if existing:
        return list(existing)
    skill = await _focus_skill(session, user, today)
    open_mistakes = await session.scalar(select(func.count(Mistake.id)).where(
        Mistake.user_id == user.id, Mistake.resolved_at.is_(None), mistakes.visible())) or 0
    minutes = max(10, min(30, round((user.daily_study_minutes or 30) / 3 / 5) * 5))
    plan = [('words', 5), (f'skill:{skill}', 1), ('mistakes', 3) if open_mistakes >= 3 else ('minutes', minutes)]
    for kind, target in plan:
        await session.execute(insert(DailyQuest).values(
            user_id=user.id, day=today, kind=kind, target=target, reward_xp=REWARD[kind.split(':')[0]]).on_conflict_do_nothing())
    await session.commit()
    return list((await session.scalars(select(DailyQuest).where(DailyQuest.user_id == user.id, DailyQuest.day == today)
                                       .order_by(DailyQuest.id))).all())


async def _progress(session: AsyncSession, user: User, quest: DailyQuest, today: dt.date) -> int:
    start, end = day_bounds(today)
    kind = quest.kind.split(':')
    if kind[0] == 'words':
        return int(await session.scalar(select(func.count(DailyVocabulary.id)).where(
            DailyVocabulary.user_id == user.id, DailyVocabulary.day == today, DailyVocabulary.completed.is_(True))) or 0)
    if kind[0] == 'skill' and kind[1] == 'writing':
        return int(await session.scalar(select(func.count(WritingSubmission.id)).where(
            WritingSubmission.user_id == user.id, WritingSubmission.created_at >= start, WritingSubmission.created_at < end)) or 0)
    if kind[0] == 'skill':
        return int(await session.scalar(select(func.count(TestResult.id)).where(
            TestResult.user_id == user.id, TestResult.skill == kind[1],
            TestResult.created_at >= start, TestResult.created_at < end)) or 0)
    if kind[0] == 'mistakes':
        return int(await session.scalar(select(func.count(Mistake.id)).where(
            Mistake.user_id == user.id, Mistake.resolved_at >= start, Mistake.resolved_at < end)) or 0)
    return (await daily_minutes(session, user.id, today)).get(today, 0)


def _describe(quest: DailyQuest) -> dict[str, str]:
    kind = quest.kind.split(':')
    if kind[0] == 'words':
        return {'title': f'{quest.target} ta yangi so‘z o‘rganing', 'icon': '📖', 'path': '/vocabulary'}
    if kind[0] == 'skill':
        return {'title': f'1 ta {SKILL_NAMES[kind[1]]} mashqini bajaring', 'icon': '🎯', 'path': SKILL_PATHS[kind[1]]}
    if kind[0] == 'mistakes':
        return {'title': f'Xatolar daftaridan {quest.target} ta savolni tuzating', 'icon': '🛠️', 'path': '/mistakes'}
    return {'title': f'{quest.target} daqiqa shug‘ullaning', 'icon': '⏱️', 'path': '/today'}


async def daily_quests(session: AsyncSession, user: User, today: dt.date | None = None) -> dict[str, Any]:
    """Return today's quests; completing one awards its bonus XP exactly once."""
    today = today or study_day()
    quests = await ensure_quests(session, user, today)
    rows = []
    for quest in quests:
        progress = await _progress(session, user, quest, today)
        just_completed = False
        if progress >= quest.target and quest.completed_at is None:
            quest.completed_at = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
            just_completed = await award(session, user.id, 'quest', str(quest.id), quest.reward_xp, today)
        rows.append({'id': quest.id, 'kind': quest.kind, 'target': quest.target, 'progress': min(progress, quest.target),
                     'reward_xp': quest.reward_xp, 'completed': quest.completed_at is not None,
                     'just_completed': just_completed, **_describe(quest)})
    await session.commit()
    return {'day': today.isoformat(), 'quests': rows, 'all_completed': all(row['completed'] for row in rows)}
