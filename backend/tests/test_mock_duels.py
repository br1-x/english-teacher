"""Mock exam timing and scoping, duel fairness, certificates and admin statistics."""
import asyncio
import datetime as dt
import json

from fastapi import HTTPException
from sqlalchemy import func, select

from models import Duel, ListeningTest, MockAttempt, TestPoolItem, User, Vocabulary, XpEvent
from services import duels as duel_service, mock as mock_service
from tests.test_auth import clients, register


def listening_row() -> ListeningTest:
    questions = [{'id': i, 'kind': 'fill_blank', 'prompt': f'Gap {i} ______', 'answer': f'word{i}',
                  'explanation_uz': 'izoh'} for i in range(1, 25)]
    return ListeningTest(url='https://example.test/listening/1', title='Cambridge 20 Listening Test 1', book=20, test=1,
                         audio_path='abc.mp3', audio_bytes=10, questions=questions,
                         parts=[{'part': 1, 'instruction': 'Write ONE WORD', 'questions': questions[:10]},
                                {'part': 2, 'instruction': 'Write ONE WORD', 'questions': questions[10:]}])


def pool_item(level: str, title: str) -> TestPoolItem:
    reading = {'skill': 'reading', 'title': title, 'material': f'{title} passage text.',
               'questions': [{'id': n, 'kind': 'multiple_choice', 'prompt': f'{title} Q{n}', 'options': ['A', 'B', 'C', 'D'],
                              'answer': 'B', 'explanation_uz': 'izoh', 'level': level} for n in range(1, 6)]}
    return TestPoolItem(kind='placement', level=level, variant_key='l10', version=3, variant=1,
                        payload={'exercises': [reading]})


async def seed_content(factory):
    async with factory() as session:
        session.add(listening_row())
        session.add_all([pool_item(level, f'{level} text') for level in ('A2', 'B1', 'B2', 'C1')])
        await session.commit()


def no_keys(payload) -> bool:
    text = json.dumps(payload)
    return '"answer"' not in text and 'explanation_uz' not in text


def test_mock_exam_runs_in_order_hides_keys_and_is_scoped(tmp_path, monkeypatch):
    async def fake_chat(messages, temperature=0.3):
        return 'raw'

    def fake_feedback(raw):
        criteria = {key: {'band': 6.5} for key in mock_service.writing.CRITERIA_COLUMNS}
        return 'Yaxshi', {'overall_band': 6.5, 'criteria': criteria}

    monkeypatch.setattr(mock_service.ollama, 'chat', fake_chat)
    monkeypatch.setattr(mock_service.writing, 'extract_feedback', fake_feedback)

    async def run():
        async with clients(tmp_path) as (a, b, factory):
            assert (await a.post('/api/mock/start')).status_code == 401
            await register(a, 'alice')
            await register(b, 'bobby')
            await seed_content(factory)

            state = (await a.post('/api/mock/start')).json()
            assert state['stage'] == 'listening' and 1700 < state['seconds_left'] <= 1800
            assert state['content']['audio_url'].endswith('/abc.mp3') and no_keys(state)
            again = (await a.post('/api/mock/start')).json()
            assert again['id'] == state['id']  # Resume, never a second running exam.
            assert (await b.get(f"/api/mock/{state['id']}")).status_code == 404

            draft = {str(i): f'word{i}' for i in range(1, 13)}
            assert (await a.put(f"/api/mock/{state['id']}/draft", json={'stage': 'listening', 'answers': draft})).json()['saved']
            # The app was closed: the deadline passes and the listening draft is graded automatically.
            async with factory() as session:
                attempt = await session.get(MockAttempt, state['id'])
                attempt.stage_deadline = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) - dt.timedelta(minutes=5)
                await session.commit()
            reading = (await a.get(f"/api/mock/{state['id']}")).json()
            assert reading['stage'] == 'reading' and len(reading['content']['passages']) == 3 and no_keys(reading)
            assert [p['title'] for p in reading['content']['passages']] == ['A2 text', 'B1 text', 'B2 text']

            answers = {str(i): 'B' for i in range(1, 16)}
            writing = (await a.post(f"/api/mock/{state['id']}/submit", json={'stage': 'reading', 'answers': answers})).json()
            assert writing['stage'] == 'writing' and writing['content']['prompt']
            repeat = (await a.post(f"/api/mock/{state['id']}/submit", json={'stage': 'reading', 'answers': {}})).json()
            assert repeat['stage'] == 'writing'  # A retried submit does not regrade.

            essay = ' '.join(['Technology changes how people learn and work every day.'] * 30)
            grading = (await a.post(f"/api/mock/{state['id']}/submit", json={'stage': 'writing', 'answers': {'essay': essay}})).json()
            assert grading['stage'] == 'grading'
            done = (await a.post(f"/api/mock/{state['id']}/grade")).json()
            result = done['result']
            assert done['stage'] == 'done'
            assert result['listening']['correct'] == 12 and result['listening']['raw40'] == 20 and result['listening']['band'] == 5.5
            assert result['reading']['correct'] == 15 and result['reading']['band'] == 9.0
            assert result['writing']['band'] == 6.5
            assert result['overall_band'] == mock_service.overall_band([5.5, 9.0, 6.5]) == 7.0
            assert 'listening' in result['weak_skills'] and result['next_steps']

            history = (await a.get('/api/mock')).json()
            assert history['active_id'] is None and history['attempts'][0]['overall_band'] == 7.0
            assert (await b.get('/api/mock')).json()['attempts'] == []
    asyncio.run(run())


