"""add articles and writing_submissions

Revision ID: 0002
Revises: 0001
Create Date: 2026-09-27

Phase 2.4 — ikkita yangi jadval:

    articles              — scraper yuklagan o'quv matnlari
    writing_submissions   — yozma ishlar

QO'LDA YOZILGAN (`--autogenerate` bilan emas). Sabab `0001` bilan bir xil:
`init_db()` hali ham `create_all` chaqiradi, va yangi jadval FRESH bazada
`create_all` orqali allaqachon mavjud bo'ladi — avtogenerate "farq yo'q"
deb bo'sh migratsiya berardi.

To'g'riligini tekshirish (SKRATCH bazada, tirik bazada EMAS — CLAUDE.md):

    docker compose exec -T backend bash -c \\
      'DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic upgrade head && \\
       DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic check'

`alembic check` "No new upgrade operations detected" desa — bu fayl
`models.py` ga AYNAN mos.

FRESH baza uchun ogohlantirish: avval `alembic upgrade head`, keyin ilovani
ishga tushiring. Aks holda `create_all` jadvallarni yaratib qo'yadi va
migratsiya "table already exists" bilan yiqiladi.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # ------------------------------------------------------------- articles
    op.create_table(
        "articles",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("url", sa.String(length=600), nullable=False),
        sa.Column("title", sa.String(length=300), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("source", sa.String(length=40), nullable=False),
        sa.Column("extractor", sa.String(length=20), nullable=False),
        sa.Column("word_count", sa.Integer(), nullable=False),
        sa.Column("difficulty", sa.String(length=4), nullable=False),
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
    # `unique=True` — bir xil maqola ikki marta saqlanmasin.
    op.create_index("ix_articles_url", "articles", ["url"], unique=True)
    op.create_index("ix_articles_source", "articles", ["source"], unique=False)
    op.create_index("ix_articles_difficulty", "articles", ["difficulty"], unique=False)
    op.create_index("ix_articles_fetched_at", "articles", ["fetched_at"], unique=False)

    # -------------------------------------------------- writing_submissions
    op.create_table(
        "writing_submissions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("task_type", sa.String(length=8), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("word_count", sa.Integer(), nullable=False),
        sa.Column("band_estimate", sa.Float(), nullable=True),
        sa.Column("feedback_uz", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_writing_submissions_user_id", "writing_submissions", ["user_id"], unique=False
    )
    op.create_index(
        "ix_writing_submissions_task_type", "writing_submissions", ["task_type"], unique=False
    )
    op.create_index(
        "ix_writing_submissions_created_at",
        "writing_submissions",
        ["created_at"],
        unique=False,
    )


def downgrade() -> None:
    # Indekslar jadval bilan birga o'chadi, lekin aniq yozamiz —
    # ba'zi drayverlar jadval indekslarini avtomatik tashlamaydi.
    op.drop_index("ix_writing_submissions_created_at", table_name="writing_submissions")
    op.drop_index("ix_writing_submissions_task_type", table_name="writing_submissions")
    op.drop_index("ix_writing_submissions_user_id", table_name="writing_submissions")
    op.drop_table("writing_submissions")

    op.drop_index("ix_articles_fetched_at", table_name="articles")
    op.drop_index("ix_articles_difficulty", table_name="articles")
    op.drop_index("ix_articles_source", table_name="articles")
    op.drop_index("ix_articles_url", table_name="articles")
    op.drop_table("articles")
