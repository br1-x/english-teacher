"""
Alembic muhiti (environment).

Bu fayl Alembic'ni ilovaning SQLAlchemy modellari bilan bog'laydi:
`target_metadata` orqali autogenerate modellarni ko'radi va farqni topadi.

MUHIM IKKI QAROR:

1. URL `config.py` dan olinadi (`settings.database_url`), `alembic.ini` dan
   emas. Shunda manba bitta — `.env` o'zgarsa, migratsiya ham ergashadi.

2. Ulanish SINXRON. Ilova `sqlite+aiosqlite` ishlatadi, lekin SQLite —
   oddiy fayl, shuning uchun drayverni `sqlite` ga o'girib, sinxron
   ulanish yetarli. Bu Alembic'ning async shablonidagi
   `asyncio.run` + `run_sync` qatlamini butunlay yo'q qiladi.
"""

from __future__ import annotations

import sys
from logging.config import fileConfig
from pathlib import Path

from alembic import context
from sqlalchemy import create_engine, pool

# --- `backend/` ni import yo'liga qo'shamiz -------------------------------
# Konteynerda bu /app. `prepend_sys_path = .` ham shuni qiladi, lekin
# skript qayerdan chaqirilishidan qat'i nazar ishlashi uchun qo'lda ham
# qo'shamiz.
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config import settings  # noqa: E402
from models import Base  # noqa: E402

# --- Alembic konfiguratsiyasi ---------------------------------------------
config = context.config

if config.config_file_name is not None and config.attributes.get('configure_logger', True):
    fileConfig(config.config_file_name)

# Autogenerate shu metadata bilan solishtiradi.
target_metadata = Base.metadata


def _sync_url(url: str) -> str:
    """
    `sqlite+aiosqlite://...` -> `sqlite://...`

    Alembic sinxron drayver ishlatadi; fayl bir xil bo'lgani uchun
    ma'lumot yo'qolmaydi.
    """
    return url.replace("+aiosqlite", "")


# -----------------------------------------------------------------------------
#  Offline rejim (--sql) — SQL faylini generatsiya qilish uchun
# -----------------------------------------------------------------------------
def run_migrations_offline() -> None:
    context.configure(
        url=_sync_url(settings.database_url),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        # SQLite uchun MAJBURIY: u ALTER TABLE orqali cheklovlarni
        # o'zgartira olmaydi, shuning uchun Alembic jadvalni qayta
        # yaratadi ("batch" rejimi).
        render_as_batch=True,
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


# -----------------------------------------------------------------------------
#  Online rejim (oddiy `alembic upgrade`)
# -----------------------------------------------------------------------------
def run_migrations_online() -> None:
    connectable = create_engine(
        _sync_url(settings.database_url),
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            # `batch_alter_table` ichida jadval nusxasini yaratish uchun
            # vaqtinchalik jadval kerak — SQLite'da bu standart yo'l.
            render_as_batch=True,
            # Ustun turi o'zgarganini ham sezadi (masalan String(20)->String(40)).
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
