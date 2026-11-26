"""The daily plan's grammar slot follows the learner's own grammar state."""
import asyncio
import datetime as dt

from models import GrammarMastery, GrammarPracticeLog, GrammarProgress, LearningAttempt
from services import daily_tasks
from test_daily_vocabulary import database_scenario

TODAY = dt.date(2026, 11, 27)
PREDICTION = {'missing': [], 'weakest': {'skill': 'writing', 'title': 'Writing'},
              'skills': [{'skill': 'writing', 'band': 5.5}, {'skill': 'reading', 'band': 6.5}]}


def test_grammar_task_priorities():
    cracked = {'topic_id': 'a1-be', 'title': 'To be', 'days': 20}
    story = {'topic_id': 'a1-pronouns', 'title': 'Pronouns'}
    assert daily_tasks.grammar_task(today=TODAY, grammar_due=4, cracked=cracked)['key'] == 'grammar_review'
    repair = daily_tasks.grammar_task(today=TODAY, cracked=cracked, story_topic=story)
    assert repair['key'] == 'grammar_repair' and repair['path'] == '/grammar/story/a1-be' and '20 kundan' in repair['reason']
    story_day = next(TODAY + dt.timedelta(days=n) for n in range(3)
                     if (TODAY + dt.timedelta(days=n)).toordinal() % daily_tasks.STORY_EVERY_DAYS == 0)
    assert daily_tasks.grammar_task(today=story_day, story_topic=story)['key'] == 'grammar_story'
    assert daily_tasks.grammar_task(today=story_day + dt.timedelta(days=1), story_topic=story)['key'] == 'grammar'
    assert daily_tasks.grammar_task(today=TODAY)['key'] == 'grammar'


def test_due_mistakes_and_cracked_topics_always_get_the_grammar_slot():
    for day in (TODAY, TODAY + dt.timedelta(days=1)):  # both sides of the grammar/skill alternation
        for grammar in ({'key': 'grammar_review', 'reason': 'r'}, {'key': 'grammar_repair', 'reason': 'r'}):
            tasks = daily_tasks.choose_tasks(today=day, days_left=None, goal_type='ielts', due_reviews=0,
                                             prediction=PREDICTION, grammar=grammar)
            assert tasks[2]['key'] == grammar['key']


def test_plan_offers_repair_of_the_most_faded_topic_and_ticks_it_after_a_story():
    async def scenario(session, user):
        session.add_all([
            GrammarProgress(user_id=user.id, topic_id='a1-be', best_score=90, completed_at=dt.datetime(2026, 10, 1)),
            GrammarProgress(user_id=user.id, topic_id='a1-pronouns', best_score=90, completed_at=dt.datetime(2026, 10, 20)),
            GrammarMastery(user_id=user.id, topic_id='a1-be', crowns=2, practiced_on=dt.date(2026, 10, 1)),
            GrammarMastery(user_id=user.id, topic_id='a1-pronouns', crowns=1, practiced_on=dt.date(2026, 11, 1)),
        ])
        await session.commit()
        plan = await daily_tasks.daily_plan(session, user, TODAY)
        repair = next(task for task in plan['tasks'] if task['key'] == 'grammar_repair')
        assert repair['path'] == '/grammar/story/a1-be' and not repair['done']

        session.add(GrammarPracticeLog(user_id=user.id, ref='story-1', topic_id='a1-pronouns', source='story', day=TODAY))
        await session.commit()
        plan = await daily_tasks.daily_plan(session, user, TODAY)
        assert not next(t for t in plan['tasks'] if t['key'] == 'grammar_repair')['done']  # another topic
        session.add(GrammarPracticeLog(user_id=user.id, ref='story-2', topic_id='a1-be', source='story', day=TODAY))
        await session.commit()
        plan = await daily_tasks.daily_plan(session, user, TODAY)
        assert next(t for t in plan['tasks'] if t['key'] == 'grammar_repair')['done']

    asyncio.run(database_scenario(scenario))


def test_story_suggestion_skips_topics_whose_story_was_started():
    async def scenario(session, user):
        session.add_all([
            GrammarProgress(user_id=user.id, topic_id='a1-be', best_score=90, completed_at=dt.datetime(2026, 11, 20)),
            GrammarProgress(user_id=user.id, topic_id='a1-pronouns', best_score=90, completed_at=dt.datetime(2026, 11, 25)),
            LearningAttempt(id='s1', user_id=user.id, kind='grammar_story', topic_id='a1-pronouns', level='A1', payload={}),
        ])
        await session.commit()
        story_day = next(TODAY + dt.timedelta(days=n) for n in range(3)
                         if (TODAY + dt.timedelta(days=n)).toordinal() % daily_tasks.STORY_EVERY_DAYS == 0)
        state = await daily_tasks._grammar_state(session, user.id, story_day)
        assert state['key'] == 'grammar_story' and state['topic_id'] == 'a1-be'

    asyncio.run(database_scenario(scenario))
