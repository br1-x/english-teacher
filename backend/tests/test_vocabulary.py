"""AI lug'ati va gap tekshirish shartnomalari: tarmoqsiz testlar."""
import asyncio
import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from routers import ai
from schemas import VocabularyCreate, VocabularySentenceRequest, VocabularySuggestRequest
from services.vocabulary import build_vocabulary_prompt, parse_vocabulary
from services.vocabulary_images import select_image


def item(word="sustainable"):
    return {"word": word, "translation_uz": "barqaror", "definition_en": "able to continue",
            "example_en": "We need sustainable transport.", "usage_uz": "Ekologiya haqida.",
            "phonetic": "/səˈsteɪnəbəl/", "image_query": "electric city bus"}


def test_parse_fenced_json_and_deduplicate():
    raw = '```json\n' + json.dumps({"items": [item(), item(" SUSTAINABLE ")]}) + '\n```'
    assert len(parse_vocabulary(raw)) == 1
    assert parse_vocabulary(raw)[0]["image_query"] == "electric city bus"


@pytest.mark.parametrize("row", [None, [], "text", {"word": "hello"}, item("x" * 121)])
def test_incomplete_or_unsaveable_items_are_rejected(row):
    assert parse_vocabulary(json.dumps({"items": [row]})) == []


def test_partial_response_preserves_valid_items():
    assert len(parse_vocabulary(json.dumps({"items": [None, item()]}))) == 1


def test_lookup_requests_one_exact_word():
    system, prompt = build_vocabulary_prompt("sustainable", "lookup", "B2")
    assert "exact English word" in system
    assert "exactly one item" in system
    assert "sustainable" in prompt


def test_writing_uses_specific_task_context():
    system, prompt = build_vocabulary_prompt("Should cars be banned in cities?", "task2", "B1")
    assert "Task 2" in system and "Do not write an essay" in system
    assert "cars be banned" in prompt


@pytest.mark.parametrize("value", ["", " ", "   \n"])
def test_blank_words_rejected(value):
    with pytest.raises(ValidationError):
        VocabularyCreate(word=value)
    with pytest.raises(ValidationError):
        VocabularySuggestRequest(context=value)


def test_endpoint_returns_valid_items(monkeypatch):
    async def fake_chat(*args, **kwargs):
        return json.dumps({"items": [item()]})
    monkeypatch.setattr(ai.ollama, "chat", fake_chat)
    monkeypatch.setattr(ai, "remember_query", lambda *args: None)
    result = asyncio.run(ai.vocabulary_suggest(VocabularySuggestRequest(context="environment"), SimpleNamespace()))
    assert result.items[0].word == "sustainable"


def test_invalid_model_output_is_explicit_error(monkeypatch):
    async def fake_chat(*args, **kwargs):
        return "Sorry, no JSON"
    monkeypatch.setattr(ai.ollama, "chat", fake_chat)
    with pytest.raises(HTTPException) as exc:
        asyncio.run(ai.vocabulary_suggest(VocabularySuggestRequest(context="environment"), SimpleNamespace()))
    assert exc.value.status_code == 502


@pytest.mark.parametrize("correct", [True, False])
def test_sentence_feedback_keeps_boolean(monkeypatch, correct):
    async def fake_chat(*args, **kwargs):
        return json.dumps({"correct": correct, "feedback_uz": "Izoh", "improved_sentence": "We need sustainable transport."})
    monkeypatch.setattr(ai.ollama, "chat", fake_chat)
    result = asyncio.run(ai.vocabulary_sentence(VocabularySentenceRequest(word="sustainable", sentence="We need sustainable transport."), SimpleNamespace()))
    assert result.correct is correct


def test_malformed_sentence_feedback_is_not_success(monkeypatch):
    async def fake_chat(*args, **kwargs):
        return '{"correct": "false"}'
    monkeypatch.setattr(ai.ollama, "chat", fake_chat)
    with pytest.raises(HTTPException) as exc:
        asyncio.run(ai.vocabulary_sentence(VocabularySentenceRequest(word="test", sentence="test"), SimpleNamespace()))
    assert exc.value.status_code == 502


def image_payload(url="https://upload.wikimedia.org/a.jpg", mime="image/jpeg"):
    return {"query": {"pages": {"1": {"imageinfo": [{"mime": mime, "thumburl": url,
        "descriptionurl": "https://commons.wikimedia.org/wiki/File:A.jpg",
        "extmetadata": {"Artist": {"value": "<a>Photographer</a>"}, "LicenseShortName": {"value": "CC BY-SA 4.0"}}}]}}}}


@pytest.mark.parametrize("host", ["upload.wikimedia.org", "thumb.wikimedia.org"])
def test_image_includes_plain_attribution(host):
    result = select_image(image_payload(f"https://{host}/a.jpg"))
    assert result["author"] == "Photographer"
    assert result["license"] == "CC BY-SA 4.0"


@pytest.mark.parametrize("url,mime", [("https://example.com/photo.jpg", "image/jpeg"), ("http://upload.wikimedia.org/a.jpg", "image/jpeg"), ("https://upload.wikimedia.org/a.svg", "image/svg+xml")])
def test_unexpected_image_sources_rejected(url, mime):
    assert select_image(image_payload(url, mime)) == {}
