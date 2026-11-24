"""Word-level STT confidence, unclear-word analysis and the shadowing word diff."""
from __future__ import annotations

import asyncio

import httpx

from config import settings
from services import pronunciation, stt

GROQ_WORDS_BODY = {
    "language": "english",
    "duration": 4.0,
    "text": "I like vegetables very much.",
    "segments": [
        {"start": 0.0, "end": 2.0, "text": " I like vegetables", "avg_logprob": -0.7, "no_speech_prob": 0.01},
        {"start": 2.0, "end": 4.0, "text": " very much.", "avg_logprob": -0.1, "no_speech_prob": 0.01},
    ],
    "words": [
        {"word": "I", "start": 0.0, "end": 0.3}, {"word": "like", "start": 0.3, "end": 0.8},
        {"word": "vegetables", "start": 0.8, "end": 1.9}, {"word": "very", "start": 2.1, "end": 2.6},
        {"word": "much.", "start": 2.6, "end": 3.2},
    ],
}


def test_groq_words_request_granularities_and_take_segment_confidence(monkeypatch, tmp_path):
    stt._reset_state()
    monkeypatch.setattr(settings, "stt_provider", "groq")
    monkeypatch.setattr(settings, "groq_api_key", "gsk_test")
    monkeypatch.setattr(settings, "groq_base_url", "https://api.groq.test/openai/v1")
    sent: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        sent.append(request)
        return httpx.Response(200, json=GROQ_WORDS_BODY)

    monkeypatch.setattr(stt, "_make_client", lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    audio = tmp_path / "a.webm"
    audio.write_bytes(b"0" * 2000)

    result = asyncio.run(stt.transcribe(audio, language="en", words=True))
    assert result["word_confidence"] == "segment"
    assert [w["word"] for w in result["words"]] == ["I", "like", "vegetables", "very", "much."]
    assert result["words"][2]["confidence"] == 0.3 and result["words"][3]["confidence"] == 0.9
    body = sent[0].content
    assert body.count(b'name="timestamp_granularities[]"') == 2 and b"\r\n\r\nword\r\n" in body

    # Listening callers that do not ask for words get the old shape and request.
    plain = asyncio.run(stt.transcribe(audio, language="en"))
    assert "words" not in plain and b"timestamp_granularities" not in sent[1].content
    stt._reset_state()


def test_analyse_flags_low_confidence_content_words_only():
    words = [{"word": "The", "confidence": 0.1}, {"word": "environment", "confidence": 0.31},
             {"word": "is", "confidence": 0.2}, {"word": "changing", "confidence": 0.95},
             {"word": "environment,", "confidence": 0.45}]
    analysis = pronunciation.analyse(words, "word")
    assert analysis["unclear"] == ["environment"]
    assert [w["unclear"] for w in analysis["words"]] == [False, True, False, False, True]
    # Segment-level confidence uses its own threshold.
    assert pronunciation.analyse([{"word": "changing", "confidence": 0.52}], "segment")["unclear"] == ["changing"]
    assert pronunciation.analyse([], "word") is None

    pronunciation.attach_tips(analysis, [{"word": "Environment", "ipa": "/ɪnˈvaɪrənmənt/", "tip_uz": "urgʼu 2-boʼgʼinda"},
                                         {"word": "other", "ipa": "/x/", "tip_uz": "-"}])
    assert analysis["tips"] == {"environment": {"ipa": "/ɪnˈvaɪrənmənt/", "tip_uz": "urgʼu 2-boʼgʼinda"}}


def test_compare_marks_missed_words_and_handles_contractions():
    result = pronunciation.compare("It's a beautiful view from the top.", "it is beautiful view from top really")
    assert [w["text"] for w in result["words"] if not w["ok"]] == ["a", "the"]
    assert result["missed"] == ["a", "the"] and result["extra"] == ["really"]
    assert result["accuracy"] == round(100 * 5 / 7)
    assert pronunciation.compare("We went home.", "We went home")["accuracy"] == 100
    assert pronunciation.compare("We went home.", "")["accuracy"] == 0
