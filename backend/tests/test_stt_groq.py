"""Groq hosted Whisper STT with transparent fallback to local faster-whisper."""

from __future__ import annotations

import asyncio
import math

import httpx
import pytest

from config import settings
from services import stt

FAKE_KEY = "gsk_test_secret_value"

LOCAL_RESULT = {
    "text": "local text",
    "language": "en",
    "language_name": "English",
    "language_probability": 0.9,
    "duration": 1.0,
    "segments": [{"start": 0.0, "end": 1.0, "text": "local text", "confidence": 0.8}],
}

GROQ_BODY = {
    "task": "transcribe",
    "language": "english",
    "duration": 3.456,
    "text": " Hello there. I like tea.",
    "segments": [
        {"id": 0, "start": 0.0, "end": 1.5, "text": " Hello there.", "avg_logprob": -0.2},
        {"id": 1, "start": 1.5, "end": 3.456, "text": " I like tea.", "avg_logprob": -1.7},
        {"id": 2, "start": 3.4, "end": 3.456, "text": "  ", "avg_logprob": -0.1},
    ],
}


@pytest.fixture
def env(monkeypatch, tmp_path):
    """Groq configured, local model stubbed, HTTP routed to a programmable handler."""
    stt._reset_state()
    monkeypatch.setattr(settings, "stt_provider", "groq")
    monkeypatch.setattr(settings, "groq_api_key", FAKE_KEY)
    monkeypatch.setattr(settings, "groq_base_url", "https://api.groq.test/openai/v1")
    monkeypatch.setattr(settings, "groq_stt_model", "whisper-large-v3-turbo")
    monkeypatch.setattr(stt, "_model", None)

    state = {"requests": [], "responses": [], "local_calls": 0, "model_loads": 0}

    async def fake_get_model():
        state["model_loads"] += 1
        return object()

    def fake_local(audio_path, language):
        state["local_calls"] += 1
        return dict(LOCAL_RESULT)

    monkeypatch.setattr(stt, "get_model", fake_get_model)
    monkeypatch.setattr(stt, "_transcribe_sync", fake_local)

    def handler(request: httpx.Request) -> httpx.Response:
        state["requests"].append(request)
        item = state["responses"].pop(0) if state["responses"] else httpx.Response(200, json=GROQ_BODY)
        if isinstance(item, Exception):
            raise item
        return item

    monkeypatch.setattr(
        stt, "_make_client", lambda: httpx.AsyncClient(transport=httpx.MockTransport(handler))
    )

    audio = tmp_path / "answer.webm"
    audio.write_bytes(b"\x1aE\xdf\xa3 fake webm audio")
    state["audio"] = audio
    yield state
    stt._reset_state()


def run(coro):
    return asyncio.run(coro)


def test_groq_success_maps_verbose_json(env):
    result = run(stt.transcribe(env["audio"], language="en"))

    assert result["text"] == "Hello there. I like tea."
    assert result["language"] == "en"
    assert result["language_name"] == "English"
    assert result["language_probability"] == 1.0
    assert result["duration"] == 3.46
    assert result["segments"] == [
        {"start": 0.0, "end": 1.5, "text": "Hello there.", "confidence": 0.8},
        {"start": 1.5, "end": 3.46, "text": "I like tea.", "confidence": 0.0},
    ]
    assert env["local_calls"] == 0 and env["model_loads"] == 0

    (request,) = env["requests"]
    assert request.method == "POST"
    assert str(request.url) == "https://api.groq.test/openai/v1/audio/transcriptions"
    assert request.headers["authorization"] == f"Bearer {FAKE_KEY}"
    body = request.content
    assert b'filename="answer.webm"' in body
    assert b"whisper-large-v3-turbo" in body
    assert b"verbose_json" in body
    assert b'name="language"' in body and b"\r\n\r\nen\r\n" in body
    assert b'name="temperature"' in body

    info = stt.status()
    assert info["last_backend"] == "groq"
    assert info["groq_ok"] == 1 and info["groq_failed"] == 0 and info["fallbacks"] == 0


def test_language_omitted_when_not_hinted(env, monkeypatch):
    monkeypatch.setattr(type(settings), "language_hint", property(lambda self: None))
    run(stt.transcribe(env["audio"]))
    assert b'name="language"' not in env["requests"][0].content


