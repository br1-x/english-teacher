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
