"""Only IELTS-format results move the learner's overall band."""
import asyncio

from crud import save_test_result
from models import User
from test_daily_vocabulary import database_scenario


def quiz(skill, n, title='Quiz'):
    return {'type': 'quiz', 'title': title, 'skill': skill, 'difficulty': 'A2',
            'questions': [{'id': i, 'kind': 'multiple_choice', 'prompt': f'Q{i}', 'options': ['a', 'b'],
                           'answer': 'a'} for i in range(1, n + 1)]}


def answers(n):
    return {str(i): 'a' for i in range(1, n + 1)}


def test_grammar_and_short_quizzes_never_move_the_placement_band():
    async def scenario(session, user):
        user.estimated_band = 5.0
        await session.commit()
        await save_test_result(session, user, payload=quiz('grammar', 5, 'Grammar lesson'), user_answers=answers(5))
        await save_test_result(session, user, payload=quiz('reading', 5), user_answers=answers(5))
        assert user.estimated_band == 5.0

    asyncio.run(database_scenario(scenario))


def test_ielts_format_results_set_the_band_from_the_official_table():
    async def scenario(session, user):
        user.estimated_band = 5.0
        await session.commit()
        result = await save_test_result(session, user, payload=quiz('listening', 40, 'Mock test — Listening'),
                                        user_answers=answers(40), counts_for_band=True, band=6.5)
        assert result.band_estimate == 6.5 and user.estimated_band == 6.5
        # A later grammar lesson does not dilute or inflate it.
        await save_test_result(session, user, payload=quiz('grammar', 5), user_answers=answers(5))
        assert user.estimated_band == 6.5

    asyncio.run(database_scenario(scenario))
