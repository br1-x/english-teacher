"""Topic mastery crowns: earning rules, decay, repair, persistence and the weekly summary."""
import asyncio
import datetime as dt

from models import GrammarProgress, User
from services import grammar_mastery as m, grammar_weekly
from services.grammar_mastery import MasteryState
from test_daily_vocabulary import database_scenario

DAY = dt.date(2026, 11, 2)  # a Monday


def later(days):
    return DAY + dt.timedelta(days=days)


def test_first_crown_needs_a_passed_lesson_test():
    empty = MasteryState()
    assert m.apply_session(empty, 'lesson', 3, 5, DAY) == MasteryState(0, DAY, None)  # 60%: practice only
    assert m.apply_session(empty, 'review', 5, 5, DAY).crowns == 0  # reviews never give the first crown
    assert m.apply_session(empty, 'lesson', 4, 5, DAY) == MasteryState(1, DAY, DAY)
    assert m.apply_session(empty, 'lesson', 2, 5, DAY) == empty  # a poor session is not practice
    assert m.apply_session(empty, 'other', 5, 5, DAY) == empty and m.apply_session(empty, 'lesson', 0, 0, DAY) == empty


def test_later_crowns_need_rising_accuracy_and_one_crown_per_day():
    one = MasteryState(1, DAY, DAY)
    assert m.apply_session(one, 'lesson', 10, 10, DAY).crowns == 1  # same day: no second crown
    two = m.apply_session(one, 'review', 4, 5, later(1))
    assert two == MasteryState(2, later(1), later(1))
    assert m.apply_session(two, 'review', 4, 5, later(2)).crowns == 2  # crown 3 needs 85%
    assert m.apply_session(two, 'review', 1, 1, later(2)).crowns == 2  # a review needs two items of the topic
    three = m.apply_session(two, 'review', 6, 7, later(2))
    assert three.crowns == 3
    four = m.apply_session(three, 'lesson', 9, 10, later(3))
    assert four.crowns == 4
    assert m.apply_session(four, 'lesson', 18, 20, later(4)).crowns == 4  # crown 5 needs 95%
    five = m.apply_session(four, 'lesson', 20, 20, later(4))
    assert five.crowns == 5
    assert m.apply_session(five, 'lesson', 20, 20, later(5)) == MasteryState(5, later(5), later(4))  # capped


def test_idle_topics_crack_then_lose_crowns_but_never_below_one():
    three = MasteryState(3, DAY, DAY)
    assert m.decayed(three, later(13)) == (3, False)
    assert m.decayed(three, later(14)) == (3, True)
    assert m.decayed(three, later(27)) == (3, True)
    assert m.decayed(three, later(28)) == (2, True)
    assert m.decayed(three, later(42)) == (1, True)
    assert m.decayed(three, later(400)) == (1, True)
    assert m.decayed(MasteryState(), later(400)) == (0, False)
    view = m.view(three, later(20))
    assert view['cracked'] and view['days_idle'] == 20 and view['crowns'] == 3 and view['next_accuracy'] == 90


def test_practice_repairs_a_crack_and_keeps_decayed_crowns_lost():
    three = MasteryState(3, DAY, DAY)
    repaired = m.apply_session(three, 'review', 2, 3, later(30))  # 67%: enough to count as practice
    assert repaired == MasteryState(2, later(30), DAY)
    assert m.decayed(repaired, later(31)) == (2, False)
    # Repairing is the reward of that session; the next good session can earn a crown again.
    assert m.apply_session(three, 'lesson', 10, 10, later(30)).crowns == 2
    assert m.apply_session(repaired, 'lesson', 10, 10, later(31)).crowns == 3
    assert m.apply_session(three, 'lesson', 1, 3, later(30)) == three  # a failed session repairs nothing


def test_record_session_is_idempotent_and_backfills_completed_lessons():
    async def scenario(session, user):
        other = User(name='Other')
        session.add(other)
        session.add(GrammarProgress(user_id=user.id, topic_id='a1-be', best_score=100,
                                    completed_at=dt.datetime.combine(DAY, dt.time(6))))
        await session.commit()
        states = await m.load_states(session, user.id)
        assert states['a1-be'] == MasteryState(1, DAY, DAY)
        assert await m.load_states(session, other.id) == {}
        first = await m.record_session(session, user.id, 'a1-be', 'attempt-1', 'lesson', 5, 5, later(2))
        again = await m.record_session(session, user.id, 'a1-be', 'attempt-1', 'lesson', 5, 5, later(2))
        await session.commit()
        assert first == again == {'topic_id': 'a1-be', 'before': 1, 'after': 2}
        summary = await m.summary(session, user.id, later(20))
        assert summary['a1-be']['crowns'] == 2 and summary['a1-be']['cracked']
        assert await m.summary(session, other.id, later(20)) == {}

        weekly = await grammar_weekly.weekly_summary(session, user, later(3))
        assert (weekly['lessons'], weekly['crowns_gained'], weekly['perfect_lessons']) == (1, 1, 1)
        assert weekly['best_day'] == {'date': later(2).isoformat(), 'lessons': 1}
        assert (await grammar_weekly.weekly_summary(session, other, later(3)))['sessions'] == 0

    asyncio.run(database_scenario(scenario))


def test_weekly_summary_counts_sessions_and_a_perfect_week():
    rows = [
        ('a', 'lesson', later(0), 5, 5, 0, 1),
        ('b', 'review', later(1), 3, 4, 1, 1),
        ('c', 'lesson', later(1), 9, 10, 1, 2),
        ('d', 'review', later(1), 2, 2, 0, 0),  # two topics in one review session count once
        ('d', 'review', later(1), 1, 1, 2, 2),
    ]
    minutes = {later(i): 30 for i in range(7)}
    summary = grammar_weekly.summarize(rows, minutes, 20, DAY, later(6))
    assert (summary['lessons'], summary['reviews'], summary['sessions']) == (2, 2, 4)
    assert summary['accuracy'] == round(20 / 22 * 100) and summary['crowns_gained'] == 2
    assert summary['perfect_lessons'] == 2 and summary['best_day'] == {'date': later(1).isoformat(), 'lessons': 3}
    assert summary['perfect_week'] and summary['goal_days_met'] == 7
    midweek = grammar_weekly.summarize(rows, minutes, 20, DAY, later(2))
    assert not midweek['perfect_week'] and midweek['on_track'] and midweek['days'][3]['goal_met'] is None
    missed = grammar_weekly.summarize(rows, {**minutes, later(4): 5}, 20, DAY, later(6))
    assert not missed['perfect_week'] and missed['goal_days_met'] == 6
    assert not grammar_weekly.summarize([], minutes, 0, DAY, later(6))['perfect_week']  # no goal set
    assert grammar_weekly.summarize([], {}, 20, DAY, later(6))['accuracy'] is None
