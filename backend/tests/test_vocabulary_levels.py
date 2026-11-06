"""Daily learning respects teaching level; legacy words remain available for review."""
import asyncio
import datetime as dt
import json

import pytest
from sqlalchemy import select

from models import Vocabulary, DailyVocabulary
from routers import progress
from schemas import DailyVocabularyReroll
from services import daily_vocabulary as daily
from services.vocabulary import build_vocabulary_prompt
from services.vocabulary_levels import starter_items
from test_daily_vocabulary import database_scenario

DAY = dt.date(2026, 11, 7)


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    monkeypatch.setattr(daily, 'remember_query', lambda *args: None)
    monkeypatch.setattr(progress, 'lesson_day', lambda: DAY)
    async def fail(*args, **kwargs):
        raise daily.OllamaError('offline')
    monkeypatch.setattr(daily.ollama, 'chat', fail)


@pytest.mark.parametrize('level', ['A1', 'A2', 'B1', 'B2', 'C1'])
def test_first_lesson_and_reroll_use_the_learners_level(level):
    async def scenario(session, user):
        user.level=level
        await session.commit()
        rows=await daily.prepare_daily(session,user,DAY)
        assert len(rows)==20
        expected={item['word'] for item in starter_items(level,daily.STARTER)}
        assert all(card.word in expected and card.level==level for _,card in rows)
        if level!='A1':
            assert not {'apple','table','book','cat'} & {card.word for _,card in rows}
        first=rows[0][1]
        result=await progress.daily_reroll(first.id,DailyVocabularyReroll(day=DAY),user,session)
        assert result['goal']==20 and result['completed']==0
        assert result['cards'][0].level==level
        assert result['cards'][0].word in expected
    asyncio.run(database_scenario(scenario))


def test_unknown_or_easier_bank_words_do_not_fill_a_higher_level_lesson():
    async def scenario(session,user):
        user.level='B2'
        for word,level in [('apple',None),('table','A1'),('mitigate','C1')]:
            session.add(Vocabulary(user_id=user.id,word=word,level=level,due_at=DAY,
                translation_uz='Saqlangan',example_en='A saved example.'))
        await session.commit()
        rows=await daily.prepare_daily(session,user,DAY)
        assert not {'apple','table','mitigate'} & {card.word for _,card in rows}
        saved=(await session.scalars(select(Vocabulary).where(Vocabulary.user_id==user.id))).all()
        assert {'apple','table','mitigate'} <= {card.word for card in saved}
    asyncio.run(database_scenario(scenario))


def test_level_change_preserves_today_and_rerolls_at_new_level():
    async def scenario(session,user):
        user.level='A1'
        rows=await daily.prepare_daily(session,user,DAY)
        done, learned=rows[0]
        done.completed=True
        done.sentence='My original saved sentence.'
        learned.times_seen=3
        old_ids=[row.card_id for row,_ in rows]
        user.level='B2'
        await session.commit()
        unchanged=await daily.prepare_daily(session,user,DAY)
        assert [row.card_id for row,_ in unchanged]==old_ids
        original=unchanged[1][1]
        result=await progress.daily_reroll(original.id,DailyVocabularyReroll(day=DAY),user,session)
        assert result['goal']==20 and result['completed']==1
        assert result['cards'][0].level=='B2'
        assert done.sentence=='My original saved sentence.' and learned.times_seen==3
        assert original.status=='skipped'
        assert result==await progress.daily_reroll(original.id,DailyVocabularyReroll(day=DAY),user,session)
    asyncio.run(database_scenario(scenario))


def test_ai_failure_never_downgrades_to_elementary_words():
    async def scenario(session,user):
        user.level='C1'
        # Exhaust the C1 seed pool before a new day, with no reviews due.
        rows=await daily.prepare_daily(session,user,DAY,target=30)
        for row,card in rows:
            row.completed=True
            card.times_seen=1
            card.due_at=DAY+dt.timedelta(days=10)
        session.add(Vocabulary(user_id=user.id,word='apple',level='A1',due_at=DAY,
            translation_uz='olma',example_en='I eat an apple.'))
        await session.commit()
        with pytest.raises(daily.DailyVocabularyUnavailable):
            await daily.prepare_daily(session,user,DAY+dt.timedelta(days=1),new_only=True)
        assert len(await daily.assignments(session,user.id,DAY))==30
        assert await daily.assignments(session,user.id,DAY+dt.timedelta(days=1))==[]
    asyncio.run(database_scenario(scenario))


def test_each_pool_has_thirty_distinct_explained_items():
    pools={level:starter_items(level,daily.STARTER) for level in ['A1','A2','B1','B2','C1']}
    for level,items in pools.items():
        assert len(items)==30,level
        assert len({item['word'] for item in items})==30
        assert all(item['translation_uz'] and item['example_en'] for item in items)
    assert not {item['word'] for item in pools['A1']} & {item['word'] for item in pools['C1']}


def test_higher_level_generation_prompt_is_not_a_beginner_list():
    for level in ['B1','B2','C1']:
        system,_=build_vocabulary_prompt('Work','vocabulary',level)
        assert f'CEFR {level}' in system
        assert 'Do not return isolated elementary words' in system


def test_dictionary_enrichment_does_not_replace_the_target_sense(monkeypatch):
    async def lookup(word):
        return {'translation_uz':'Boshqa ma’no','example_en':'This is a simple example.', 'phonetic':'/test/'}
    monkeypatch.setattr(daily.wisdom,'lookup',lookup)
    async def scenario(session,user):
        user.level='C1'
        expected=starter_items('C1',daily.STARTER)[0]
        rows=await daily.prepare_daily(session,user,DAY)
        card=rows[0][1]
        assert card.translation_uz==expected['translation_uz']
        assert card.example_en==expected['example_en']
        assert card.phonetic=='/test/'
    asyncio.run(database_scenario(scenario))


def test_elementary_ai_output_is_rejected_for_b2_before_fallback(monkeypatch):
    calls=[]
    async def elementary(messages,**kwargs):
        calls.append(messages)
        return json.dumps({'items':[dict(word='apple',translation_uz='olma',definition_en='A fruit.',
            example_en='I eat an apple.',usage_uz='Misol.')]})
    monkeypatch.setattr(daily.ollama,'chat',elementary)
    async def scenario(session,user):
        user.level='B2'
        old=Vocabulary(user_id=user.id,word='previous',due_at=DAY+dt.timedelta(days=10),
                       translation_uz='avvalgi',example_en='A previous example.',times_seen=1)
        session.add(old)
        await session.flush()
        session.add(DailyVocabulary(user_id=user.id,card_id=old.id,day=DAY-dt.timedelta(days=1),completed=True))
        await session.commit()
        rows=await daily.prepare_daily(session,user,DAY)
        assert calls
        assert len(rows)==20 and all(card.level=='B2' and card.word!='apple' for _,card in rows)
    asyncio.run(database_scenario(scenario))
