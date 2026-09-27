"""add onboarding fields to users

Revision ID: 0004
Revises: 0003
Create Date: 2026-09-28

Phase 3.3 — onboarding holati `users` jadvalida saqlanadi:

    onboarding_completed_at  diagnostika topshirilgan vaqt (NULL = o'tmagan)
    daily_study_minutes      kuniga o'qishga ajratiladigan daqiqa

Nega brauzer xotirasida (localStorage) emas? Chunki butun ilova holati
SQLite'da (CLAUDE.md) va bu belgi bo'yicha ikki narsa hal qilinadi:
React qobig'i qaysi ekranni ko'rsatishi, va reja/AI izohlari qanday
tuzilishi. Brauzer keshi tozalansa, o'sha ma'lumot yo'qolmasligi kerak.

`daily_study_minutes` uchun `server_default="60"` bor va u `nullable=False`:
mavjud qatorda qiymat bo'sh qolmasligi kerak (models.py dagi default 60
bilan bir xil). `onboarding_completed_at` esa NULL bo'lishi mumkin —
mavjud o'quvchi hali onboardingdan o'tmagan hisoblanadi va bu TO'G'RI:
u eski qobiq bilan yaratilgan, diagnostika topshirmagan.

To'g'riligini tekshirish (SKRATCH bazada, tirik bazada EMAS — CLAUDE.md):

    docker compose exec -T backend bash -c \\
      'DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic upgrade head && \\
       DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic check'
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # `batch_alter_table` — SQLite uchun majburiy yo'l (`env.py` da
    # `render_as_batch=True`).
    with op.batch_alter_table("users") as batch:
        batch.add_column(
            sa.Column("onboarding_completed_at", sa.DateTime(), nullable=True)
        )
        batch.add_column(
            sa.Column(
                "daily_study_minutes",
                sa.Integer(),
                nullable=False,
                server_default="60",
            )
        )


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.drop_column("daily_study_minutes")
        batch.drop_column("onboarding_completed_at")
