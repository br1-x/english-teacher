"""Exercise real SQLite persistence, daily rollover and completion gates without network."""
import asyncio
import datetime as dt
import html
import json

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base
from models import DailyVocabulary, User, Vocabulary
from routers import ai, progress
from schemas import DailyVocabularyComplete, VocabularySentenceResponse
from services import daily_vocabulary as daily
from services.vocabulary_images import select_yandex_image


async def database_scenario(callback):
    engine = create_async_engine('sqlite+aiosqlite:///:memory:')
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    try:
        async with factory() as session:
            user = User(name='Lesson tester')
            session.add(user)
            await session.commit()
            await callback(session, user)
    finally:
        await engine.dispose()


def test_daily_twenty_are_auto_added_and_same_after_reload(monkeypatch):
    monkeypatch.setattr(daily, 'remember_query', lambda *args: None)
    async def scenario(session, user):
        user.level = 'A1'
        first = await daily.prepare_daily(session, user, dt.date(2026, 11, 3))
        second = await daily.prepare_daily(session, user, dt.date(2026, 11, 3))
        assert len(first) == len(second) == 20
        assert [c.id for _, c in first] == [c.id for _, c in second]
        assert len({c.word for _, c in first}) == 20
        assert await session.scalar(select(func.count(Vocabulary.id))) == 20
        assert await session.scalar(select(func.count(DailyVocabulary.id))) == 20
        assert all(c.example_en and c.phonetic and c.translation_uz for _, c in first)
    asyncio.run(database_scenario(scenario))


def test_completion_requires_typing_and_own_sentence_and_is_idempotent(monkeypatch):
    monkeypatch.setattr(daily, 'remember_query', lambda *args: None)
    day = dt.date(2026, 11, 3)
    monkeypatch.setattr(progress, 'lesson_day', lambda: day)
    calls = []
    async def feedback(req, user):
        calls.append(req.sentence)
        return VocabularySentenceResponse(correct=req.sentence != 'Bad sentence',
                                           feedback_uz='Tekshirildi', improved_sentence=req.sentence)
    monkeypatch.setattr(ai, 'vocabulary_sentence', feedback)
    async def scenario(session, user):
        rows = await daily.prepare_daily(session, user, day)
        _, card = rows[0]
        data = dict(day=day, typed_word=card.word, typed_example=card.example_en,
                    sentence='I eat an apple every day.', heard=True)
        for bad in ({'typed_word': 'wrong'}, {'typed_example': 'wrong'}, {'sentence': card.example_en}):
            with pytest.raises(HTTPException) as exc:
                await progress.daily_complete(card.id, DailyVocabularyComplete(**(data | bad)), user, session)
            assert exc.value.status_code == 422
        assert not calls
        rejected = await progress.daily_complete(card.id, DailyVocabularyComplete(**(data | {'sentence': 'Bad sentence'})), user, session)
        assert rejected['completed'] == 0 and not rejected['correct']
        result = await progress.daily_complete(card.id, DailyVocabularyComplete(**data), user, session)
        assert result['correct'] and result['completed'] == 1
        assert len(result['cards']) == 19
        again = await progress.daily_complete(card.id, DailyVocabularyComplete(**data), user, session)
        assert again['completed'] == 1
        await session.refresh(card)
        assert card.times_seen == card.times_correct == 1
        assert len(calls) == 2
        # Persisted count survives a new query; a second user's progress stays separate.
        assert progress._daily_payload(await daily.assignments(session, user.id, day), day)['completed'] == 1
        assert await daily.assignments(session, user.id + 1, day) == []
        with pytest.raises(HTTPException) as exc:
            await progress.daily_complete(card.id, DailyVocabularyComplete(**(data | {'day': day - dt.timedelta(days=1)})), user, session)
        assert exc.value.status_code == 409
    asyncio.run(database_scenario(scenario))


def test_next_day_gets_fresh_twenty_with_model_failure(monkeypatch):
    monkeypatch.setattr(daily, 'remember_query', lambda *args: None)
    async def fail(*args, **kwargs):
        raise daily.OllamaError('offline')
    monkeypatch.setattr(daily.ollama, 'chat', fail)
    async def scenario(session, user):
        first = await daily.prepare_daily(session, user, dt.date(2026, 11, 3))
        for row, card in first:
            row.completed = True
            card.times_seen = 1
            card.due_at = dt.date(2026, 11, 10)
        await session.commit()
        second = await daily.prepare_daily(session, user, dt.date(2026, 11, 4))
        assert len(second) == 20
        assert not any(row.completed for row, _ in second)
    asyncio.run(database_scenario(scenario))


