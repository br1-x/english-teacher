"""Replacing a daily word preserves the queue, learning progress and account scope."""
import asyncio
import datetime as dt
from types import SimpleNamespace

from fastapi import HTTPException
import pytest
from sqlalchemy import func, select

from crud import get_due_vocabulary
from models import DailyVocabulary, Vocabulary
from routers import progress
from schemas import DailyVocabularyReroll
from services import daily_vocabulary as daily
from test_daily_vocabulary import database_scenario

DAY = dt.date(2026, 11, 7)


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    monkeypatch.setattr(progress, 'lesson_day', lambda: DAY)
    monkeypatch.setattr(daily, 'remember_query', lambda *args: None)

    async def fail(*args, **kwargs):
        raise daily.OllamaError('offline')

    monkeypatch.setattr(daily.ollama, 'chat', fail)


def test_reroll_replaces_in_place_and_retries_do_not_skip_more_words():
    async def scenario(session, user):
        rows = await daily.prepare_daily(session, user, DAY)
        row, original = rows[0]
        assignment_id, old_id = row.id, original.id
        second_row, learned = rows[1]
        second_row.completed = True
        second_row.sentence = 'My saved sentence.'
        learned.times_seen = 4
        await session.commit()
        request = DailyVocabularyReroll(day=DAY)
        first = await progress.daily_reroll(old_id, request, user, session)
        assert first['goal'] == 20 and first['completed'] == 1
        assert len(first['cards']) == 19
        new_id = first['cards'][0].id
        assert new_id not in {card.id for _, card in rows}
        assert first == await progress.daily_reroll(old_id, request, user, session)
        assert await session.scalar(select(func.count(DailyVocabulary.id))) == 20
        await session.refresh(row)
        await session.refresh(original)
        assert row.id == assignment_id and row.card_id == new_id
        assert row.replaced_card_ids == [old_id]
        assert original.status == 'skipped' and original.times_seen == 0
        assert learned.times_seen == 4 and second_row.sentence == 'My saved sentence.'
        second = await progress.daily_reroll(new_id, request, user, session)
        assert second['cards'][0].id not in {old_id, new_id}
        assert second == await progress.daily_reroll(old_id, request, user, session)
        resumed = await progress.daily_vocabulary(user, session)
        assert resumed == second
        due = await get_due_vocabulary(session, user.id, 100)
        assert old_id not in {card.id for card in due}
        assert new_id not in {card.id for card in due}
        next_day = await daily.prepare_daily(session, user, DAY + dt.timedelta(days=1))
        assert not {old_id, new_id} & {card.id for _, card in next_day}
    asyncio.run(database_scenario(scenario))


def test_reroll_is_scoped_to_current_day_and_unfinished_assignments():
    async def scenario(session, user):
        rows = await daily.prepare_daily(session, user, DAY)
        row, card = rows[0]
        for identity, day, expected in [(SimpleNamespace(id=user.id + 1), DAY, 404),
                                        (user, DAY - dt.timedelta(days=1), 409)]:
            with pytest.raises(HTTPException) as error:
                await progress.daily_reroll(card.id, DailyVocabularyReroll(day=day), identity, session)
            assert error.value.status_code == expected
        row.completed = True
        await session.commit()
        with pytest.raises(HTTPException) as error:
            await progress.daily_reroll(card.id, DailyVocabularyReroll(day=DAY), user, session)
        assert error.value.status_code == 409
        assert card.status != 'skipped'
    asyncio.run(database_scenario(scenario))


def test_unavailable_replacement_keeps_original_word_and_goal():
    async def scenario(session, user):
        rows = await daily.prepare_daily(session, user, DAY, target=30)
        row, card = rows[0]
        user_id, row_id, card_id = user.id, row.id, card.id
        with pytest.raises(HTTPException) as error:
            await progress.daily_reroll(card_id, DailyVocabularyReroll(day=DAY), user, session)
        assert error.value.status_code == 503
        rows = await daily.assignments(session, user_id, DAY)
        assert len(rows) == 30
        unchanged, word = next((r, c) for r, c in rows if r.id == row_id)
        assert word.id == card_id and word.status == 'new'
        assert unchanged.replaced_card_ids == [] and not unchanged.completed
        assert await session.scalar(select(func.count(Vocabulary.id))) == 30
    asyncio.run(database_scenario(scenario))


def test_double_click_only_replaces_once():
    async def scenario(session, user):
        rows = await daily.prepare_daily(session, user, DAY)
        old_id = rows[0][1].id
        request = DailyVocabularyReroll(day=DAY)
        first, second = await asyncio.gather(
            progress.daily_reroll(old_id, request, user, session),
            progress.daily_reroll(old_id, request, user, session))
        assert first == second
        rows = await daily.assignments(session, user.id, DAY)
        assert len(rows) == 20 and rows[0][0].replaced_card_ids == [old_id]
        assert await session.scalar(select(func.count(Vocabulary.id))) == 21
    asyncio.run(database_scenario(scenario))
