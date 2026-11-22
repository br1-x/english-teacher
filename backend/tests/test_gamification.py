"""XP is idempotent and per-learner; the league resets on Monday; quests, mistakes and the game are safe to retry."""
import asyncio
import datetime as dt

from sqlalchemy import func, select

from crud import save_test_result
from models import DailyQuest, DailyVocabulary, Mistake, TestResult, User, Vocabulary, WritingSubmission, XpEvent
from services import mistakes as notebook_service, quests, xp
from tests.test_auth import clients, register
from tests.test_engagement import TODAY, at, scenario

MONDAY = TODAY - dt.timedelta(days=TODAY.weekday())


def test_levels_grow_by_fifty_xp_each():
    assert xp.level_for(0) == {'level': 1, 'xp_in_level': 0, 'xp_for_next': 100}
    assert xp.level_for(99)['level'] == 1
    assert xp.level_for(100) == {'level': 2, 'xp_in_level': 0, 'xp_for_next': 150}
    assert xp.level_for(250) == {'level': 3, 'xp_in_level': 0, 'xp_for_next': 200}


def test_xp_is_derived_once_and_scoped_to_the_learner():
    async def check(session, user, other):
        session.add_all([
            TestResult(user_id=user.id, skill='reading', correct_count=4, created_at=at(TODAY)),
            TestResult(user_id=user.id, skill='grammar', correct_count=40, created_at=at(TODAY)),
            WritingSubmission(user_id=user.id, body='Essay', created_at=at(TODAY)),
            TestResult(user_id=other.id, skill='reading', correct_count=10, created_at=at(TODAY)),
        ])
        card = Vocabulary(user_id=user.id, word='brave', due_at=TODAY)
        session.add(card)
        await session.flush()
        session.add(DailyVocabulary(user_id=user.id, card_id=card.id, day=TODAY, completed=True))
        await session.commit()

        assert await xp.sync_xp(session, user.id) == 5  # 2 tests, writing, word, finished daily lesson
        assert await xp.sync_xp(session, user.id) == 0
        summary = await xp.xp_summary(session, user, TODAY)
        assert summary['total_xp'] == (5 + 8) + 50 + 25 + 10 + 20  # test XP is capped at 50
        assert summary['today_xp'] == summary['weekly_xp'] == summary['total_xp']
        assert await session.scalar(select(func.count(XpEvent.id)).where(XpEvent.user_id == other.id)) == 0
        # A retried direct award (quest, game) is ignored.
        assert await xp.award(session, user.id, 'game', 'round-1', 30, TODAY) is True
        assert await xp.award(session, user.id, 'game', 'round-1', 30, TODAY) is False
    asyncio.run(scenario(check))


def test_league_counts_only_this_week_and_hides_usernames():
    async def check(session, user, other):
        user.username, other.username = 'secret_login', 'other_login'
        sunday = MONDAY - dt.timedelta(days=1)
        await xp.award(session, user.id, 'game', 'old', 500, sunday)       # last week
        await xp.award(session, user.id, 'game', 'new', 40, MONDAY)        # this week
        await xp.award(session, other.id, 'game', 'other', 60, TODAY)
        await session.commit()
        board = await xp.league(session, user, TODAY)
        assert board['week_start'] == MONDAY.isoformat() and board['days_left'] == 2
        assert [(row['name'], row['weekly_xp']) for row in board['rows']] == [('Other', 60), ('Learner', 40)]
        assert board['me']['rank'] == 2 and board['me']['level'] == 4  # 540 total XP: 100 + 150 + 200 reached
        assert all(set(row) == {'rank', 'name', 'level', 'weekly_xp', 'is_me'} for row in board['rows'])
        next_monday = await xp.league(session, user, MONDAY + dt.timedelta(days=7))
        assert next_monday['me']['weekly_xp'] == 0 and next_monday['participants'] == 1
    asyncio.run(scenario(check))


def test_daily_quests_complete_once_with_bonus_xp():
    async def check(session, user, other):
        first = await quests.daily_quests(session, user, TODAY)
        assert [q['kind'].split(':')[0] for q in first['quests']] == ['words', 'skill', 'minutes']
        assert not any(q['completed'] for q in first['quests'])
        skill = first['quests'][1]['kind'].split(':')[1]
        cards = [Vocabulary(user_id=user.id, word=f'w{i}', due_at=TODAY) for i in range(5)]
        session.add_all(cards)
        await session.flush()
        session.add_all([DailyVocabulary(user_id=user.id, card_id=card.id, day=TODAY, completed=True) for card in cards])
        # Another learner's work never counts.
        session.add(TestResult(user_id=other.id, skill=skill, created_at=at(TODAY)))
        await session.commit()

        second = await quests.daily_quests(session, user, TODAY)
        words, skill_quest, minutes = second['quests']
        assert words['completed'] and words['just_completed'] and words['progress'] == 5
        assert not skill_quest['completed'] and skill_quest['progress'] == 0
        # Five words are ~15 minutes, enough for this learner's 10-minute quest.
        assert minutes['target'] == 10 and minutes['completed'] and minutes['just_completed']
        third = await quests.daily_quests(session, user, TODAY)
        assert third['quests'][0]['completed'] and not third['quests'][0]['just_completed']
        bonus = await session.scalar(select(func.sum(XpEvent.amount)).where(XpEvent.user_id == user.id, XpEvent.source == 'quest'))
        assert bonus == words['reward_xp'] + minutes['reward_xp']
        assert await session.scalar(select(func.count(DailyQuest.id))) == 3
        tomorrow = await quests.daily_quests(session, user, TODAY + dt.timedelta(days=1))
        assert not any(q['completed'] for q in tomorrow['quests'])
    asyncio.run(scenario(check))


