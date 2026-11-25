"""Drill reports: learner auth and scoping, idempotency, validation, admin review and regeneration."""
import asyncio
import uuid

from sqlalchemy import func, select

from models import DrillReport, GrammarSharedLesson, LearningAttempt, User
from services import drill_quality, grammar_drills
from services.grammar_course import TOPICS
from services.ollama_client import OllamaError
from test_admin import register_and_login, setup_clients
from test_grammar_drills import lesson_with_drills, raw_drills

TOPIC = TOPICS[0]['id']


async def make_attempt(factory, user_id, topic_id=TOPIC):
    attempt_id = uuid.uuid4().hex
    async with factory() as session:
        session.add(LearningAttempt(id=attempt_id, user_id=user_id, kind='grammar', topic_id=topic_id,
                                    level='A1', payload=lesson_with_drills()))
        await session.commit()
    return attempt_id


async def make_admin(factory, user_id):
    async with factory() as session:
        (await session.get(User, user_id)).is_admin = True
        await session.commit()


def report(client, attempt_id, drill_id=1, reason='translation', comment='', topic_id=TOPIC):
    return client.post(f'/api/grammar/{topic_id}/drill/report', json=dict(
        attempt_id=attempt_id, drill_id=drill_id, reason=reason, comment=comment))


async def reports(factory):
    async with factory() as session:
        return (await session.scalars(select(DrillReport).order_by(DrillReport.id))).all()


def test_report_requires_login_and_own_attempt(tmp_path):
    async def run():
        async with setup_clients(tmp_path) as (client, factory):
            r = await report(client, 'x' * 32)
            assert r.status_code == 401
            owner = await register_and_login(client, 'owner001')
            attempt_id = await make_attempt(factory, owner)
            await client.post('/api/auth/logout')
            await register_and_login(client, 'other001')
            r = await report(client, attempt_id)
            assert r.status_code == 404
            assert await reports(factory) == []

    asyncio.run(run())


def test_repeat_report_updates_the_same_row(tmp_path):
    async def run():
        async with setup_clients(tmp_path) as (client, factory):
            user_id = await register_and_login(client, 'learner01')
            attempt_id = await make_attempt(factory, user_id)
            assert (await report(client, attempt_id, 3, 'translation')).status_code == 200
            r = await report(client, attempt_id, 3, 'meaningless', '  gap   gʼalati  ')
            assert r.status_code == 200
            rows = await reports(factory)
            assert len(rows) == 1
            row = rows[0]
            assert (row.user_id, row.topic_id, row.reason, row.comment) == (user_id, TOPIC, 'meaningless', 'gap gʼalati')
            assert row.drill_key == 'or:i am a student' and row.drill['answer'] == 'I am a student'
            # Another drill is a separate report.
            assert (await report(client, attempt_id, 5, 'answer')).status_code == 200
            assert len(await reports(factory)) == 2

    asyncio.run(run())


def test_report_validation(tmp_path):
    async def run():
        async with setup_clients(tmp_path) as (client, factory):
            user_id = await register_and_login(client, 'learner02')
            attempt_id = await make_attempt(factory, user_id)
            assert (await report(client, attempt_id, reason='boring')).status_code == 422
            assert (await report(client, attempt_id, comment='x' * 501)).status_code == 422
            assert (await report(client, attempt_id, drill_id=0)).status_code == 422
            assert (await report(client, attempt_id, drill_id=99)).status_code == 404
            assert (await report(client, attempt_id, topic_id=TOPICS[1]['id'])).status_code == 404
            assert await reports(factory) == []

    asyncio.run(run())


