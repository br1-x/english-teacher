"""Remote provider requests and streams without external calls."""
import asyncio
import json

import httpx
import pytest

from config import Settings
from services import ollama_client as module
from services.ollama_client import OllamaClient, OllamaError

REMOTE_PROVIDERS = ['mistral', 'groq', 'openrouter', 'dahl', 'intern']
PROVIDER_LABELS = [('mistral', 'Mistral'), ('groq', 'Groq'), ('openrouter', 'OpenRouter'), ('dahl', 'Dahl'), ('intern', 'Intern InkStone')]


def configure(monkeypatch, provider="mistral", key="test-key"):
    settings = Settings(_env_file=None, llm_provider=provider,
                        mistral_api_key=key, groq_api_key=key, openrouter_api_key=key, dahl_api_key=key, intern_api_key=key,
                        mistral_model="mistral-large-2512")
    monkeypatch.setattr(module, "settings", settings)
    return settings


def transport(monkeypatch, handler):
    client_class = httpx.AsyncClient
    monkeypatch.setattr(module.httpx, "AsyncClient", lambda **kwargs: client_class(transport=httpx.MockTransport(handler), **kwargs))


def answer(request, content):
    if json.loads(request.content).get('stream'):
        return httpx.Response(200, text='data: ' + json.dumps({'choices': [{'delta': {'content': content}}]}) + '\n\ndata: [DONE]\n\n')
    return httpx.Response(200, json={'choices': [{'message': {'content': content}}]})


@pytest.mark.parametrize("provider,host", [("mistral", "api.mistral.ai"), ("groq", "api.groq.com"), ('openrouter', 'openrouter.ai'), ('dahl', 'inference.dahl.global'), ('intern', 'discovery-api.intern-ai.org.cn')])
def test_chat_uses_selected_api(monkeypatch, provider, host):
    settings = configure(monkeypatch, provider)
    def respond(request):
        assert request.url.host == host
        assert request.url.path.endswith("/chat/completions")
        assert request.headers["authorization"] == "Bearer test-key"
        if provider == 'openrouter':
            assert request.url.path == '/api/v1/chat/completions'
            assert request.headers['X-OpenRouter-Title'] == 'SelfENG'
        if provider == 'dahl':
            assert request.url.path == '/v1/chat/completions'
            assert 'X-OpenRouter-Title' not in request.headers
        body = json.loads(request.content)
        assert body["model"] == settings.active_model
        assert body["max_tokens"] == 200 and body["stream"] is (provider in {'dahl', 'intern'})
        assert body["stop"] == ["END"]
        return answer(request, 'Salom!')
    transport(monkeypatch, respond)
    result = asyncio.run(OllamaClient().chat([{"role": "user", "content": "Hi"}], num_predict=200, stop=["END"]))
    assert result == "Salom!"


@pytest.mark.parametrize("provider", REMOTE_PROVIDERS)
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


@pytest.mark.parametrize('streaming', [False, True])
@pytest.mark.parametrize('thinking', [False, True])
def test_intern_deepseek_thinking_setting(monkeypatch, streaming, thinking):
    settings = configure(monkeypatch, 'intern')
    settings.intern_thinking_enabled = thinking
    def respond(request):
        body = json.loads(request.content)
        assert body['thinking'] == {'type': 'enabled' if thinking else 'disabled'}
        return answer(request, 'Answer')
    transport(monkeypatch, respond)
    async def run():
        client = OllamaClient()
        if streaming:
            return ''.join([part async for part in client.chat_stream([])])
        return await client.chat([])
    assert asyncio.run(run()) == 'Answer'


def test_intern_other_models_omit_deepseek_options(monkeypatch):
    settings = configure(monkeypatch, 'intern')
    settings.intern_model = 'intern-s2'
    def respond(request):
        assert 'thinking' not in json.loads(request.content)
        return answer(request, 'Answer')
    transport(monkeypatch, respond)
    assert asyncio.run(OllamaClient().chat([])) == 'Answer'


@pytest.mark.parametrize('provider', REMOTE_PROVIDERS)
def test_stream_error_is_visible(monkeypatch, provider):
    configure(monkeypatch, provider)
    transport(monkeypatch, lambda request: httpx.Response(200, text='data: {"error":{"message":"failed"}}\n\n'))
    async def collect():
        return [piece async for piece in OllamaClient().chat_stream([])]
    with pytest.raises(OllamaError, match="oqim xatosi"):
        asyncio.run(collect())