def test_rate_limit_falls_back_and_cools_down(env, caplog):
    env["responses"].append(httpx.Response(429, headers={"retry-after": "30"}, json={"error": "x"}))

    with caplog.at_level("WARNING"):
        first = run(stt.transcribe(env["audio"], language="en"))
    assert first["text"] == "local text"
    assert len(env["requests"]) == 1
    assert FAKE_KEY not in caplog.text

    info = stt.status()
    assert 25 <= info["groq_cooldown_seconds"] <= 30
    assert info["last_backend"] == "local"
    assert info["groq_failed"] == 1 and info["fallbacks"] == 1
    assert "429" in info["last_error"] and FAKE_KEY not in info["last_error"]

    # During the cooldown Groq is skipped entirely.
    second = run(stt.transcribe(env["audio"], language="en"))
    assert second["text"] == "local text"
    assert len(env["requests"]) == 1
    assert env["local_calls"] == 2
    assert stt.status()["fallbacks"] == 2


def test_rate_limit_without_retry_after_uses_default(env):
    env["responses"].append(httpx.Response(429))
    run(stt.transcribe(env["audio"]))
    assert 55 <= stt.status()["groq_cooldown_seconds"] <= 60


def test_cooldown_expires(env, monkeypatch):
    env["responses"].append(httpx.Response(429, headers={"retry-after": "5"}))
    run(stt.transcribe(env["audio"]))
    monkeypatch.setattr(stt, "_groq_disabled_until", 0.0)
    result = run(stt.transcribe(env["audio"]))
    assert result["text"] == "Hello there. I like tea."
    assert len(env["requests"]) == 2


def test_auth_error_disables_for_an_hour(env):
    env["responses"].append(httpx.Response(401, json={"error": {"message": "bad key"}}))
    result = run(stt.transcribe(env["audio"]))
    assert result["text"] == "local text"
    assert stt.status()["groq_cooldown_seconds"] > 3500


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(503, text="unavailable"),
        httpx.Response(200, text="not json"),
        httpx.Response(200, json={"segments": "nope"}),
        httpx.ConnectError("boom"),
        httpx.ReadTimeout("slow"),
    ],
)
def test_server_errors_fall_back_without_cooldown(env, response):
    env["responses"].append(response)
    result = run(stt.transcribe(env["audio"]))
    assert result["text"] == "local text"
    info = stt.status()
    assert info["groq_cooldown_seconds"] == 0
    assert info["groq_failed"] == 1 and info["fallbacks"] == 1
    assert FAKE_KEY not in (info["last_error"] or "")
    # Next call tries Groq again (no cooldown for transient errors).
    run(stt.transcribe(env["audio"]))
    assert len(env["requests"]) == 2


def test_local_provider_never_calls_groq(env, monkeypatch):
    monkeypatch.setattr(settings, "stt_provider", "local")
    result = run(stt.transcribe(env["audio"]))
    assert result["text"] == "local text"
    assert env["requests"] == []
    info = stt.status()
    assert info["provider"] == "local" and info["groq_configured"] is False
    assert info["fallbacks"] == 0


def test_missing_key_never_calls_groq(env, monkeypatch):
    monkeypatch.setattr(settings, "groq_api_key", "  ")
    run(stt.transcribe(env["audio"]))
    assert env["requests"] == []
    assert stt.status()["provider"] == "local"


def test_oversized_file_goes_local(env, monkeypatch):
    monkeypatch.setattr(stt, "GROQ_MAX_BYTES", 4)
    result = run(stt.transcribe(env["audio"]))
    assert result["text"] == "local text"
    assert env["requests"] == []
    assert stt.status()["fallbacks"] == 1


def test_missing_file_raises(env, tmp_path):
    with pytest.raises(stt.STTError):
        run(stt.transcribe(tmp_path / "missing.webm"))
    assert env["requests"] == []


def test_warm_up_skips_local_model_when_groq_active(env, monkeypatch):
    run(stt.warm_up())
    assert env["model_loads"] == 0
    assert stt.is_loaded() is True

    monkeypatch.setattr(settings, "stt_provider", "local")
    run(stt.warm_up())
    assert env["model_loads"] == 1


def test_status_shape(env):
    info = stt.status()
    assert set(info) == {
        "provider", "model", "groq_configured", "groq_cooldown_seconds", "last_backend",
        "groq_ok", "groq_failed", "fallbacks", "last_error",
    }
    assert info["provider"] == "groq"
    assert info["model"] == "whisper-large-v3-turbo"
    assert info["last_backend"] is None and info["last_error"] is None
    assert not math.isnan(info["groq_cooldown_seconds"])
