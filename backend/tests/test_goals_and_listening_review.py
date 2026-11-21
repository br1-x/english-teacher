"""Muddatga mos reja, haqiqiy baholash va vaqtli transcript regressiyalari."""
import asyncio
import datetime as dt
from pathlib import Path

import numpy as np
import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import select, func

from crud import get_plan
from models import ListeningTest, LearningAttempt, GrammarProgress, TestResult as StoredResult
from routers import content, onboarding
from schemas import ProfileUpdate
from services.goal_plan import build_goal_plan
from services.content.listening import clean_segments, question_evidence
from services.semantic_images import ClipRanker
from test_daily_vocabulary import database_scenario


@pytest.mark.parametrize('days', [1, 20, 30, 90, 730])
@pytest.mark.parametrize('level', ['A1', 'B2'])
def test_goal_plan_matches_deadline_level_and_daily_budget(days, level):
    plan = build_goal_plan(days, level=level, daily_minutes=60, target_level='C1', goal_type='english')
    assert sum(entry.span_days for entry, _ in plan) == days
    assert all(sum(tasks['minutes'].values()) == 60 for _, tasks in plan)
    assert all(tasks['vocabulary_daily_goal'] >= 20 for _, tasks in plan)
    assert all('IELTS' not in ' '.join(entry.objectives) for entry, _ in plan)
    first_ids = plan[0][1]['grammar_topic_ids']
    assert first_ids and first_ids[0].startswith(level.lower())
    ids = [topic for _, tasks in plan for topic in tasks['grammar_topic_ids']]
    assert len(ids) == len(set(ids))


def test_shorter_deadline_has_fewer_topics_and_mastered_topics_are_skipped():
    short = build_goal_plan(20, level='A1', daily_minutes=30, completed_topics={'a1-parts-of-speech'})
    long = build_goal_plan(30, level='A1', daily_minutes=30, completed_topics={'a1-parts-of-speech'})
    assert short[0][1]['grammar_topic_ids'][0] == 'a1-word-order'
    assert sum(len(t['grammar_topic_ids']) for _, t in short) < sum(len(t['grammar_topic_ids']) for _, t in long)


@pytest.mark.parametrize('days', [0, -1, 731, 1.5])
def test_invalid_goal_deadline_is_rejected(days):
    with pytest.raises(ValidationError):
        ProfileUpdate(name='Ali', target_band=7, daily_study_minutes=60, goal_days=days)


def test_profile_update_builds_twenty_day_plan_without_repeating_diagnostic():
    async def scenario(session, user):
        user.onboarding_completed_at = dt.datetime(2026, 11, 1)
        user.level = 'B1'
        session.add(GrammarProgress(user_id=user.id, topic_id='b1-perfect-vs-past', best_score=100, completed_at=dt.datetime.now()))
        await session.commit()
        before = user.onboarding_completed_at
        result = await onboarding.update_profile(ProfileUpdate(name='Ali', target_band=7.5, daily_study_minutes=90,
            goal_days=20, goal_type='english', target_level='B2'), user, session)
        assert result.goal_days == 20 and result.goal_type == 'english'
        assert result.level == 'B1' and user.onboarding_completed_at == before
        assert user.exam_date == dt.date.today() + dt.timedelta(days=19)
        plan = await get_plan(session, user.id)
        assert sum(day.span_days for day in plan) == 20
        assert all(day.tasks['vocabulary_daily_goal'] == 30 for day in plan)
        assert 'b1-perfect-vs-past' not in [topic for day in plan for topic in day.tasks['grammar_topic_ids']]
        assert await session.scalar(select(func.count(StoredResult.id))) == 0
    asyncio.run(database_scenario(scenario))


def test_transcript_segments_keep_real_times_and_reject_invalid_values():
    result = clean_segments([{'start': 12.5, 'end': 16, 'text': 'The roof is a good place.'},
        {'start': 0, 'end': 2.3, 'text': 'Welcome.'}, {'start': -1, 'end': 4, 'text': 'bad'},
        {'start': 8, 'end': 7, 'text': 'bad'}, {'start': 'nan', 'end': 10, 'text': 'bad'}])
    assert [s['start'] for s in result] == [0, 12.5]
    evidence = question_evidence([{'id': 1, 'prompt': 'A good place for a drink', 'answer': 'roof'},
        {'id': 2, 'prompt': 'Unknown', 'answer': 'aardvark'}], result)
    assert evidence['1'] == {'segment_index': 1, 'match': 'answer'}
    assert '2' not in evidence