def yandex_markup(source='https://example.com/apple', image='//avatars.mds.yandex.net/i?id=apple'):
    state = {'initialState': {'results': [{'image': image, 'origUrl': 'https://example.com/apple.jpg',
                                         'snippet': {'url': source, 'domain': 'example.com'}}]}}
    return '<div data-state="' + html.escape(json.dumps(state), quote=True) + '"></div>'


def test_yandex_extracts_thumbnail_and_real_source():
    result = select_yandex_image(yandex_markup())
    assert result['url'] == 'https://avatars.mds.yandex.net/i?id=apple'
    assert result['source_url'] == 'https://example.com/apple'
    assert result['provider'] == 'Yandex Images'
    assert result['license'] is None


@pytest.mark.parametrize('source', ['javascript:alert(1)', 'http://example.com/a', 'https://127.0.0.1/a', 'https://localhost/a'])
def test_yandex_rejects_unsafe_sources(source):
    assert select_yandex_image(yandex_markup(source=source)) == {}


def test_yandex_captcha_is_an_explicit_empty_result():
    assert select_yandex_image('<html>Captcha</html>') == {}


def test_model_supplies_twenty_level_appropriate_words_when_bank_is_not_due(monkeypatch):
    monkeypatch.setattr(daily, 'remember_query', lambda *args: None)
    calls = []
    async def generate(messages, **kwargs):
        calls.append(messages)
        return json.dumps({'items': [dict(word=f'new word {i}', translation_uz='yangi so‘z',
            definition_en='A useful word', example_en=f'I use new word {i} in this sentence.',
            usage_uz='Mashq uchun', phonetic='/wɜːd/') for i in range(20)]})
    monkeypatch.setattr(daily.ollama, 'chat', generate)
    async def scenario(session, user):
        user.level = 'B2'
        known = Vocabulary(user_id=user.id, word='known', example_en='This is known.',
                           translation_uz='ma’lum', times_seen=1, due_at=dt.date(2026, 12, 1))
        session.add(known)
        await session.flush()
        session.add(DailyVocabulary(user_id=user.id, card_id=known.id, day=dt.date(2026, 11, 2), completed=True))
        await session.commit()
        rows = await daily.prepare_daily(session, user, dt.date(2026, 11, 3))
        assert len(rows) == 20
        assert all(card.word != 'known' for _, card in rows)
        assert len(calls) == 1
        assert 'exactly 20' in calls[0][0]['content']
        assert 'B2' in calls[0][0]['content']
        assert 'known' in calls[0][1]['content']
    asyncio.run(database_scenario(scenario))


def test_daily_migration_upgrade_and_downgrade(monkeypatch):
    import importlib.util
    from pathlib import Path
    import sqlalchemy as sa
    from alembic.migration import MigrationContext
    from alembic.operations import Operations

    path = Path(__file__).parents[1] / 'alembic/versions/20261103_0006_0007_daily_vocabulary.py'
    spec = importlib.util.spec_from_file_location('daily_migration', path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    engine = sa.create_engine('sqlite://')
    with engine.begin() as connection:
        connection.exec_driver_sql('CREATE TABLE users (id INTEGER PRIMARY KEY)')
        connection.exec_driver_sql('CREATE TABLE vocabulary (id INTEGER PRIMARY KEY)')
        monkeypatch.setattr(migration, 'op', Operations(MigrationContext.configure(connection)))
        migration.upgrade()
        columns = {c['name'] for c in sa.inspect(connection).get_columns('daily_vocabulary')}
        assert columns == {'id', 'user_id', 'day', 'card_id', 'completed', 'sentence'}
        assert len(sa.inspect(connection).get_unique_constraints('daily_vocabulary')) == 1
        assert len(sa.inspect(connection).get_foreign_keys('daily_vocabulary')) == 2
        migration.downgrade()
        assert 'daily_vocabulary' not in sa.inspect(connection).get_table_names()
    engine.dispose()
