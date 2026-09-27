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


async def init_db() -> None:
    """Jadvallarni yaratadi (mavjud bo'lsa — tegmaydi)."""
    # Modellarni shu yerda import qilamiz: `models` moduli `Base`ni shu
    # fayldan oladi, tashqarida import qilsak — aylanma import bo'ladi.
    from models import Base as ModelsBase  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    logger.info("Baza tayyor: %s", settings.database_url)


async def dispose_db() -> None:
    """Ilova to'xtaganda ulanishlarni yopadi."""
    await engine.dispose()
    logger.info("Baza ulanishlari yopildi.")