def test_submit_unlocks_timed_transcript_and_is_idempotent():
    async def scenario(session, user):
        row = ListeningTest(url='https://ieltsextremes.com/test', title='Practice test', book=20, test=1,
            audio_url='', questions=[{'id': 1, 'kind': 'fill_blank', 'prompt': 'A good place for a drink: ____', 'answer': 'roof'}],
            parts=[], transcript='The roof is a good place for a drink.', transcript_status='ready',
            transcript_segments=[{'start': 12, 'end': 16, 'text': 'The roof is a good place for a drink.'}])
        session.add(row); await session.flush()
        attempt = LearningAttempt(id='c' * 32, user_id=user.id, kind='listening', topic_id=str(row.id), level='B1', payload={})
        session.add(attempt); await session.commit()
        with pytest.raises(HTTPException) as exc:
            await content.listening_transcript(row.id, attempt.id, user, session)
        assert exc.value.status_code == 403
        result = await content.listening_submit(row.id, content.ListeningSubmit(attempt_id=attempt.id, answers={'1': 'roof'}), user, session)
        assert result['correct'] == result['total'] == 1
        again = await content.listening_submit(row.id, content.ListeningSubmit(attempt_id=attempt.id, answers={'1': 'wrong'}), user, session)
        assert again['correct'] == 1
        assert await session.scalar(select(func.count(StoredResult.id))) == 1
        transcript = await content.listening_transcript(row.id, attempt.id, user, session)
        assert transcript.segments[0]['start'] == 12
        assert transcript.evidence['1']['segment_index'] == 0
    asyncio.run(database_scenario(scenario))


def test_clip_selects_meaning_match_instead_of_first_search_result(monkeypatch):
    ranker = ClipRanker.__new__(ClipRanker)
    monkeypatch.setattr(ranker, 'text_embedding', lambda text: np.array([1., 0.]) if text == 'apple fruit' else np.array([0., 1.]))
    monkeypatch.setattr(ranker, 'image_embedding', lambda path: np.array([.1, .99]) if path.name == 'logo.jpg' else np.array([.9, .1]))
    result = ranker.rank('apple fruit', [{'path': Path('/tmp/logo.jpg'), 'author': 'wrong'}, {'path': Path('/tmp/fruit.jpg'), 'author': 'correct'}])
    assert result['author'] == 'correct'
    assert result['url'].endswith('fruit.jpg')
    assert result['score'] == .9


def test_clip_does_not_return_a_low_confidence_picture(monkeypatch):
    ranker = ClipRanker.__new__(ClipRanker)
    monkeypatch.setattr(ranker, 'text_embedding', lambda text: np.array([1., 0.]))
    monkeypatch.setattr(ranker, 'image_embedding', lambda path: np.array([.1, .99]))
    assert ranker.rank('apple fruit', [{'path': Path('/tmp/unrelated.jpg')}]) == {}


def test_section_title_does_not_treat_question_as_heading():
    from bs4 import BeautifulSoup
    from services.content.ieltsextremes_listening import _section_title
    blocks = BeautifulSoup('<p>PART 2</p><p><strong>11 Heather says pottery differs from other art forms because</strong></p>', 'html.parser').find_all('p')
    assert _section_title(blocks) == ''


def test_restaurant_form_keeps_meaningful_topic():
    from bs4 import BeautifulSoup
    from services.content.ieltsextremes_listening import _section_title
    blocks = BeautifulSoup('<p>PART 1</p><p>Complete the table below.</p><table><tr><td>Name of restaurant</td><td>Location</td><td>Reason for recommendation</td></tr></table>', 'html.parser').find_all(['p','table'])
    assert _section_title(blocks) == 'Restaurant recommendations'
