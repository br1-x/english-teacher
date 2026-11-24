"""Three study-plan tasks per day, weighted toward the weakest IELTS skill and the exam countdown.

The tasks are chosen once per study day and stored (`daily_task_plans`), so a finished task never
swaps out when the band estimate moves. Whether a task is done is read live from the learning
records the activity already writes (tests, attempts, submissions, completed words), so nothing
has to be ticked by hand.
"""
from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    DailyTaskPlan, DailyVocabulary, GrammarProgress, LearningAttempt, Mistake, MockAttempt, ReadingBankAttempt,
    SpeakingAttempt, TestResult, User, Vocabulary, WritingSubmission,
)
from services import band_prediction
from services.engagement import day_bounds
from services.plan import horizon_days
from services.study_clock import study_day

TASKS: dict[str, dict[str, str]] = {
    'vocab_review': {'title': 'Soʼzlarni takrorlash', 'emoji': '🔁', 'path': '/vocabulary?tab=review'},
    'daily_words': {'title': 'Kunlik yangi soʼzlar', 'emoji': '🔤', 'path': '/vocabulary'},
    'grammar': {'title': 'Grammatika darsi', 'emoji': '🧩', 'path': '/grammar'},
    'reading': {'title': 'Reading testi', 'emoji': '📖', 'path': '/practise/reading-tests'},
    'listening': {'title': 'Listening mashqi', 'emoji': '🎧', 'path': '/listening'},
    'writing': {'title': 'Writing topshirigʼi', 'emoji': '✍️', 'path': '/writing'},
    'speaking': {'title': 'Speaking mashqi', 'emoji': '🔊', 'path': '/practise/speaking'},
    'mistakes': {'title': 'Xatolar daftari', 'emoji': '📝', 'path': '/mistakes'},
    'mock': {'title': 'Mock test boʼlimi', 'emoji': '⏱️', 'path': '/practise/mock'},
}
DAILY_WORDS_DONE = 5
FINAL_WEEK_DAYS = 7
SPRINT_DAYS = 30


def countdown_text(days_left: int | None) -> str | None:
    """`days_left` excludes the exam day itself (0 = the exam is today)."""
    if days_left is None or days_left < 0:
        return None
    if days_left == 0:
        return 'Imtihon — bugun! Omad!'
    return f'Imtihoningizga {days_left} kun qoldi'


def exam_days_left(user: User, today: dt.date) -> int | None:
    return horizon_days(user.exam_date, today) - 1 if user.exam_date else None


def skill_order(prediction: dict[str, Any], skills: tuple[str, ...]) -> list[tuple[str, str]]:
    """(skill, reason) from the weakest: unmeasured skills first, then the lowest estimated bands."""
    order: list[tuple[str, str]] = [(row['skill'], 'Hali baholanmagan — birinchi natijangizni oling')
                                    for row in prediction['missing'] if row['skill'] in skills]
    measured = sorted((row for row in prediction['skills'] if row['band'] is not None and row['skill'] in skills),
                      key=lambda row: row['band'])
    weakest = prediction['weakest']
    for row in measured:
        if weakest and row['skill'] == weakest['skill']:
            reason = f"Eng zaif joyingiz: {weakest['title']} (band {row['band']:.1f})"
        else:
            reason = f"Hozirgi taxmin: band {row['band']:.1f}"
        order.append((row['skill'], reason))
    return order


def choose_tasks(*, today: dt.date, days_left: int | None, goal_type: str, due_reviews: int,
                 prediction: dict[str, Any]) -> list[dict[str, str]]:
    skills = band_prediction.SKILLS if goal_type == 'ielts' else ('reading', 'listening')
    ranked = skill_order(prediction, skills) or [(skills[today.toordinal() % len(skills)], 'Bugungi boʼlim')]
    vocabulary = ({'key': 'vocab_review', 'reason': f'{due_reviews} ta soʼz takrorlash vaqti keldi'} if due_reviews
                  else {'key': 'daily_words', 'reason': f'Kamida {DAILY_WORDS_DONE} ta yangi soʼz'})
    first = {'key': ranked[0][0], 'reason': ranked[0][1]}
    if days_left is not None and 0 < days_left <= FINAL_WEEK_DAYS:
        # Final week: no new topics, only exam-format practice and fixing old mistakes.
        third = ({'key': 'mock', 'reason': 'Soʼnggi hafta: imtihon formatida mashq'} if today.toordinal() % 2
                 else {'key': 'mistakes', 'reason': 'Soʼnggi hafta: eski xatolarni yoping'})
        return [first, third, vocabulary]
    second_skill = ({'key': ranked[1][0], 'reason': ranked[1][1]} if len(ranked) > 1 else None)
    grammar = {'key': 'grammar', 'reason': 'Grammatika yoʼlidagi keyingi mavzu'}
    if days_left is not None and 0 < days_left <= SPRINT_DAYS:
        third = second_skill or grammar
    else:
        # Further out the grammar path alternates with the second-weakest skill.
        third = grammar if today.toordinal() % 2 or second_skill is None else second_skill
    return [first, vocabulary, third]


