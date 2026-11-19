"""Admin panel: 403 for regular users, 200 for admins, no credentials exposed."""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

import httpx
import pytest
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from database import Base, get_session
from main import app
from models import User
from routers import auth


@asynccontextmanager
async def setup_clients(tmp_path):
    engine = create_async_engine('sqlite+aiosqlite:///' + str(tmp_path / 'admin_test.db'))
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def session_dependency():
        async with factory() as session:
            yield session

    app.dependency_overrides[get_session] = session_dependency
    auth._attempts.clear()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport, base_url='http://test',
        headers={'X-SelfENG-Request': '1'}
    ) as client:
        try:
            yield client, factory
        finally:
            app.dependency_overrides.clear()
            await engine.dispose()


async def register_and_login(client, username='user001'):
    resp = await client.post('/api/auth/register', json={
        'username': username, 'password': 'hunter22-secret', 'name': 'Test'
    })
    assert resp.status_code == 201
    return resp.json()['id']


ADMIN_ENDPOINTS = ['/api/admin/overview', '/api/admin/users', '/api/admin/analytics']


def test_admin_endpoints_require_auth(tmp_path):
    async def run():
        async with setup_clients(tmp_path) as (client, _factory):
            for url in ADMIN_ENDPOINTS:
                r = await client.get(url)
                assert r.status_code == 401, f"{url} should be 401 without login"

    asyncio.run(run())


def test_regular_user_gets_403(tmp_path):
    async def run():
        async with setup_clients(tmp_path) as (client, _factory):
            await register_and_login(client, 'regular001')
            for url in ADMIN_ENDPOINTS:
                r = await client.get(url)
                assert r.status_code == 403, f"{url} should be 403 for regular user"

    asyncio.run(run())


def test_admin_flag_grants_200(tmp_path):
    async def run():
        async with setup_clients(tmp_path) as (client, factory):
            user_id = await register_and_login(client, 'adm001')
            async with factory() as session:
                user = await session.get(User, user_id)
                user.is_admin = True
                await session.commit()
            for url in ADMIN_ENDPOINTS:
                r = await client.get(url)
                assert r.status_code == 200, f"{url} should be 200 for admin"

    asyncio.run(run())


def test_admin_users_response_has_no_credentials(tmp_path):
    async def run():
        async with setup_clients(tmp_path) as (client, factory):
            user_id = await register_and_login(client, 'adm002')
            async with factory() as session:
                user = await session.get(User, user_id)
                user.is_admin = True
                await session.commit()
            r = await client.get('/api/admin/users')
            assert r.status_code == 200
            data = r.json()
            assert 'users' in data
            for u in data['users']:
                assert 'password_hash' not in u, "password_hash must not be exposed"
                assert 'password' not in u, "password must not be exposed"
                assert 'token' not in str(u), "session token must not be exposed"

    asyncio.run(run())


def test_admin_overview_shape(tmp_path):
    async def run():
        async with setup_clients(tmp_path) as (client, factory):
            user_id = await register_and_login(client, 'adm003')
            async with factory() as session:
                user = await session.get(User, user_id)
                user.is_admin = True
                await session.commit()
            r = await client.get('/api/admin/overview')
            assert r.status_code == 200
            data = r.json()
            assert 'total_users' in data
            assert 'active_last_7_days' in data
            assert 'grammar_cache_coverage' in data

    asyncio.run(run())


def test_admin_analytics_shape(tmp_path):
    async def run():
        async with setup_clients(tmp_path) as (client, factory):
            user_id = await register_and_login(client, 'adm004')
            async with factory() as session:
                user = await session.get(User, user_id)
                user.is_admin = True
                await session.commit()
            r = await client.get('/api/admin/analytics')
            assert r.status_code == 200
            data = r.json()
            assert 'module_attempts' in data
            assert 'grammar_topics' in data

    asyncio.run(run())