def test_admin_review_is_admin_only_and_groups_reports(tmp_path):
    async def run():
        async with setup_clients(tmp_path) as (client, factory):
            first = await register_and_login(client, 'learner03')
            await report(client, await make_attempt(factory, first), 1, 'answer', 'ikkalasi ham toʼgʼri')
            await client.post('/api/auth/logout')
            second = await register_and_login(client, 'learner04')
            await report(client, await make_attempt(factory, second), 1, 'meaningless')
            urls = ['/api/admin/drill-reports']
            assert (await client.get(urls[0])).status_code == 403
            assert (await client.post(f'/api/admin/drill-reports/{TOPIC}/regenerate')).status_code == 403
            assert (await client.post(f'/api/admin/drill-reports/{TOPIC}/dismiss',
                                      json={'drill_key': 'c:x'})).status_code == 403
            await make_admin(factory, second)
            data = (await client.get(urls[0])).json()
            [group] = data['groups']
            assert group['count'] == 2 and group['reasons'] == {'answer': 1, 'meaningless': 1}
            assert group['drill']['answer'] == 'She is a doctor.' and group['comments'] == ['ikkalasi ham toʼgʼri']
            assert group['source'] == 'ai' and group['in_cache'] is False
            r = await client.post(f'/api/admin/drill-reports/{TOPIC}/dismiss', json={'drill_key': group['drill_key']})
            assert r.json()['resolved'] == 2
            assert (await client.get(urls[0])).json()['groups'] == []
            # A learner who reports again reopens their own report.
            await report(client, await make_attempt(factory, second), 1, 'other')
            assert (await client.get(urls[0])).json()['groups'][0]['count'] == 1

    asyncio.run(run())


def test_regenerate_replaces_cached_drills_and_resolves_reports(tmp_path, monkeypatch):
    new_raw = raw_drills()
    new_raw[0] = new_raw[0] | {'options': ['He is a pilot.', 'He are a pilot.'], 'answer': 'He is a pilot.'}
    fresh = grammar_drills.validate_drills(new_raw, TOPIC)
    calls = []

    async def generate(topic, payload):
        calls.append(topic['id'])
        if len(calls) == 1:
            raise OllamaError('down')
        return fresh
    monkeypatch.setattr(drill_quality, '_generate', generate)

    async def run():
        async with setup_clients(tmp_path) as (client, factory):
            user_id = await register_and_login(client, 'admin05')
            attempt_id = await make_attempt(factory, user_id)
            await report(client, attempt_id, 1, 'answer')
            await report(client, attempt_id, 3, 'translation')
            await make_admin(factory, user_id)
            assert (await client.post('/api/admin/drill-reports/a9-nope/regenerate')).status_code == 404
            assert (await client.post(f'/api/admin/drill-reports/{TOPIC}/regenerate')).status_code == 404
            async with factory() as session:
                session.add(GrammarSharedLesson(topic_id=TOPIC, payload=lesson_with_drills()))
                await session.commit()
            groups = (await client.get('/api/admin/drill-reports')).json()['groups']
            assert len(groups) == 2 and all(g['in_cache'] for g in groups)
            # AI failure leaves cache and reports untouched.
            assert (await client.post(f'/api/admin/drill-reports/{TOPIC}/regenerate')).status_code == 503
            assert len((await client.get('/api/admin/drill-reports')).json()['groups']) == 2
            r = await client.post(f'/api/admin/drill-reports/{TOPIC}/regenerate')
            assert r.status_code == 200 and r.json() == {'topic_id': TOPIC, 'drills': 6, 'resolved': 2}
            assert (await client.get('/api/admin/drill-reports')).json()['groups'] == []
            async with factory() as session:
                shared = await session.get(GrammarSharedLesson, TOPIC)
                assert shared.payload['teaching']['drills'] == fresh
                assert shared.payload['questions'] == lesson_with_drills()['questions']
                # The learner's own attempt (and its drills) is not touched.
                attempt = await session.get(LearningAttempt, attempt_id)
                assert attempt.payload['teaching']['drills'] == lesson_with_drills()['teaching']['drills']
                assert await session.scalar(select(func.count()).select_from(DrillReport)
                                            .where(DrillReport.resolved_at.is_(None))) == 0

    asyncio.run(run())
