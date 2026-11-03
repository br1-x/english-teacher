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
from models import User


def configure(tmp_path, monkeypatch):
    path = tmp_path / 'migration.db'
    monkeypatch.setattr(settings, 'database_url', 'sqlite+aiosqlite:///' + str(path))
    root = Path(__file__).parents[1]
    config = Config(str(root / 'alembic.ini'))
    config.set_main_option('script_location', str(root / 'alembic'))
    return sa.create_engine('sqlite:///' + str(path)), config


def assert_current(engine):
    with engine.connect() as connection:
        assert connection.scalar(sa.text('select version_num from alembic_version')) == '0009'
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
