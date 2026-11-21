"""The Groq fallback takes over when the main provider fails, without external calls."""
import asyncio
import json

import httpx
import pytest

from config import Settings
from services import ollama_client as module
from services.ollama_client import FallbackClient, OllamaError


def configure(monkeypatch, fallback="groq", groq_key="groq-key"):
    settings = Settings(_env_file=None, llm_provider="intern", intern_api_key="intern-key",
                        llm_fallback_provider=fallback, groq_api_key=groq_key, groq_model="qwen/qwen3-32b")
    monkeypatch.setattr(module, "settings", settings)
    return settings


_REAL_CLIENT = httpx.AsyncClient


def transport(monkeypatch, handler):
    monkeypatch.setattr(module.httpx, "AsyncClient",
                        lambda **kwargs: _REAL_CLIENT(transport=httpx.MockTransport(handler), **kwargs))


def sse(*pieces):
    body = "".join("data: " + json.dumps({"choices": [{"delta": {"content": p}}]}) + "\n\n" for p in pieces)
    return httpx.Response(200, text=body + "data: [DONE]\n\n", headers={"content-type": "text/event-stream"})


def groq_reply(request, content="Groq javobi"):
    body = json.loads(request.content)
    assert request.headers["authorization"] == "Bearer groq-key"
    assert body["model"] == "qwen/qwen3-32b"
    if body.get("stream"):
        return sse(content)
    return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})


def test_rate_limited_primary_falls_back_then_cools_down(monkeypatch):
    configure(monkeypatch)
    hosts = []

    def respond(request):
        hosts.append(request.url.host)
        if request.url.host == "discovery-api.intern-ai.org.cn":
            return httpx.Response(429, text="busy")
        return groq_reply(request)

    transport(monkeypatch, respond)
    client = FallbackClient()
    assert asyncio.run(client.chat([{"role": "user", "content": "Hi"}])) == "Groq javobi"
    # During the cooldown the busy provider is not contacted again.
    assert asyncio.run(client.chat([{"role": "user", "content": "Hi"}])) == "Groq javobi"
    assert hosts == ["discovery-api.intern-ai.org.cn", "api.groq.com", "api.groq.com"]


def test_stream_falls_back_only_before_text_was_sent(monkeypatch):
    configure(monkeypatch)

    def failing(request):
        if request.url.host == "discovery-api.intern-ai.org.cn":
            return httpx.Response(503, text="down")
        return groq_reply(request, "Salom")

    transport(monkeypatch, failing)

    async def collect():
        return [piece async for piece in FallbackClient().chat_stream([{"role": "user", "content": "Hi"}])]

    assert asyncio.run(collect()) == ["Salom"]

    def broken_mid_stream(request):
        assert request.url.host == "discovery-api.intern-ai.org.cn", "must not switch after text was shown"
        return httpx.Response(200, text='data: {"choices":[{"delta":{"content":"Sa"}}]}\n\ndata: {"error":"boom"}\n\n',
                              headers={"content-type": "text/event-stream"})

    transport(monkeypatch, broken_mid_stream)

    async def partial():
        return [piece async for piece in FallbackClient().chat_stream([{"role": "user", "content": "Hi"}])]

    with pytest.raises(OllamaError):
        asyncio.run(partial())


@pytest.mark.parametrize("fallback,key", [("", "groq-key"), ("groq", "")])
def test_without_fallback_the_original_error_surfaces(monkeypatch, fallback, key):
    configure(monkeypatch, fallback=fallback, groq_key=key)
    transport(monkeypatch, lambda request: httpx.Response(429, text="busy"))
    with pytest.raises(OllamaError) as caught:
        asyncio.run(FallbackClient().chat([{"role": "user", "content": "Hi"}]))
    assert caught.value.status == 429 and caught.value.transient


def test_groq_reasoning_is_hidden(monkeypatch):
    configure(monkeypatch)

    def respond(request):
        if request.url.host == "discovery-api.intern-ai.org.cn":
            return httpx.Response(500, text="err")
        return groq_reply(request, "<think>internal plan</think>Javob")

    transport(monkeypatch, respond)
    assert asyncio.run(FallbackClient().chat([{"role": "user", "content": "Hi"}])) == "Javob"


def test_busy_backup_sends_the_request_back_to_the_primary(monkeypatch):
    """Production case: Intern 429 (retry in 4s), then Groq 429 — Intern must be tried again."""
    configure(monkeypatch)
    state = {'intern_busy': True, 'groq_busy': False}
    hosts = []

    def respond(request):
        hosts.append(request.url.host)
        if request.url.host == "discovery-api.intern-ai.org.cn":
            if state['intern_busy']:
                return httpx.Response(429, text="busy", headers={"retry-after": "60"})
            return answer_sse_or_json(request, "Intern javobi")
        if state['groq_busy']:
            return httpx.Response(429, text="busy", headers={"retry-after": "42"})
        return groq_reply(request)

    transport(monkeypatch, respond)
    client = FallbackClient()
    assert asyncio.run(client.chat([{"role": "user", "content": "Hi"}])) == "Groq javobi"
    state.update(intern_busy=False, groq_busy=True)
    # Groq is tried first (Intern asked for 60s), fails, and the request goes back to Intern.
    assert asyncio.run(client.chat([{"role": "user", "content": "Hi"}])) == "Intern javobi"
    assert hosts[-2:] == ["api.groq.com", "discovery-api.intern-ai.org.cn"]


def test_both_briefly_busy_waits_once_then_succeeds(monkeypatch):
    configure(monkeypatch)
    slept, calls = [], {"n": 0}

    async def fake_sleep(seconds):
        slept.append(seconds)

    monkeypatch.setattr(module.asyncio, "sleep", fake_sleep)

    def respond(request):
        calls["n"] += 1
        if calls["n"] <= 2:
            return httpx.Response(429, text="busy", headers={"retry-after": "3"})
        return answer_sse_or_json(request, "Keyin ishladi")

    transport(monkeypatch, respond)
    assert asyncio.run(FallbackClient().chat([{"role": "user", "content": "Hi"}])) == "Keyin ishladi"
    assert 3.0 in slept


def test_both_long_busy_shows_a_plain_message(monkeypatch):
    configure(monkeypatch)
    transport(monkeypatch, lambda request: httpx.Response(429, text="busy", headers={"retry-after": "42"}))
    with pytest.raises(OllamaError) as caught:
        asyncio.run(FallbackClient().chat([{"role": "user", "content": "Hi"}]))
    assert str(caught.value) == module.BUSY_MESSAGE and "Groq" not in str(caught.value)


def answer_sse_or_json(request, content):
    if json.loads(request.content).get("stream"):
        return sse(content)
    return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})