QUESTION = {'id': 1, 'kind': 'multiple_choice', 'prompt': 'She ___ to school.', 'options': ['go', 'goes'],
            'answer': 'goes', 'explanation_uz': 'He/she bilan -s qo‘shiladi.'}


def test_listening_mistakes_never_reach_the_notebook():
    async def check(session, user, other):
        listening = {"skill": "listening", "questions": [{**QUESTION, "prompt": "The speaker ___ at nine."}]}
        await save_test_result(session, user, payload=listening, user_answers={"1": "go"})
        assert await session.scalar(select(func.count(Mistake.id))) == 0
        # Rows saved before the rule are hidden from listing, counts, quests and re-practice.
        old = Mistake(user_id=user.id, source="listening", fingerprint="old-listening", question=QUESTION,
                      times_wrong=1, correct_streak=0)
        session.add(old)
        await save_test_result(session, user, payload={"skill": "grammar", "questions": [QUESTION]}, user_answers={"1": "go"})
        await session.commit()
        book = await notebook_service.notebook(session, user.id)
        assert book["open"] == 1 and book["by_source"] == {"grammar": 1}
        assert all(item["source"] != "listening" for item in book["items"])
        assert await notebook_service.answer_mistake(session, user.id, old.id, "goes", "attempt-l") is None
    asyncio.run(scenario(check))


def test_wrong_answers_enter_notebook_and_leave_after_two_correct():
    async def check(session, user, other):
        payload = {'skill': 'grammar', 'questions': [QUESTION, {**QUESTION, 'id': 2, 'prompt': 'They ___ here.', 'answer': 'are'}]}
        await save_test_result(session, user, payload=payload, user_answers={'1': 'go', '2': 'are'})
        await save_test_result(session, user, payload=payload, user_answers={'1': 'go'})  # same mistake again
        book = await notebook_service.notebook(session, user.id)
        assert book['open'] == 1 and book['by_source'] == {'grammar': 1}
        item = book['items'][0]
        assert item['times_wrong'] == 2 and 'answer' not in item['question'] and 'explanation_uz' not in item['question']
        assert (await notebook_service.notebook(session, other.id))['open'] == 0
        assert await notebook_service.answer_mistake(session, other.id, item['id'], 'goes', 'attempt-a') is None

        first = await notebook_service.answer_mistake(session, user.id, item['id'], 'goes', 'attempt-1')
        retried = await notebook_service.answer_mistake(session, user.id, item['id'], 'goes', 'attempt-1')
        assert first['correct'] and first['correct_streak'] == retried['correct_streak'] == 1 and not retried['resolved']
        assert first['answer'] == 'goes'
        wrong = await notebook_service.answer_mistake(session, user.id, item['id'], 'go', 'attempt-2')
        assert not wrong['correct'] and wrong['correct_streak'] == 0
        await notebook_service.answer_mistake(session, user.id, item['id'], 'GOES', 'attempt-3')
        done = await notebook_service.answer_mistake(session, user.id, item['id'], 'goes', 'attempt-4')
        assert done['resolved'] and (await notebook_service.notebook(session, user.id))['open'] == 0
        assert await xp.sync_xp(session, user.id) >= 1
        assert await session.scalar(select(XpEvent.amount).where(XpEvent.source == 'mistake')) == xp.XP['mistake']
        # Getting it wrong again in a later test reopens it.
        await save_test_result(session, user, payload=payload, user_answers={'1': 'go'})
        reopened = await session.scalar(select(Mistake).where(Mistake.user_id == user.id))
        assert reopened.resolved_at is None and reopened.correct_streak == 0
    asyncio.run(scenario(check))


def test_endpoints_require_login_and_game_rounds_are_idempotent(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, b, _factory):
            for path in ('/api/xp/summary', '/api/xp/league', '/api/xp/quests', '/api/mistakes', '/api/games/sixty'):
                assert (await a.get(path)).status_code == 401
            await register(a, 'alice')
            await register(b, 'bobby')
            round_ = {'session': 'round-123456', 'score': 120, 'correct': 8, 'wrong': 1, 'best_combo': 6}
            first = (await a.post('/api/games/sixty', json=round_)).json()
            again = (await a.post('/api/games/sixty', json=round_)).json()
            assert first['record'] and first['best_score'] == 120 and first['games_played'] == again['games_played'] == 1
            assert (await a.get('/api/xp/summary')).json()['total_xp'] == 16
            assert (await b.get('/api/xp/summary')).json()['total_xp'] == 0
            cheat = {**round_, 'session': 'round-999999', 'score': 10_000}
            assert (await a.post('/api/games/sixty', json=cheat)).status_code == 422
            board = (await b.get('/api/xp/league')).json()
            assert [row['name'] for row in board['rows']] == ['Same Name', 'Same Name']
            assert board['me']['rank'] == 2 and 'username' not in str(board)
            assert (await b.post('/api/mistakes/1/answer', json={'answer': 'x', 'attempt': 'attempt-x'})).status_code == 404
    asyncio.run(run())