@pytest.mark.parametrize("provider", REMOTE_PROVIDERS)
def test_missing_key_never_falls_back_to_ollama(monkeypatch, provider):
    settings = configure(monkeypatch, provider, key="")
    if provider in ('openrouter', 'dahl'):
        settings.groq_api_key = 'valid-groq-key-must-not-be-used'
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
@pytest.mark.parametrize('provider', REMOTE_PROVIDERS)
def test_health_checks_exact_model(monkeypatch, available, provider):
    settings = configure(monkeypatch, provider)
    names = [settings.active_model] if available else ["some-other-model"]
    def respond(request):
        if request.url.path == '/tokens/current':
            assert provider == 'dahl'
            assert request.headers['authorization'] == 'Bearer test-key'
            return httpx.Response(200, json={'available_tokens': 100000000})
        if request.url.path.endswith('/key'):
            assert provider == 'openrouter'
            assert request.headers['authorization'] == 'Bearer test-key'
            return httpx.Response(200, json={'data': {'label': 'SelfENG'}})
        return httpx.Response(200, json={"data": [{"id": name} for name in names]})
    transport(monkeypatch, respond)
    result = asyncio.run(OllamaClient().health())
    assert result["model_available"] is available
    assert result["reachable"] and result["provider"] == provider


@pytest.mark.parametrize('provider,label', PROVIDER_LABELS)
def test_rate_limit_is_readable_and_not_retried(monkeypatch, provider, label):
    configure(monkeypatch, provider)
    requests = []
    def respond(request):
        requests.append(request)
        return httpx.Response(429, json={"message": "quota"}, headers={"retry-after": "12"})
    transport(monkeypatch, respond)
    with pytest.raises(OllamaError, match=label + ".*429.*12 soniya"):
        asyncio.run(OllamaClient().chat([]))
    assert len(requests) == 1


@pytest.mark.parametrize('provider', REMOTE_PROVIDERS)
def test_generate_uses_remote_chat_endpoint(monkeypatch, provider):
    configure(monkeypatch, provider)
    def respond(request):
        body = json.loads(request.content)
        assert body["messages"] == [{"role": "system", "content": "Tutor"}, {"role": "user", "content": "Explain"}]
        return answer(request, 'Answer')
    transport(monkeypatch, respond)
    assert asyncio.run(OllamaClient().generate("Explain", system="Tutor")) == "Answer"


@pytest.mark.parametrize('provider,label', PROVIDER_LABELS)
def test_remote_models_do_not_download(monkeypatch, provider, label):
    configure(monkeypatch, provider)
    async def collect():
        return [event async for event in OllamaClient().pull_model()]
    assert label in asyncio.run(collect())[0]["status"]


def test_openrouter_error_in_success_response_is_not_silent(monkeypatch):
    configure(monkeypatch, 'openrouter')
    transport(monkeypatch, lambda request: httpx.Response(200, json={'error': {'code': 502, 'message': 'Provider unavailable'}}))
    with pytest.raises(OllamaError, match='OpenRouter API xatosi.*Provider unavailable'):
        asyncio.run(OllamaClient().chat([]))


@pytest.mark.parametrize('status', [401, 402, 403, 503])
def test_openrouter_http_errors_name_the_provider(monkeypatch, status):
    configure(monkeypatch, 'openrouter')
    transport(monkeypatch, lambda request: httpx.Response(status, json={'error': {'message': 'Request failed'}}))
    with pytest.raises(OllamaError, match=f'OpenRouter API {status}'):
        asyncio.run(OllamaClient().chat([]))


def test_openrouter_model_listing_uses_its_credentials(monkeypatch):
    configure(monkeypatch, 'openrouter')
    def respond(request):
        assert request.url == 'https://openrouter.ai/api/v1/models'
        assert request.headers['authorization'] == 'Bearer test-key'
        return httpx.Response(200, json={'data': [{'id': 'openrouter/free'}]})
    transport(monkeypatch, respond)
    assert asyncio.run(OllamaClient().list_models()) == [{'id': 'openrouter/free'}]


def test_openrouter_public_catalogue_does_not_hide_invalid_credentials(monkeypatch):
    configure(monkeypatch, 'openrouter')
    requests = []
    def respond(request):
        requests.append(request.url.path)
        if request.url.path.endswith('/key'):
            return httpx.Response(401, json={'error': {'message': 'Invalid key'}})
        return httpx.Response(200, json={'data': [{'id': 'openrouter/free'}]})
    transport(monkeypatch, respond)
    health = asyncio.run(OllamaClient().health())
    assert health['provider'] == 'openrouter'
    assert not health['reachable'] and not health['model_available']
    assert requests == ['/api/v1/key']


def test_openrouter_sse_partial_response_then_error(monkeypatch):
    configure(monkeypatch, 'openrouter')
    transport(monkeypatch, lambda request: httpx.Response(200, text=(
        ': OPENROUTER PROCESSING\n\n'
        'data: {"choices":[{"delta":{"content":"First"}}]}\n\n'
        'data: {"error":{"message":"Provider failed"},"choices":[{"finish_reason":"error","delta":{}}]}\n\n')))
    pieces = []
    async def collect():
        async for piece in OllamaClient().chat_stream([]):
            pieces.append(piece)
    with pytest.raises(OllamaError, match='OpenRouter oqim xatosi'):
        asyncio.run(collect())
    assert pieces == ['First']


@pytest.mark.parametrize('balance', [0, -1, None, '100'])
def test_dahl_empty_or_invalid_balance_is_not_reported_ready(monkeypatch, balance):
    configure(monkeypatch, 'dahl')
    paths = []
    def respond(request):
        paths.append(request.url.path)
        return httpx.Response(200, json={'available_tokens': balance})
    transport(monkeypatch, respond)
    health = asyncio.run(OllamaClient().health())
    assert not health['model_available']
    assert 'Allocate tokens' in health['error']
    assert paths == ['/tokens/current']


