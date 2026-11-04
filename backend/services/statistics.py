"""Read-only progress diagnostics derived from persisted learning evidence."""
from __future__ import annotations

import math
from collections import defaultdict

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import DailyVocabulary, GrammarProgress, TestResult, User, Vocabulary, WritingSubmission
from services.daily_vocabulary import lesson_day, daily_plan
from services.grammar_course import TOPICS


def count_progress(completed: int, total: int) -> dict:
    return dict(completed=completed, total=total,
                percent=round(completed / total * 100, 1) if total else 0.0)


def trend(key: str, label: str, unit: str, points: list[dict]) -> dict:
    # Compare disjoint windows, so a middle attempt never occurs in both means.
    size = min(3, max(1, len(points) // 2))
    baseline = sum(p['score'] for p in points[:size]) / size if len(points) >= 2 else None
    current = sum(p['score'] for p in points[-size:]) / size if points else None
    change = round(current - baseline, 2) if baseline is not None else None
    if not points:
        diagnosis = 'Hali baholangan natija yo‘q. Birinchi mashqni bajaring.'
    elif len(points) < 2:
        diagnosis = 'Birinchi natija saqlandi. O‘sishni solishtirish uchun yana bir mashq bajaring.'
    elif change > 0:
        diagnosis = 'Natija yaxshilanmoqda. Shu yo‘nalishda mashqni davom ettiring.'
    elif change < 0:
        diagnosis = 'Oxirgi natijalar pastroq. Xatolarni ko‘rib chiqing va qayta mashq qiling.'
    else:
        diagnosis = 'Natija hozircha bir xil. Qiyin kelgan joylarga alohida mashq ajrating.'
    return dict(key=key, label=label, unit=unit, count=len(points),
                baseline=round(baseline, 2) if baseline is not None else None,
                current=round(current, 2) if current is not None else None,
                change=change, window_size=size if points else 0,
                history=points[-20:], diagnosis=diagnosis)


def valid_score(value, maximum: float) -> bool:
    return isinstance(value, (int, float)) and math.isfinite(value) and 0 <= value <= maximum


async def learning_statistics(session: AsyncSession, user: User) -> dict:
    # A successful practice and SRS mastery are deliberately separate counts.
    vocab_total = await session.scalar(select(func.count(Vocabulary.id)).where(Vocabulary.user_id == user.id))
    learned = await session.scalar(select(func.count(Vocabulary.id)).where(
        Vocabulary.user_id == user.id, Vocabulary.times_correct > 0))
    mastered = await session.scalar(select(func.count(Vocabulary.id)).where(
        Vocabulary.user_id == user.id, Vocabulary.status == 'mastered'))
    today = (await session.scalars(select(DailyVocabulary).where(
        DailyVocabulary.user_id == user.id, DailyVocabulary.day == lesson_day()))).all()
    planned_goal, _ = await daily_plan(session, user)
    grammar_done = await session.scalar(select(func.count(GrammarProgress.id)).where(
        GrammarProgress.user_id == user.id, GrammarProgress.completed_at.is_not(None),
        GrammarProgress.topic_id.in_([topic['id'] for topic in TOPICS])))

    submissions = (await session.execute(select(
        WritingSubmission.task_type, WritingSubmission.band_estimate, WritingSubmission.band_tr,
        WritingSubmission.band_cc, WritingSubmission.band_lr, WritingSubmission.band_gra,
        WritingSubmission.created_at
    ).where(WritingSubmission.user_id == user.id)
      .order_by(WritingSubmission.created_at, WritingSubmission.id))).all()
    writing = []
    for task in ('task1', 'task2'):
        rows = [row for row in submissions if row.task_type == task
                and valid_score(row.band_estimate, 9)]
        points = [dict(date=row.created_at.isoformat(), score=row.band_estimate) for row in rows]
        criteria = []
        for column, title in [('band_tr', 'Vazifaga javob'), ('band_cc', 'Mantiq va bog‘lanish'),
                              ('band_lr', 'Lug‘at boyligi'), ('band_gra', 'Grammatika')]:
            criteria.append(trend(column, title, 'band', [
                dict(date=row.created_at.isoformat(), score=getattr(row, column))
                for row in rows if valid_score(getattr(row, column), 9)]))
        writing.append({**trend(task, f'Task {task[-1]}', 'band', points), 'criteria': criteria})

    tests = (await session.scalars(select(TestResult).where(
        TestResult.user_id == user.id, TestResult.skill == 'listening',
        TestResult.is_completed.is_(True), TestResult.total_questions > 0
    ).order_by(TestResult.created_at, TestResult.id))).all()
    grouped = defaultdict(list)
    for test in tests:
        if valid_score(test.score_percent, 100):
            grouped[test.difficulty].append(dict(date=test.created_at.isoformat(), score=test.score_percent))
    # Keep the latest practiced level first; each level's history stays separate.
    levels = list(dict.fromkeys(test.difficulty for test in reversed(tests) if test.difficulty in grouped))
    listening = [trend(level, level, 'percent', grouped[level]) for level in levels]
    return dict(vocabulary=count_progress(learned, vocab_total), vocabulary_mastered=mastered,
                vocabulary_today=count_progress(sum(row.completed for row in today),
                                                max(planned_goal, len(today))),
                grammar=count_progress(grammar_done, len(TOPICS)), writing=writing,
                listening=listening, target_band=user.target_band)
