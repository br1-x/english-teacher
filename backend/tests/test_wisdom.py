import asyncio
import json
from types import SimpleNamespace
from urllib.parse import parse_qs, urlparse

import pytest

from services import wisdom
from services.content.politeness import FetchError, FetchResult

ID = '69ccfd56cfe73c9f20a74fc1'


def detail():
    return {'word': {'word': 'IDK', 'definition': "an abbreviation meaning I don't know",
                     'word_class_body': '/ˌaɪ diː ˈkeɪ/ [BrE] [informal]',
                     'word_class': {'word_class': 'abbreviation'},
                     'examples': ['<p><b>[informal]</b><br>• IDK what he means.<br><i>Bilmayman.</i></p>'],
                     'image': '/uploads/picturegen/idk.webp',
                     'br_audio': '/uploads/pronauncation/br.mp3',
                     'us_audio': '/uploads/pronauncation/us.mp3'},
            'translations': [{'word': 'men bilmayman'}, {'word': 'bilmayman'}],
            'grammars': [{'body': '<p>Norasmiy yozuvda ishlating.</p>'}]}


def mock_api(monkeypatch, items=None):
    calls = []
    async def fetch(url):
        calls.append(url)
        data = detail() if '/view' in url else {'items': items if items is not None else [
            {'id': '69ccfd56cfe73c9f20a74fc2', 'word': 'IDK something'},
            {'id': ID, 'word': 'IDK'}]}
        return FetchResult(url, json.dumps({'data': data}), 200, False)
    monkeypatch.setattr(wisdom.fetcher, 'fetch', fetch)
    return calls


def test_exact_word_search_then_view_and_plain_fields(monkeypatch):
    calls = mock_api(monkeypatch)
    entry = asyncio.run(wisdom.lookup('idk'))
    assert parse_qs(urlparse(calls[0]).query)['search'] == ['idk']
    assert calls[1].endswith(f'/words/{ID}/view')
    assert entry['translation_uz'] == 'men bilmayman; bilmayman'
    assert entry['example_en'] == 'IDK what he means.'
    assert entry['phonetic'] == '/ˌaɪ diː ˈkeɪ/'
    assert entry['br_audio'] == wisdom.ORIGIN + '/uploads/pronauncation/br.mp3'
    assert entry['image_url'] == wisdom.ORIGIN + '/uploads/picturegen/idk.webp'
    assert '<' not in entry['usage_uz']


def test_partial_hits_are_not_replacements(monkeypatch):
    calls = mock_api(monkeypatch, [{'id': ID, 'word': 'IDK something'}])
    assert asyncio.run(wisdom.lookup('idk')) is None
    assert len(calls) == 1


def test_complete_example_sentence_preferred_over_short_collocation():
    data = detail()
    data['word']['source_examples'] = ['to peel an apple', 'He took a bite out of the apple.']
    assert wisdom.parse_entry(data)['example_en'] == 'He took a bite out of the apple.'


@pytest.mark.parametrize('path', ['https://evil.test/uploads/image.webp', '//evil.test/uploads/a',
                                  'javascript:alert(1)', '/other/a', 'https://new-api.wisdomedu.uz@evil.test/uploads/a'])
def test_media_restricted_to_wisdom_uploads(path):
    assert wisdom.media_url(path) == ''


def test_failure_preserves_tutor_choice_and_stops_repeated_requests(monkeypatch):
    calls = []
    async def fail(url):
        calls.append(url)
        raise FetchError('offline')
    monkeypatch.setattr(wisdom.fetcher, 'fetch', fail)
    item = {'word': 'chosen word', 'example_en': 'My chosen example.'}
    async def scenario():
        assert wisdom.enrich(item, await wisdom.lookup('chosen word')) == item
        assert await wisdom.lookup('next word') is None
    asyncio.run(scenario())
    assert len(calls) == 1


def test_dictionary_lookup_does_not_need_ai_and_images_do_not_need_clip(monkeypatch):
    from routers import ai
    from schemas import VocabularySuggestRequest
    from services.vocabulary_images import find_image
    mock_api(monkeypatch)
    async def no_model(*args, **kwargs):
        pytest.fail('Dictionary hit must not invoke the model')
    monkeypatch.setattr(ai.ollama, 'chat', no_model)
    async def scenario():
        response = await ai.vocabulary_suggest(VocabularySuggestRequest(context='idk', mode='lookup'), SimpleNamespace())
        assert response.model == 'Wisdom'
        assert response.items[0].br_audio.endswith('/br.mp3')
        assert (await find_image('idk'))['provider'] == 'Wisdom'
    asyncio.run(scenario())


def test_enrichment_keeps_ai_selected_word_and_fills_only_available_fields():
    original = dict(word='idk', example_en='My own example.', translation_uz='bilmayman')
    entry = wisdom.parse_entry(detail())
    entry['example_en'] = ''
    enriched = wisdom.enrich(original, entry)
    assert enriched['word'] == original['word']
    assert enriched['example_en'] == original['example_en']
    assert enriched['translation_uz'] == 'men bilmayman; bilmayman'


def test_daily_dictionary_fields_are_persisted_without_changing_word_selection(monkeypatch):
    import datetime as dt
    from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
    from database import Base
    from models import User
    from services import daily_vocabulary as daily

    calls = []
    async def lookup(word):
        calls.append(word)
        return dict(word=word.upper(), translation_uz='Wisdom tarjimasi',
                    example_en=f'I know the word {word}.', definition_en='Dictionary definition.',
                    phonetic='/test/')
    monkeypatch.setattr(wisdom, 'lookup', lookup)
    monkeypatch.setattr(daily, 'remember_query', lambda *args: None)
    async def scenario():
        engine = create_async_engine('sqlite+aiosqlite:///:memory:')
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        try:
            async with async_sessionmaker(engine, expire_on_commit=False)() as session:
                user = User(name='Dictionary tester', level='A1')
                session.add(user)
                await session.commit()
                day = dt.date(2026, 11, 4)
                rows = await daily.prepare_daily(session, user, day)
                assert [card.word for _, card in rows] == [item[0] for item in daily.STARTER[:20]]
                assert all(card.translation_uz == 'Wisdom tarjimasi' for _, card in rows)
                user_id = user.id
                session.expire_all()
                rows = await daily.assignments(session, user_id, day)
                assert all(card.example_en == f'I know the word {card.word}.' for _, card in rows)
                assert len(calls) == 20
        finally:
            await engine.dispose()
    asyncio.run(scenario())