def test_dahl_invalid_key_does_not_pass_public_model_check(monkeypatch):
    configure(monkeypatch, 'dahl')
    paths = []
    def respond(request):
        paths.append(request.url.path)
        return httpx.Response(401, json={'error': 'Invalid API token'})
    transport(monkeypatch, respond)
    health = asyncio.run(OllamaClient().health())
    assert not health['reachable'] and not health['model_available']
    assert paths == ['/tokens/current']


def test_dahl_exhausted_tokens_error_explains_allocation(monkeypatch):
    configure(monkeypatch, 'dahl')
    transport(monkeypatch, lambda request: httpx.Response(402, json={'error': 'available tokens exhausted'}))
    with pytest.raises(OllamaError, match='Dahl.*402.*Allocate tokens'):
        asyncio.run(OllamaClient().chat([]))


def test_dahl_json_chat_inline_reasoning_is_removed(monkeypatch):
    configure(monkeypatch, 'dahl')
    content = '<think>Internal analysis with {"wrong":true}</think>\n{"correct":true}'
    transport(monkeypatch, lambda request: answer(request, content))
    assert asyncio.run(OllamaClient().chat([], num_predict=600)) == '{"correct":true}'


@pytest.mark.parametrize('chunk_size', [1, 2, 3, 5, 8, 12, 100])
def test_dahl_reasoning_filter_handles_split_tags_and_multiple_blocks(monkeypatch, chunk_size):
    configure(monkeypatch, 'dahl')
    text = 'Hello <think>private analysis</think>world. <think>more analysis</think>Done.'
    frames = ''.join('data: ' + json.dumps({'choices': [{'delta': {'content': text[i:i + chunk_size]}}]})
                     + '\n\n' for i in range(0, len(text), chunk_size)) + 'data: [DONE]\n\n'
    transport(monkeypatch, lambda request: httpx.Response(200, text=frames))
    async def collect():
        return ''.join([part async for part in OllamaClient().chat_stream([])])
    assert asyncio.run(collect()) == 'Hello world. Done.'


def test_dahl_unfinished_reasoning_is_never_displayed(monkeypatch):
    configure(monkeypatch, 'dahl')
    content = '<think>Internal analysis cut off by max_tokens'
    transport(monkeypatch, lambda request: answer(request, content))
    assert asyncio.run(OllamaClient().chat([], num_predict=600)) == ''


def test_dahl_long_generation_collects_sse_as_complete_json(monkeypatch):
    configure(monkeypatch, 'dahl')
    def respond(request):
        body = json.loads(request.content)
        assert body['stream'] is True and body['max_tokens'] == 3500
        frames = ['<think>private</think>', '{"items":', '[]}']
        return httpx.Response(200, text=''.join('data: ' + json.dumps({'choices': [{'delta': {'content': frame}}]}) + '\n\n'
                                             for frame in frames) + 'data: [DONE]\n\n')
    transport(monkeypatch, respond)
    assert asyncio.run(OllamaClient().chat([], num_predict=3500)) == '{"items":[]}'


def test_ollama_keeps_native_request(monkeypatch):
    configure(monkeypatch, "ollama")
    def respond(request):
        assert request.url.path == "/api/chat"
        assert "options" in json.loads(request.content)
        assert "authorization" not in request.headers
        return httpx.Response(200, json={"message": {"content": "Local"}})
    transport(monkeypatch, respond)
    assert asyncio.run(OllamaClient().chat([])) == "Local"


def test_intern_large_generation_uses_stream_and_configured_timeout(monkeypatch):
    configure(monkeypatch, 'intern')
    def respond(request):
        body=json.loads(request.content)
        assert body['stream'] is True
        assert body['max_tokens']==4000
        assert body['thinking']=={'type':'disabled'}
        assert request.extensions['timeout']['read']==240
        frames=['{"questions":', '[{"prompt":"complete"}', ']}']
        return httpx.Response(200,text=''.join('data: '+json.dumps({'choices':[{'delta':{'content':frame}}]})+'\n\n' for frame in frames)+'data: [DONE]\n\n')
    transport(monkeypatch,respond)
    result=asyncio.run(OllamaClient(timeout=240).chat([],num_predict=4000))
    assert json.loads(result)=={'questions':[{'prompt':'complete'}]}


def test_intern_partial_stream_timeout_is_not_returned_as_complete_json(monkeypatch):
    configure(monkeypatch,'intern')
    class Interrupted(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield b'data: {"choices":[{"delta":{"content":"{\\\"questions\\\":"}}]}\n\n'
            raise httpx.ReadTimeout('')
    transport(monkeypatch,lambda request:httpx.Response(200,stream=Interrupted()))
    with pytest.raises(OllamaError,match='ReadTimeout'):
        asyncio.run(OllamaClient().chat([]))
