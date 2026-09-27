"""add exam_date to users, phase/span_days to study_plan

Revision ID: 0005
Revises: 0004
Create Date: 2026-09-28

Phase 4 — reja endi IMTIHON SANASIGA qadar quriladi:

    users.exam_date        imtihon kuni (NULLABLE — 0005 dan oldingilarda yo'q)
    study_plan.phase       foundation | skills | mock | final
    study_plan.span_days   qator nechta kunni qamraydi (1 = kunlik, 7 = haftalik)

Nega `span_days` kerak? Imtihon 6 oydan keyin bo'lsa, har kunga bitta
qator yozish ~180 qator beradi va UI o'qib bo'lmas holga keladi. Uzoq
qism haftalik nazorat nuqtalariga yig'iladi. "Bugungi kun" mantiqi
(`crud.get_current_plan_day`) QATORGA tayanadi, sanaga emas — shuning
uchun bu ustun hech narsani buzmaydi, u faqat ko'rsatkich.

`server_default` MAJBURIY: mavjud qatorlar (eski 10 kunlik reja) NULL
bo'lib qolmasligi kerak. Ular mantiqan "foundation" va 1 kunlik.

QO'LDA YOZILGAN (`--autogenerate` emas) — 0001-0004 bilan bir xil sabab:
`init_db()` hali ham `create_all` chaqiradi, shuning uchun FRESH bazada
yangi ustunlar allaqachon mavjud bo'lardi va avtogenerate bo'sh
migratsiya berardi.

To'g'riligini tekshirish (SKRATCH bazada, tirik bazada EMAS — CLAUDE.md):

    docker compose exec -T backend bash -c \\
      'DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic upgrade head && \\
       DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic check'
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # --- users.exam_date ---
    # NULLABLE: eski o'quvchilarda sana yo'q va uni o'ylab topib
    # bo'lmaydi. `None` bo'lsa reja eski 10 kunlik shaklda qoladi.
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("exam_date", sa.Date(), nullable=True))

    # --- study_plan.phase / span_days ---
    # NOT NULL + server_default: mavjud 10 qatorga qiymat yozilishi shart,
    # aks holda ular NULL bo'lib, `phase` bo'yicha guruhlash yiqilardi.
    with op.batch_alter_table("study_plan") as batch:
        batch.add_column(
            sa.Column(
                "phase",
                sa.String(length=16),
                nullable=False,
                server_default="foundation",
            )
        )
        batch.add_column(
            sa.Column(
                "span_days",
                sa.Integer(),
                nullable=False,
                server_default="1",
            )
        )


def downgrade() -> None:
    with op.batch_alter_table("study_plan") as batch:
        batch.drop_column("span_days")
        batch.drop_column("phase")

    with op.batch_alter_table("users") as batch:
        batch.drop_column("exam_date")
