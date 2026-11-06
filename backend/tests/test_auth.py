"""Exercise real cookies, authentication gates and cross-account isolation."""
import asyncio
import datetime as dt
import hashlib
from contextlib import asynccontextmanager

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from database import Base, get_session
from main import app
from models import AuthSession, User
from routers import auth


@asynccontextmanager
async def clients(tmp_path):
    engine = create_async_engine('sqlite+aiosqlite:///' + str(tmp_path / 'auth.db'))
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async def session_dependency():
        async with factory() as session:
            yield session
    app.dependency_overrides[get_session] = session_dependency
    auth._attempts.clear()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url='http://test', headers={'X-SelfENG-Request': '1'}) as a:
        async with httpx.AsyncClient(transport=transport, base_url='http://test', headers={'X-SelfENG-Request': '1'}) as b:
            try:
                yield a, b, factory
            finally:
                app.dependency_overrides.clear()
                await engine.dispose()


async def register(client, username='alice'):
    return await client.post('/api/auth/register', json={'username': username, 'password': 'correct horse battery', 'name': 'Same Name'})


def test_accounts_sessions_and_isolation(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, b, factory):
            assert (await a.get('/api/onboarding/status')).status_code == 401
            first = await register(a)
            assert first.status_code == 201
            first_id = first.json()['id']
            assert 'password' not in first.text
            assert 'HttpOnly' in first.headers['set-cookie']
            cookie = a.cookies.get('selfeng_session')
            async with factory() as session:
                user = await session.get(User, first_id)
                assert user.password_hash != 'correct horse battery'
                stored = await session.get(AuthSession, hashlib.sha256(cookie.encode()).hexdigest())
                assert stored.user_id == first_id
            second = await register(b, 'bob')
            assert second.status_code == 201  # Display names may be identical.
            assert second.json()['id'] != first_id
            assert (await a.get('/api/onboarding/status')).json()['completed'] is False
            added = await a.post('/api/progress/vocabulary', json={'word': 'private', 'translation_uz': 'shaxsiy'})
            assert added.status_code == 200
            assert len((await a.get('/api/progress/vocabulary')).json()) == 1
            assert (await b.get('/api/progress/vocabulary')).json() == []
            review = await b.post(f"/api/progress/vocabulary/{added.json()['id']}/review", json={'quality': 5})
            assert review.status_code == 404
            assert (await b.get('/api/writing/submissions/9999')).status_code == 404
            duplicate = await register(b, 'ALICE')
            assert duplicate.status_code == 409
            assert (await b.get('/api/auth/me')).json()['username'] == 'bob'
            assert (await a.post('/api/auth/logout')).status_code == 200
            assert (await a.get('/api/auth/me')).status_code == 401
            a.cookies.set('selfeng_session', cookie)
            assert (await a.get('/api/auth/me')).status_code == 401  # Revoked token.
            bad = await a.post('/api/auth/login', json={'username': 'alice', 'password': 'wrong password'})
            assert bad.status_code == 401
            good = await a.post('/api/auth/login', json={'username': 'ALICE', 'password': 'correct horse battery'})
            assert good.status_code == 200 and good.json()['id'] == first_id
            async with factory() as session:
                tokens = (await session.scalars(select(AuthSession).where(AuthSession.user_id == first_id))).all()
                for token in tokens:
                    token.expires_at = dt.datetime(2000, 1, 1)
                await session.commit()
            assert (await a.get('/api/auth/me')).status_code == 401
    asyncio.run(run())


@pytest.mark.parametrize('path', ['/api/progress/vocabulary', '/api/grammar/curriculum', '/api/coach/suggestions',
    '/api/writing/submissions', '/api/content/articles', '/api/voice/voices', '/api/ai/models'])
def test_anonymous_api_requests_are_denied(tmp_path, path):
    async def run():
        async with clients(tmp_path) as (a, _, __):
            assert (await a.get(path)).status_code == 401
    asyncio.run(run())


def test_csrf_validation_and_rate_limits(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, _, __):
            a.headers.pop('X-SelfENG-Request')
            assert (await register(a)).status_code == 403
            a.headers['X-SelfENG-Request'] = '1'
            assert (await a.post('/api/auth/register', json={'username': 'xx', 'name': 'A', 'password': 'short'})).status_code == 422
            for _ in range(10):
                assert (await a.post('/api/auth/login', json={'username': 'missing', 'password': 'wrong password'})).status_code == 401
            limited = await a.post('/api/auth/login', json={'username': 'missing', 'password': 'wrong password'})
            assert limited.status_code == 429
            assert limited.headers['retry-after'] == '60'
    asyncio.run(run())


def test_legacy_profile_cannot_be_claimed_through_registration(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, _, factory):
            async with factory() as session:
                user = User(name='Same Name', level='C1', total_study_minutes=1000)
                session.add(user)
                await session.commit()
                old_id = user.id
            result = await register(a)
            assert result.status_code == 201 and result.json()['id'] != old_id
            async with factory() as session:
                user = await session.get(User, old_id)
                assert user.total_study_minutes == 1000 and user.password_hash is None
    asyncio.run(run())


def test_local_setup_preserves_profile_and_revokes_sessions(tmp_path, monkeypatch):
    async def run():
        async with clients(tmp_path) as (a, _, factory):
            import account_setup
            monkeypatch.setattr(account_setup, 'SessionLocal', factory)
            response = await register(a)
            user_id = response.json()['id']
            async with factory() as session:
                user = await session.get(User, user_id)
                user.total_study_minutes = 1234
                await session.commit()
            await account_setup.configure(user_id, 'new_login', 'new secure password')
            assert (await a.get('/api/auth/me')).status_code == 401
            response = await a.post('/api/auth/login', json={'username': 'new_login', 'password': 'new secure password'})
            assert response.status_code == 200 and response.json()['id'] == user_id
            async with factory() as session:
                assert (await session.get(User, user_id)).total_study_minutes == 1234
    asyncio.run(run())
