"""Admin /db export, registration IP capture and the admin registration notice text."""
from __future__ import annotations

import asyncio
import io
from contextlib import asynccontextmanager

import httpx
import openpyxl
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from starlette.requests import Request

from database import Base, get_session
from main import app
from models import User
from routers import auth
from services.admin_notify import _text, client_ip, registration_notice


@asynccontextmanager
async def clients(tmp_path):
    engine = create_async_engine('sqlite+aiosqlite:///' + str(tmp_path / 'reg_admin.db'))
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def session_dependency():
        async with factory() as session:
            yield session

    app.dependency_overrides[get_session] = session_dependency
    auth._attempts.clear()
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://test',
                                 headers={'X-SelfENG-Request': '1', 'X-Real-IP': '203.0.113.7'}) as client:
        try:
            yield client, factory
        finally:
            app.dependency_overrides.clear()
            await engine.dispose()


def _request(headers: dict[str, str]) -> Request:
    scope = {'type': 'http', 'method': 'GET', 'path': '/', 'headers': [(k.lower().encode(), v.encode()) for k, v in headers.items()],
             'client': ('127.0.0.1', 5555), 'query_string': b''}
    return Request(scope)


def test_client_ip_prefers_real_ip_header():
    assert client_ip(_request({'X-Real-IP': '198.51.100.9'})) == '198.51.100.9'
    assert client_ip(_request({})) == '127.0.0.1'


def test_notice_text_escapes_html_and_shows_test_status():
    notice = registration_notice(name='<b>Ali</b>', login='ali', phone='+998901234567', level='A1',
                                 ip='203.0.113.7', channel='web', tested=False)
    text = _text(notice)
    assert '&lt;b&gt;Ali&lt;/b&gt;' in text
    assert 'o‘tmagan' in text and '203.0.113.7' in text and '+998901234567' in text


def test_export_requires_admin(tmp_path):
    async def run():
        async with clients(tmp_path) as (client, factory):
            assert (await client.get('/api/admin/users.xlsx')).status_code == 401
            await client.post('/api/auth/register', json={'username': 'reg001', 'password': 'hunter22-secret', 'name': 'Reg'})
            assert (await client.get('/api/admin/users.xlsx')).status_code == 403

    asyncio.run(run())


def test_registration_records_ip_and_admin_gets_xlsx(tmp_path):
    async def run():
        async with clients(tmp_path) as (client, factory):
            resp = await client.post('/api/auth/register', json={'username': 'adm777', 'password': 'hunter22-secret', 'name': 'Dilshod'})
            assert resp.status_code == 201
            async with factory() as session:
                user = await session.get(User, resp.json()['id'])
                assert user.registration_ip == '203.0.113.7'
                assert user.registration_channel == 'web'
                user.is_admin = True
                await session.commit()
            resp = await client.get('/api/admin/users.xlsx')
            assert resp.status_code == 200
            assert resp.headers['content-type'].startswith('application/vnd.openxmlformats')
            sheet = openpyxl.load_workbook(io.BytesIO(resp.content)).active
            rows = [tuple(row) for row in sheet.iter_rows(values_only=True)]
            assert rows[0] == ('Daraja', 'Ism', 'Telefon')
            assert any(row[1] == 'Dilshod' for row in rows[1:])

    asyncio.run(run())
