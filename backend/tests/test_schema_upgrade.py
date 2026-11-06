"""Yangi o‘rnatish va oldingi create_all bazalarini ma’lumot yo‘qotmasdan yangilash."""
from pathlib import Path

import pytest
import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from config import settings
from database import Base, _upgrade_schema
from models import User, Vocabulary


def configure(tmp_path, monkeypatch):
    path = tmp_path / 'migration.db'
    monkeypatch.setattr(settings, 'database_url', 'sqlite+aiosqlite:///' + str(path))
    root = Path(__file__).parents[1]
    config = Config(str(root / 'alembic.ini'))
    config.set_main_option('script_location', str(root / 'alembic'))
    return sa.create_engine('sqlite:///' + str(path)), config


def assert_current(engine):
    with engine.connect() as connection:
        assert connection.scalar(sa.text('select version_num from alembic_version')) == '0012'
        assert compare_metadata(MigrationContext.configure(connection), Base.metadata) == []


def test_fresh_install_and_second_boot_are_idempotent(tmp_path, monkeypatch):
    engine, _ = configure(tmp_path, monkeypatch)
    _upgrade_schema()
    _upgrade_schema()
    assert_current(engine)
    engine.dispose()


def test_version_eight_data_survives_goal_and_transcript_migration(tmp_path, monkeypatch):
    engine, config = configure(tmp_path, monkeypatch)
    command.upgrade(config, '0008')
    with engine.begin() as connection:
        connection.execute(sa.text("INSERT INTO users (name,level,target_band,estimated_band,weak_areas,plan_day,streak_days,total_study_minutes,native_language,daily_study_minutes) VALUES ('Keep me','B1',7,5,'[]',1,0,0,'uz',60)"))
    _upgrade_schema()
    assert_current(engine)
    with engine.connect() as connection:
        assert connection.execute(sa.text('select name,level,goal_days from users')).one() == ('Keep me', 'B1', 0)
    engine.dispose()


def test_reroll_upgrade_preserves_existing_assignments_and_progress(tmp_path, monkeypatch):
    import datetime as dt
    engine, config = configure(tmp_path, monkeypatch)
    command.upgrade(config, '0010')
    with engine.begin() as connection:
        user_id = connection.execute(User.__table__.insert().values(name='Keep progress')).inserted_primary_key[0]
        card_id = connection.execute(Vocabulary.__table__.insert().values(
            user_id=user_id, word='apple', due_at=dt.date(2026, 11, 7), times_seen=5)).inserted_primary_key[0]
        connection.execute(sa.text('INSERT INTO daily_vocabulary (user_id, day, card_id, completed, sentence) '
                                   "VALUES (:user, '2026-11-07', :card, 1, 'My saved sentence.')"),
                           {'user': user_id, 'card': card_id})
    _upgrade_schema()
    assert_current(engine)
    with engine.connect() as connection:
        assert connection.execute(sa.text('SELECT completed, sentence, replaced_card_ids FROM daily_vocabulary')).one() == (
            1, 'My saved sentence.', '[]')
        assert connection.scalar(sa.text('SELECT times_seen FROM vocabulary')) == 5
    engine.dispose()


@pytest.mark.parametrize('version', [None, '0006'])
def test_legacy_create_all_tables_are_reconciled_without_duplicate_tables(tmp_path, monkeypatch, version):
    engine, _ = configure(tmp_path, monkeypatch)
    Base.metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(User.__table__.insert().values(name='Original user'))
        if version:
            connection.execute(sa.text('CREATE TABLE alembic_version (version_num VARCHAR(32) NOT NULL)'))
            connection.execute(sa.text('INSERT INTO alembic_version VALUES (:version)'), {'version': version})
    _upgrade_schema()
    assert_current(engine)
    with engine.connect() as connection:
        assert connection.scalar(sa.text('select name from users')) == 'Original user'
    engine.dispose()


def test_vocabulary_level_upgrade_from_reroll_version_keeps_unknown_legacy_words(tmp_path, monkeypatch):
    import datetime as dt
    engine,config=configure(tmp_path,monkeypatch)
    command.upgrade(config,'0011')
    with engine.begin() as connection:
        user_id=connection.execute(User.__table__.insert().values(name='Preserved learner')).inserted_primary_key[0]
        connection.execute(Vocabulary.__table__.insert().values(user_id=user_id,word='apple',
                           due_at=dt.date(2026,11,7),times_seen=7))
    _upgrade_schema()
    assert_current(engine)
    with engine.connect() as connection:
        assert connection.execute(sa.text('SELECT word,level,times_seen FROM vocabulary')).one()==('apple',None,7)
    engine.dispose()
