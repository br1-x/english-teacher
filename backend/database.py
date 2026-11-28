"""
SQLite ulanish qatlami (async).

Nega `aiosqlite`?  FastAPI async ishlaydi. Oddiy `sqlite3` har bir so'rovda
event loop'ni bloklab qo'yardi va LLM javobini kutayotgan boshqa so'rovlar
muzlab qolardi.

WAL rejimi (Write-Ahead Logging) SQLite'da bir vaqtda o'qish + yozishga
ruxsat beradi — bu bizga muhim, chunki chat oqimi ketayotganda progress
ma'lumotlari yoziladi.
"""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator

from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from config import settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    """Barcha modellar uchun asosiy klass (SQLAlchemy 2.0 uslubi)."""


# -----------------------------------------------------------------------------
#  Engine
# -----------------------------------------------------------------------------
#  `check_same_thread=False` — SQLite odatda faqat bitta threaddan ishlaydi.
#  Async drayver va threadpool ishlatganimiz uchun bu cheklovni olib tashlaymiz.
engine = create_async_engine(
    settings.database_url,
    echo=False,               # True qilsangiz — barcha SQL logga chiqadi (debug)
    future=True,
    pool_pre_ping=True,       # uzilgan ulanishni avtomatik tiklaydi
    connect_args={"check_same_thread": False, "timeout": 30},
)


@event.listens_for(engine.sync_engine, "connect")
def _configure_sqlite(dbapi_connection, _connection_record) -> None:
    """
    Har bir yangi ulanishda SQLite'ni sozlaydi.

    MUHIM: `foreign_keys=ON` — SQLite'da tashqi kalitlar STANDART bo'yicha
    O'CHIQ. Yoqmasak, ON DELETE CASCADE ishlamaydi va yetim yozuvlar qoladi.
    """
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA synchronous=NORMAL")
    cursor.execute("PRAGMA busy_timeout=10000")  # 10s kutish (lock bo'lsa)
    cursor.close()


# -----------------------------------------------------------------------------
#  Session factory
# -----------------------------------------------------------------------------
#  `expire_on_commit=False` — commit'dan keyin ham obyekt maydonlari o'qiladi.
#  Busiz har bir `obj.name` yangi SQL so'rov keltirib chiqarardi.
SessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


async def get_session() -> AsyncIterator[AsyncSession]:
    """
    FastAPI dependency: `session: AsyncSession = Depends(get_session)`.

    Xato yuz bersa — tranzaksiyani qaytaradi (rollback), so'ng yopadi.
    """
    async with SessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise


def _upgrade_schema():
    """Yangi va oldingi create_all bazalarini Alembic boshqaruviga o‘tkazish."""
    from pathlib import Path
    from alembic import command
    from alembic.config import Config
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext
    from sqlalchemy import create_engine, inspect, text
    from models import Base as ModelsBase
    root = Path(__file__).resolve().parent
    config = Config(str(root / 'alembic.ini'))
    config.set_main_option('script_location', str(root / 'alembic'))
    config.attributes['configure_logger'] = False
    sync = create_engine(settings.database_url.replace('sqlite+aiosqlite', 'sqlite'))
    stamp = None
    with sync.connect() as connection:
        tables = set(inspect(connection).get_table_names())
        version = connection.scalar(text('SELECT version_num FROM alembic_version')) if 'alembic_version' in tables else None
        if 'users' in tables and not version:
            # Faqat ma’lum create_all sxemasini taniymiz; noma’lum sxema jim o‘zgartirilmaydi.
            differences = compare_metadata(MigrationContext.configure(connection), ModelsBase.metadata)
            allowed_tables = {'daily_vocabulary', 'learning_attempts', 'grammar_progress', 'auth_sessions'}
            allowed_columns = {('users', 'goal_type'), ('users', 'goal_days'), ('users', 'target_level'),
                               ('daily_vocabulary', 'replaced_card_ids'),
                               ('study_plan', 'tasks'), ('listening_tests', 'transcript_segments'),
                               ('users', 'username'), ('users', 'password_hash')}
            for difference in differences:
                if not isinstance(difference, tuple):
                    raise RuntimeError('Baza sxemasi aniqlanmadi. Alembic migratsiyasini tekshiring.')
                kind = difference[0]
                allowed = (kind == 'add_table' and difference[1].name in allowed_tables
                    or kind in {'add_index', 'remove_index'} and (difference[1].table.name in allowed_tables or difference[1].name in {'ix_users_name', 'ix_users_username'})
                    or kind == 'add_column' and (difference[2], difference[3].name) in allowed_columns)
                if not allowed:
                    raise RuntimeError('Eski baza sxemasi kutilgan tuzilishga mos emas. Migratsiya talab qilinadi.')
            stamp = '0010' if 'auth_sessions' in tables else '0008' if {'daily_vocabulary', 'learning_attempts', 'grammar_progress'} <= tables else '0006'
    sync.dispose()
    if stamp:
        command.stamp(config, stamp)
    command.upgrade(config, 'head')


async def init_db() -> None:
    """So‘rovlar qabul qilinishidan oldin sxema migratsiyasini yakunlaydi."""
    import asyncio
    settings.ensure_directories()
    await asyncio.to_thread(_upgrade_schema)
    logger.info('Baza va migratsiyalar tayyor: %s', settings.database_url)


async def dispose_db() -> None:
    """Ilova to'xtaganda ulanishlarni yopadi."""
    await engine.dispose()
    logger.info("Baza ulanishlari yopildi.")

# db module
