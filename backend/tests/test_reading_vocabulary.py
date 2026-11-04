import asyncio
import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from routers import ai
from schemas import ReadingVocabularyRequest
from services.reading_vocabulary import build_reading_vocabulary_prompt, parse_reading_vocabulary

PASSAGE = 'People protect the river bank. They reduce pollution and plant trees near the river.'


def item(word, **overrides):
    return dict(word=word, translation_uz='daryo qirg‘og‘i', definition_en='The land beside a river.',
                example_en='An invented sentence.', usage_uz='Bu matnda daryo haqida.', **overrides)


def test_only_terms_in_passage_survive_and_examples_use_passage():
    raw = json.dumps({'items': [item('bank'), item('BANK'), item('river bank'), item('missing'), item('art')]})
    rows = parse_reading_vocabulary(raw, PASSAGE)
    assert [row['word'] for row in rows] == ['bank', 'river bank']
    assert all(row['example_en'] == 'People protect the river bank.' for row in rows)


def test_short_collocations_match_whitespace_without_crossing_paragraphs():
    raw = json.dumps({'items': [item('reduce pollution'), item('reduce pollution across paragraphs')]})
    rows = parse_reading_vocabulary(raw, 'We reduce\npollution here.\n\nWe reduce pollution\n\nacross paragraphs.')
    assert len(rows) == 1 and rows[0]['example_en'] == 'We reduce\npollution here.'


def test_long_generated_sentences_and_incomplete_items_are_not_terms():
    raw = json.dumps({'items': [item('People protect the river bank. They reduce'), {'word': 'bank'}]})
    assert parse_reading_vocabulary(raw, PASSAGE) == []


def test_prompt_requires_contextual_meaning_and_exact_passage_words():
    system, prompt = build_reading_vocabulary_prompt(PASSAGE, 'A1')
    assert 'CEFR A1' in system and 'EXACTLY' in system and 'IN THIS PASSAGE' in system
    assert 'Return exactly 12' not in system
    assert PASSAGE in prompt


@pytest.mark.parametrize('passage', ['', 'short', ' ' * 30, 'a' * 30001])
def test_request_rejects_invalid_passages(passage):
    with pytest.raises(ValidationError):
        ReadingVocabularyRequest(passage=passage)


def test_api_preserves_contextual_sense_without_dictionary_replacement(monkeypatch):
    async def chat(messages, **kwargs):
        assert PASSAGE in messages[1]['content']
        return json.dumps({'items': [item('bank')]})
    async def no_dictionary(*args, **kwargs):
        pytest.fail('Dictionary senses must not overwrite the passage meaning')
    monkeypatch.setattr(ai.ollama, 'chat', chat)
    monkeypatch.setattr(ai.wisdom, 'lookup', no_dictionary)
    response = asyncio.run(ai.reading_vocabulary(ReadingVocabularyRequest(passage=PASSAGE), SimpleNamespace()))
    assert response.items[0].translation_uz == 'daryo qirg‘og‘i'
    assert response.items[0].example_en == 'People protect the river bank.'


@pytest.mark.parametrize('response', ['not json', '{"items": []}', json.dumps({'items': [item('absent')]})])
def test_malformed_or_absent_words_produce_retryable_error(monkeypatch, response):
    async def chat(*args, **kwargs):
        return response
    monkeypatch.setattr(ai.ollama, 'chat', chat)
    with pytest.raises(HTTPException) as exc:
        asyncio.run(ai.reading_vocabulary(ReadingVocabularyRequest(passage=PASSAGE), SimpleNamespace()))
    assert exc.value.status_code == 502


def test_provider_failure_is_reported_without_blocking_passage(monkeypatch):
    async def chat(*args, **kwargs):
        raise ai.OllamaError('offline')
    monkeypatch.setattr(ai.ollama, 'chat', chat)
    with pytest.raises(HTTPException) as exc:
        asyncio.run(ai.reading_vocabulary(ReadingVocabularyRequest(passage=PASSAGE), SimpleNamespace()))
    assert exc.value.status_code == 503
