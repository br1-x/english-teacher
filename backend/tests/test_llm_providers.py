"""Mistral/Groq/Ollama: so'rovlar va oqimlar tarmoqsiz tekshiriladi."""
import asyncio
import json

import httpx
import pytest

from config import Settings
from services import ollama_client as module
from services.ollama_client import OllamaClient, OllamaError


def configure(monkeypatch, provider="mistral", key="test-key"):
    settings = Settings(_env_file=None, llm_provider=provider,
                        mistral_api_key=key, groq_api_key=key,
                        mistral_model="mistral-large-2512")
    monkeypatch.setattr(module, "settings", settings)
    return settings


def transport(monkeypatch, handler):
    client_class = httpx.AsyncClient
    monkeypatch.setattr(module.httpx, "AsyncClient", lambda **kwargs: client_class(transport=httpx.MockTransport(handler), **kwargs))


@pytest.mark.parametrize("provider,host", [("mistral", "api.mistral.ai"), ("groq", "api.groq.com")])
def test_chat_uses_selected_api(monkeypatch, provider, host):
    settings = configure(monkeypatch, provider)
    def respond(request):
        assert request.url.host == host
        assert request.url.path.endswith("/chat/completions")
        assert request.headers["authorization"] == "Bearer test-key"
        body = json.loads(request.content)
        assert body["model"] == settings.active_model
        assert body["max_tokens"] == 200 and body["stream"] is False
        assert body["stop"] == ["END"]
        return httpx.Response(200, json={"choices": [{"message": {"content": "Salom!"}}]})
    transport(monkeypatch, respond)
    result = asyncio.run(OllamaClient().chat([{"role": "user", "content": "Hi"}], num_predict=200, stop=["END"]))
    assert result == "Salom!"


@pytest.mark.parametrize("provider", ["mistral", "groq"])
def test_streaming_sse(monkeypatch, provider):
    configure(monkeypatch, provider)
    def respond(request):
        assert json.loads(request.content)["stream"] is True
        data = ': keepalive\ndata: {"choices":[{"delta":{"content":"Sa"}}]}\n\ndata:{"choices":[{"delta":{"content":"lom"}}]}\n\ndata: [DONE]\n\n'
        return httpx.Response(200, text=data, headers={"content-type": "text/event-stream"})
    transport(monkeypatch, respond)
    async def collect():
        return [piece async for piece in OllamaClient().chat_stream([{"role": "user", "content": "Hi"}])]
    assert asyncio.run(collect()) == ["Sa", "lom"]


def test_mistral_stream_error_is_visible(monkeypatch):
    configure(monkeypatch)
    transport(monkeypatch, lambda request: httpx.Response(200, text='data: {"error":{"message":"failed"}}\n\n'))
    async def collect():
        return [piece async for piece in OllamaClient().chat_stream([])]
    with pytest.raises(OllamaError, match="oqim xatosi"):
        asyncio.run(collect())


@pytest.mark.parametrize("provider", ["mistral", "groq"])
def test_missing_key_never_falls_back_to_ollama(monkeypatch, provider):
    settings = configure(monkeypatch, provider, key="")
    def unexpected(request):
        pytest.fail("Kalitsiz hech qaysi serverga so'rov yuborilmasin")
    transport(monkeypatch, unexpected)
    with pytest.raises(OllamaError, match="API_KEY kiritilmagan"):
        asyncio.run(OllamaClient().chat([]))
    result = asyncio.run(OllamaClient().health())
    assert result["provider"] == provider
    assert result["model"] == settings.active_model
    assert not result["reachable"]


@pytest.mark.parametrize("available", [True, False])
def test_health_checks_exact_model(monkeypatch, available):
    configure(monkeypatch)
    names = ["mistral-large-2512"] if available else ["some-other-model"]
    transport(monkeypatch, lambda request: httpx.Response(200, json={"data": [{"id": name} for name in names]}))
    result = asyncio.run(OllamaClient().health())
    assert result["model_available"] is available
    assert result["reachable"] and result["provider"] == "mistral"


def test_rate_limit_is_readable_and_not_retried(monkeypatch):
    configure(monkeypatch)
    requests = []
    def respond(request):
        requests.append(request)
        return httpx.Response(429, json={"message": "quota"}, headers={"retry-after": "12"})
    transport(monkeypatch, respond)
    with pytest.raises(OllamaError, match="Mistral API limiti tugadi.*12 soniya"):
        asyncio.run(OllamaClient().chat([]))
    assert len(requests) == 1


def test_generate_uses_mistral_chat_endpoint(monkeypatch):
    configure(monkeypatch)
    def respond(request):
        body = json.loads(request.content)
        assert body["messages"] == [{"role": "system", "content": "Tutor"}, {"role": "user", "content": "Explain"}]
        return httpx.Response(200, json={"choices": [{"message": {"content": "Answer"}}]})
    transport(monkeypatch, respond)
    assert asyncio.run(OllamaClient().generate("Explain", system="Tutor")) == "Answer"


def test_remote_models_do_not_download(monkeypatch):
    configure(monkeypatch)
    async def collect():
        return [event async for event in OllamaClient().pull_model()]
    assert "Mistral" in asyncio.run(collect())[0]["status"]


def test_ollama_keeps_native_request(monkeypatch):
    configure(monkeypatch, "ollama")
    def respond(request):
        assert request.url.path == "/api/chat"
        assert "options" in json.loads(request.content)
        assert "authorization" not in request.headers
        return httpx.Response(200, json={"message": {"content": "Local"}})
    transport(monkeypatch, respond)
    assert asyncio.run(OllamaClient().chat([])) == "Local"
