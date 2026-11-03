"""add listening_tests

Revision ID: 0006
Revises: 0005
Create Date: 2026-09-28

Phase 4 — Listening moduli haqiqiy manbadan ishlashi uchun kesh jadvali:

    listening_tests — ieltsextremes.com dan olingan Cambridge testlari

Nega alohida jadval? Uch sabab, va ularning ikkitasi `articles` dan
jiddiy farq qiladi:

  1. **Audio ko'chiriladi.** `audio_url` — manba, `audio_path` — bizning
     nusxa. Sayt MP3 ni o'zgartirsa yoki o'chirsa ham mashq ishlayveradi.
  2. **Transkript manbada YO'Q.** Sayt sahifasida "transcript" so'zi
     umuman uchramaydi — matn lokal Whisper bilan yaratiladi va
     `transcript` ustunida saqlanadi. Uni qayta hisoblash 30-60 soniya
     CPU vaqti, shuning uchun `transcript_status` kesh holatini
     kuzatadi (none | pending | ready | failed).
  3. **Savollar tayyor.** Model ularni yozmaydi — saytdan ajratiladi.
     `questions` (tekis ro'yxat) va `parts` (bo'limlarga ajratilgan)
     ikkalasi ham saqlanadi: birinchisi `test_answers` bilan
     solishtirish uchun, ikkinchisi UI uchun.

Kitob 12 "test 5-8" deb raqamlangan — `book`/`test` manbadagi raqamni
saqlaydi (javob kaliti ham shunday raqamlangan), 1-4 ga o'girilmaydi.

QO'LDA YOZILGAN (`--autogenerate` emas) — 0001-0005 bilan bir xil sabab:
`init_db()` hali ham `create_all` chaqiradi, shuning uchun FRESH bazada
jadval allaqachon mavjud bo'lardi va avtogenerate bo'sh migratsiya berardi.

To'g'riligini tekshirish (SKRATCH bazada, tirik bazada EMAS — CLAUDE.md):

    docker compose exec -T backend bash -c \\
      'DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic upgrade head && \\
       DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic check'
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "listening_tests",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("url", sa.String(length=600), nullable=False),
        sa.Column("title", sa.String(length=300), nullable=False),
        sa.Column("book", sa.Integer(), nullable=False),
        sa.Column("test", sa.Integer(), nullable=False),
        sa.Column("audio_url", sa.String(length=600), nullable=False),
        # NULLABLE: qator avval yoziladi, audio keyin yuklanadi. Yuklash
        # muvaffaqiyatsiz bo'lsa ham savollar saqlanib qoladi.
        sa.Column("audio_path", sa.String(length=400), nullable=True),
        sa.Column("audio_bytes", sa.Integer(), nullable=False),
        # NULLABLE: transkript hali yaratilmagan bo'lishi mumkin.
        sa.Column("transcript", sa.Text(), nullable=True),
        sa.Column("transcript_status", sa.String(length=16), nullable=False),
        sa.Column("questions", sa.JSON(), nullable=False),
        sa.Column("parts", sa.JSON(), nullable=False),
        sa.Column("answers_url", sa.String(length=600), nullable=True),
        sa.Column(
            "fetched_at",
            sa.DateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    # `unique=True` — bir xil test ikki marta saqlanmasin (tabiiy kalit).
    op.create_index("ix_listening_tests_url", "listening_tests", ["url"], unique=True)
    op.create_index("ix_listening_tests_book", "listening_tests", ["book"], unique=False)
    op.create_index("ix_listening_tests_test", "listening_tests", ["test"], unique=False)
    op.create_index(
        "ix_listening_tests_transcript_status",
        "listening_tests",
        ["transcript_status"],
        unique=False,
    )
    op.create_index(
        "ix_listening_tests_fetched_at",
        "listening_tests",
        ["fetched_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_listening_tests_fetched_at", table_name="listening_tests")
    op.drop_index("ix_listening_tests_transcript_status", table_name="listening_tests")
    op.drop_index("ix_listening_tests_test", table_name="listening_tests")
    op.drop_index("ix_listening_tests_book", table_name="listening_tests")
    op.drop_index("ix_listening_tests_url", table_name="listening_tests")
    op.drop_table("listening_tests")