def test_band_rounding_and_tables():
    assert mock_service.overall_band([6.0, 6.5, 6.5]) == 6.5   # 6.33 -> 6.5
    assert mock_service.overall_band([6.0, 6.0, 6.5]) == 6.0   # 6.17 -> 6.0
    assert mock_service.overall_band([7.0, 7.5, 8.0]) == 7.5
    assert mock_service.overall_band([6.5, 7.0, 7.5, 7.0]) == 7.0  # 7.0 exactly
    assert mock_service.overall_band([6.5, 7.0, 7.5, 6.0]) == 7.0  # 6.75 -> 7.0
    assert mock_service.band_for(30, mock_service.LISTENING_BANDS) == 7.0
    assert mock_service.band_for(30, mock_service.READING_BANDS) == 7.0
    assert mock_service.band_for(0, mock_service.READING_BANDS) == 0.0
    assert mock_service.raw_to_40(12, 24) == 20


async def add_words(factory, user_id: int):
    async with factory() as session:
        for word, meaning in [('apple', 'olma'), ('river', 'daryo'), ('brave', 'jasur'), ('quiet', 'jim'),
                              ('build', 'qurmoq'), ('strong', 'kuchli; qudratli')]:
            session.add(Vocabulary(user_id=user_id, word=word, translation_uz=meaning, due_at=dt.date.today()))
        await session.commit()


async def rewind(factory, duel_id: str, field: str, seconds: int = 61):
    async with factory() as session:
        duel = await session.get(Duel, duel_id)
        setattr(duel, field, dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) - dt.timedelta(seconds=seconds))
        await session.commit()


