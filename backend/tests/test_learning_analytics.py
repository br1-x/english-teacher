import asyncio
import datetime as dt

import pytest
from fastapi import HTTPException

from deps import require_admin
from models import DrillReport, GrammarMastery, GrammarPracticeLog, Mistake, User, XpEvent
from services import learning_analytics as la
from test_daily_vocabulary import database_scenario

TODAY = dt.date(2026, 11, 27)


def test_hardest_topics_rank_by_accuracy_and_skip_small_samples():
    rows = [('a1-be', 3, 18, 20), ('a1-pronouns', 2, 6, 12), ('a1-word-order', 1, 1, 4), ('unknown-topic', 9, 0, 50)]
    ranked = la.hardest_topics(rows)
    assert [row['topic_id'] for row in ranked] == ['a1-pronouns', 'a1-be']
    assert ranked[0]['accuracy'] == 50 and ranked[0]['learners'] == 2 and ranked[0]['title']


def test_learning_overview_counts_activity_topics_mistakes_and_crowns():
    async def scenario(session, user):
        other = User(name='Second')
        session.add(other)
        await session.flush()
        session.add_all([
            XpEvent(user_id=user.id, source='grammar', ref='a', amount=5, day=TODAY),
            XpEvent(user_id=other.id, source='grammar', ref='b', amount=5, day=TODAY - dt.timedelta(days=5)),
            XpEvent(user_id=other.id, source='grammar', ref='c', amount=5, day=TODAY - dt.timedelta(days=40)),
            GrammarPracticeLog(user_id=user.id, ref='l1', topic_id='a1-be', source='lesson', day=TODAY, correct=4, total=10),
            GrammarPracticeLog(user_id=other.id, ref='s1', topic_id='a1-be', source='story', day=TODAY, correct=3, total=4),
            GrammarPracticeLog(user_id=other.id, ref='r1', topic_id='a1-be', source='review', day=TODAY - dt.timedelta(days=60),
                               correct=0, total=10),
            Mistake(user_id=user.id, source='grammar', fingerprint='m1', question={'topic_id': 'a1-be', 'prompt': 'x'}),
            Mistake(user_id=other.id, source='grammar', fingerprint='m2', question={'topic_id': 'a1-be', 'prompt': 'y'}),
            Mistake(user_id=other.id, source='grammar', fingerprint='m3', question={'prompt': 'old, no topic'}),
            GrammarMastery(user_id=user.id, topic_id='a1-be', crowns=2, practiced_on=TODAY - dt.timedelta(days=14)),
            GrammarMastery(user_id=other.id, topic_id='a1-be', crowns=1, practiced_on=TODAY),
            DrillReport(user_id=user.id, topic_id='a1-be', drill_key='ch:x', reason='answer', drill={}),
        ])
        await session.commit()
        data = await la.learning_overview(session, TODAY)
        assert data['active'] == {'today': 1, 'week': 2, 'month': 2}
        assert data['sessions'] == {'lesson': 1, 'review': 0, 'story': 1}  # the review is outside the window
        [hard] = data['hardest']
        assert hard['topic_id'] == 'a1-be' and hard['answers'] == 14 and hard['accuracy'] == 50 and hard['learners'] == 2
        assert data['mistakes'] == [{'topic_id': 'a1-be', 'title': hard['title'], 'open': 2, 'learners': 2}]
        assert data['crowns'] == {'crowned_topics': 2, 'cracked': 1} and data['open_reports'] == 1

    asyncio.run(database_scenario(scenario))


def test_learning_analytics_is_admin_only():
    with pytest.raises(HTTPException) as exc:
        asyncio.run(require_admin(User(name='Learner', is_admin=False)))
    assert exc.value.status_code == 403