async def _done(session: AsyncSession, user_id: int, key: str, today: dt.date) -> bool:
    start, end = day_bounds(today)

    async def exists(model, *conditions) -> bool:
        return bool(await session.scalar(select(func.count()).select_from(model).where(model.user_id == user_id, *conditions)))

    if key == 'daily_words':
        return int(await session.scalar(select(func.count(DailyVocabulary.id)).where(
            DailyVocabulary.user_id == user_id, DailyVocabulary.day == today,
            DailyVocabulary.completed.is_(True))) or 0) >= DAILY_WORDS_DONE
    if key == 'vocab_review':
        # A review moves the card's next date forward and stamps updated_at.
        return await exists(Vocabulary, Vocabulary.updated_at >= start, Vocabulary.updated_at < end,
                            Vocabulary.times_seen > 0, Vocabulary.due_at > today)
    if key == 'grammar':
        return (await exists(LearningAttempt, LearningAttempt.kind == 'grammar', LearningAttempt.result.is_not(None),
                             LearningAttempt.created_at >= start, LearningAttempt.created_at < end)
                or await exists(GrammarProgress, GrammarProgress.completed_at >= start, GrammarProgress.completed_at < end))
    if key in ('reading', 'listening'):
        if await exists(TestResult, TestResult.skill == key, TestResult.created_at >= start, TestResult.created_at < end):
            return True
        return key == 'reading' and await exists(ReadingBankAttempt, ReadingBankAttempt.created_at >= start,
                                                 ReadingBankAttempt.created_at < end)
    if key == 'writing':
        return await exists(WritingSubmission, WritingSubmission.created_at >= start, WritingSubmission.created_at < end)
    if key == 'speaking':
        return await exists(SpeakingAttempt, SpeakingAttempt.created_at >= start, SpeakingAttempt.created_at < end)
    if key == 'mistakes':
        return await exists(Mistake, Mistake.last_correct.is_not(None), Mistake.updated_at >= start, Mistake.updated_at < end)
    if key == 'mock':
        return await exists(MockAttempt, MockAttempt.created_at >= start, MockAttempt.created_at < end)
    return False


async def daily_plan(session: AsyncSession, user: User, today: dt.date | None = None) -> dict[str, Any]:
    today = today or study_day()
    days_left = exam_days_left(user, today)
    stored = await session.scalar(select(DailyTaskPlan.tasks).where(DailyTaskPlan.user_id == user.id, DailyTaskPlan.day == today))
    if stored is None:
        due = int(await session.scalar(select(func.count(Vocabulary.id)).where(
            Vocabulary.user_id == user.id, Vocabulary.status != 'skipped', Vocabulary.due_at <= today)) or 0)
        prediction = await band_prediction.band_prediction(session, user, today)
        tasks = choose_tasks(today=today, days_left=days_left, goal_type=user.goal_type or 'ielts',
                             due_reviews=due, prediction=prediction)
        # A concurrent request may store the day first; both then read the same row.
        await session.execute(insert(DailyTaskPlan).values(user_id=user.id, day=today, tasks=tasks)
                              .on_conflict_do_nothing(index_elements=['user_id', 'day']))
        await session.commit()
        stored = await session.scalar(select(DailyTaskPlan.tasks).where(DailyTaskPlan.user_id == user.id,
                                                                        DailyTaskPlan.day == today))
    rows = [{'key': task['key'], **TASKS[task['key']], 'reason': task['reason'],
             'done': await _done(session, user.id, task['key'], today)} for task in stored if task['key'] in TASKS]
    return {'day': today.isoformat(), 'exam_date': user.exam_date.isoformat() if user.exam_date else None,
            'days_left': days_left, 'countdown': countdown_text(days_left), 'tasks': rows,
            'done': sum(row['done'] for row in rows), 'total': len(rows)}
