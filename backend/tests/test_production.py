"""Production failures stay private and probes never consume AI requests."""
import asyncio
from contextlib import asynccontextmanager
import sqlite3

import httpx
import pytest

import main
from scripts.backup_database import backup_database


def test_readiness_checks_database_without_ai(monkeypatch):
    class Session:
        async def execute(self, statement):
            assert str(statement) == 'SELECT 1'

    @asynccontextmanager
    async def factory():
        yield Session()

    async def forbidden():
        raise AssertionError('Readiness must not contact the AI provider')

    monkeypatch.setattr(main, 'SessionLocal', factory)
    monkeypatch.setattr(main.ollama, 'health', forbidden)

    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app), base_url='http://test') as client:
            response = await client.get('/api/live')
            assert response.status_code == 200
            assert response.json() == {'status': 'ok'}
            assert response.headers['cache-control'] == 'no-store'
            assert response.headers['x-content-type-options'] == 'nosniff'
    asyncio.run(run())


def test_readiness_failure_is_private(monkeypatch):
    @asynccontextmanager
    async def factory():
        raise RuntimeError('private-db-password')
        yield  # pragma: no cover

    monkeypatch.setattr(main, 'SessionLocal', factory)

    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app), base_url='http://test') as client:
            response = await client.get('/api/live')
            assert response.status_code == 503
            assert response.json() == {'status': 'unavailable'}
            assert 'private-db-password' not in response.text
    asyncio.run(run())


def test_unhandled_error_and_csrf_response_headers(monkeypatch):
    def broken(_):
        raise RuntimeError('private-api-key')

    monkeypatch.setattr(main, '_serve_spa', broken)

    async def run():
        transport = httpx.ASGITransport(app=main.app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url='http://test') as client:
            response = await client.get('/app/')
            assert response.status_code == 500
            assert 'private-api-key' not in response.text
            assert 'RuntimeError' not in response.text
            for response in (response, await client.post('/api/auth/login', json={})):
                assert response.headers['cache-control'] == 'no-store'
                assert response.headers['x-frame-options'] == 'DENY'
                assert response.headers['x-content-type-options'] == 'nosniff'
    asyncio.run(run())


def test_provider_health_requires_login(monkeypatch):
    async def forbidden():
        raise AssertionError('Anonymous requests must not contact the provider')

    monkeypatch.setattr(main.ollama, 'health', forbidden)

    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app), base_url='http://test') as client:
            response = await client.get('/api/health')
            assert response.status_code == 401
    asyncio.run(run())


def test_backup_includes_wal_and_preserves_existing_files(tmp_path):
    source, target = tmp_path / 'source.db', tmp_path / 'snapshot.db'
    with sqlite3.connect(source) as connection:
        connection.execute('PRAGMA journal_mode=WAL')
        connection.execute('CREATE TABLE records (value TEXT)')
        connection.execute("INSERT INTO records VALUES ('committed in WAL')")
        connection.commit()
        backup_database(source, target)
    with sqlite3.connect(target) as snapshot:
        assert snapshot.execute('SELECT value FROM records').fetchall() == [('committed in WAL',)]
        assert snapshot.execute('PRAGMA integrity_check').fetchone() == ('ok',)
    with pytest.raises(FileExistsError):
        backup_database(source, target)
    assert not list(tmp_path.glob('.selfeng-backup-*'))


def test_missing_backup_source_does_not_create_database(tmp_path):
    source, target = tmp_path / 'missing.db', tmp_path / 'backup.db'
    with pytest.raises(FileNotFoundError):
        backup_database(source, target)
    assert not source.exists() and not target.exists()
