"""The learning app lives at root while API and old bookmarks keep their routes."""
import asyncio

import httpx
import pytest

import main


@pytest.fixture
def built_spa(tmp_path,monkeypatch):
    root=tmp_path/'web'
    root.mkdir()
    (root/'assets').mkdir()
    (root/'index.html').write_text('<html><title>Learning app</title><div id="root"></div></html>')
    (root/'assets'/'main-hash.js').write_text('window.appLoaded=true;')
    monkeypatch.setattr(main,'_web_root',root.resolve())
    monkeypatch.setattr(main,'_web_index',root/'index.html')
    monkeypatch.setattr(main,'_web_ready',True)
    return root


def test_root_and_deep_links_serve_the_same_app_without_redirect(built_spa):
    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app),base_url='http://test') as client:
            root=await client.get('/')
            assert root.status_code==200 and 'location' not in root.headers
            assert root.headers['cache-control']=='no-cache'
            for path in ['/login','/register','/grammar?topic=a1-be','/vocabulary','/reading']:
                response=await client.get(path)
                assert response.status_code==200 and response.text==root.text
    asyncio.run(run())


@pytest.mark.parametrize('old,target',[
    ('/app','/'),('/app/','/'),('/app/login','/login'),
    ('/app/grammar?topic=a1-be&label=one%20two','/grammar?topic=a1-be&label=one%20two'),
    ('/app/%2F%2Fevil.example','/evil.example'),
])
def test_legacy_bookmarks_redirect_locally_and_preserve_query(old,target,built_spa):
    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app),base_url='http://test') as client:
            response=await client.get(old)
            assert response.status_code==308
            assert response.headers['location']==target
    asyncio.run(run())


def test_assets_and_api_do_not_fall_back_to_html(built_spa):
    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app),base_url='http://test') as client:
            asset=await client.get('/assets/main-hash.js')
            assert asset.status_code==200 and asset.text=='window.appLoaded=true;'
            assert asset.headers['cache-control']=='public, max-age=31536000, immutable'
            for path in ['/assets/missing.js','/api/not-a-real-endpoint','/api']:
                missing=await client.get(path)
                assert missing.status_code==404 and missing.json()=={'detail':'Not Found'}
            assert (await client.get('/api/health')).status_code==401
            assert (await client.get('/openapi.json')).headers['content-type'].startswith('application/json')
    asyncio.run(run())


def test_spa_rejects_files_outside_build_directory(built_spa):
    (built_spa.parent/'private.txt').write_text('private')
    assert main._serve_spa('../private.txt').status_code==404