def test_duel_same_rounds_single_run_and_winner_xp_once(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, b, factory):
            alice = (await register(a, 'alice')).json()['id']
            await register(b, 'bobby')
            assert (await a.post('/api/duels')).status_code == 409  # Needs at least 4 words.
            await add_words(factory, alice)
            created = (await a.post('/api/duels')).json()
            duel_id = created['id']
            assert created['role'] == 'challenger' and created['items'] is None

            mine = (await a.post(f'/api/duels/{duel_id}/start')).json()
            items = mine['items']
            assert len(items) == duel_service.ROUNDS and all(len(item['options']) == 4 for item in items)
            await rewind(factory, duel_id, 'challenger_started_at')
            picks = [item['answer'] for item in items[:12]]
            first = (await a.post(f'/api/duels/{duel_id}/finish', json={'picks': picks})).json()
            assert first['challenger']['result']['correct'] == 12 and first['items'] is None
            # No replay: a second run neither restarts the clock nor changes the score.
            replay = (await a.post(f'/api/duels/{duel_id}/finish', json={'picks': picks * 5})).json()
            assert replay['challenger']['result'] == first['challenger']['result']
            assert (await a.post(f'/api/duels/{duel_id}/start')).json()['items'] is None

            seen = (await b.get(f'/api/duels/{duel_id}')).json()
            assert seen['role'] == 'guest' and seen['challenger']['finished']
            theirs = (await b.post(f'/api/duels/{duel_id}/start')).json()
            assert theirs['role'] == 'opponent'
            assert [i['prompt'] for i in theirs['items']] == [i['prompt'] for i in items]
            await rewind(factory, duel_id, 'opponent_started_at')
            wrong = [(item['answer'] + 1) % 4 for item in theirs['items'][:12]]
            final = (await b.post(f'/api/duels/{duel_id}/finish', json={'picks': wrong})).json()
            assert final['winner'] == 'rival' and final['opponent']['result']['correct'] == 0
            assert (await a.get(f'/api/duels/{duel_id}')).json()['winner'] == 'me'
            await a.get('/api/duels')
            async with factory() as session:
                assert await session.scalar(select(func.count(XpEvent.id)).where(XpEvent.source == 'duel')) == 1
                carol = User(name='Carol')
                session.add(carol)
                await session.commit()
                try:
                    await duel_service.get_visible(session, carol, duel_id)
                    raise AssertionError('a third learner must not see a taken duel')
                except HTTPException as exc:
                    assert exc.status_code == 404

    asyncio.run(run())


def test_duel_scores_cannot_exceed_human_speed():
    items = [{'answer': 0, 'options': ['a', 'b', 'c', 'd']} for _ in range(80)]
    fast = duel_service.score_picks(items, [0] * 80, elapsed_seconds=2)
    assert fast['correct'] == 9  # 2 s / 0.25 s + 1
    full = duel_service.score_picks(items, [0] * 80, elapsed_seconds=60)
    assert full['correct'] == 80 and full['best_combo'] == 80
    assert duel_service.score_picks(items, [1, 0, 0, 0], 60)['score'] == 10 + 10 + 10


def test_certificates_baseline_then_new_levels_per_learner(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, b, factory):
            alice = (await register(a, 'alice')).json()['id']
            await register(b, 'bobby')
            assert (await a.get('/api/certificates')).json()['certificates'] == []
            async with factory() as session:
                session.add(XpEvent(user_id=alice, source='game', ref='big', amount=300, day=dt.date.today()))
                await session.commit()
            certs = (await a.get('/api/certificates')).json()['certificates']
            assert [(c['kind'], c['value'], c['new']) for c in certs] == [('xp', '3', True)]
            assert (await b.post(f"/api/certificates/{certs[0]['id']}/seen")).status_code == 404
            assert (await a.post(f"/api/certificates/{certs[0]['id']}/seen")).json()['ok']
            assert not (await a.get('/api/certificates')).json()['certificates'][0]['new']
            assert (await b.get('/api/certificates')).json()['certificates'] == []
    asyncio.run(run())


def test_admin_stats_are_admin_only_and_hide_credentials(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, b, factory):
            assert (await a.get('/api/admin/stats')).status_code == 401
            admin_id = (await register(a, 'adminuser')).json()['id']
            await register(b, 'bobby')
            assert (await b.get('/api/admin/stats')).status_code == 403
            async with factory() as session:
                (await session.get(User, admin_id)).is_admin = True
                await session.commit()
            response = await a.get('/api/admin/stats')
            assert response.status_code == 200
            data = response.json()
            assert data['total_users'] == 2 and len(data['learners']) == 2
            assert set(data['active_users']) == {'day', 'week', 'month'} and len(data['registrations']) == 14
            assert 'password' not in response.text and 'token' not in response.text.lower()
    asyncio.run(run())
