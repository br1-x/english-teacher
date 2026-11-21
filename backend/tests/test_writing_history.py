"""Writing history is scoped to the learner and the improved version reuses the AI path."""
import asyncio
import json

import pytest
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from crud import save_writing_submission
from database import Base
from models import User
from routers import writing as router
from services import writing

ESSAY = ("Some people think that public transport should be free. I agree with this idea because it help "
         "poor people and reduce traffic in big city. However the government must pay for it.") * 2


async def scenario(callback):
    engine = create_async_engine('sqlite+aiosqlite:///:memory:')
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    try:
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            me, other = User(name='Writer', target_band=7.0), User(name='Someone else')
            session.add_all([me, other])
            await session.commit()
            await callback(session, me, other)
    finally:
        await engine.dispose()


def test_history_lists_only_own_submissions_with_criteria():
    async def check(session, me, other):
        await save_writing_submission(session, user_id=me.id, body=ESSAY, prompt='Free transport.', band_estimate=6.0,
                                      band_tr=6.0, band_cc=6.5, band_lr=5.5, band_gra=6.0)
        await save_writing_submission(session, user_id=other.id, body=ESSAY, prompt='Not mine.', band_estimate=8.0)
        rows = await router.writing_submissions(limit=20, user=me, session=session)
        assert [row.title for row in rows] == ['Free transport.']
        assert rows[0].criteria and set(rows[0].criteria) == set(writing.CRITERIA_KEYS)
        assert rows[0].criteria[writing.CRITERIA_KEYS[1]] == 6.5
    asyncio.run(scenario(check))


def test_improve_rejects_other_learners_work(monkeypatch):
    async def boom(*args, **kwargs):
        raise AssertionError('the model must not be called for a foreign submission')
    monkeypatch.setattr(router, '_chat', boom)

    async def check(session, me, other):
        theirs = await save_writing_submission(session, user_id=other.id, body=ESSAY, prompt='Not mine.')
        with pytest.raises(HTTPException) as error:
            await router.writing_improve(theirs.id, user=me, session=session)
        assert error.value.status_code == 404
    asyncio.run(scenario(check))


def test_improve_returns_rewrite_and_changes(monkeypatch):
    calls = []

    async def fake_chat(system, prompt, temperature):
        calls.append(prompt)
        return json.dumps({
            'improved': ESSAY.replace('it help', 'it helps').replace('big city', 'big cities'),
            'changes': [{'from': 'it help', 'to': 'it helps', 'why_uz': 'Uchinchi shaxs birlikda -s qo‘shiladi.'},
                        {'from': 'same', 'to': 'same', 'why_uz': 'ignored'}],
        })
    monkeypatch.setattr(router, '_chat', fake_chat)

    async def check(session, me, other):
        mine = await save_writing_submission(session, user_id=me.id, body=ESSAY, prompt='Free transport.')
        result = await router.writing_improve(mine.id, user=me, session=session)
        assert 'it helps' in result.improved
        assert [(c.from_text, c.to) for c in result.changes] == [('it help', 'it helps')]
        assert 'Free transport.' in calls[0] and 'Target band: 7.0' in calls[0]
        assert result.model_dump(by_alias=True)['changes'][0]['from'] == 'it help'
    asyncio.run(scenario(check))


def test_improve_reports_unusable_model_output(monkeypatch):
    async def fake_chat(system, prompt, temperature):
        return 'Sorry, I cannot help with that.'
    monkeypatch.setattr(router, '_chat', fake_chat)

    async def check(session, me, other):
        mine = await save_writing_submission(session, user_id=me.id, body=ESSAY, prompt='Free transport.')
        with pytest.raises(HTTPException) as error:
            await router.writing_improve(mine.id, user=me, session=session)
        assert error.value.status_code == 502
    asyncio.run(scenario(check))
