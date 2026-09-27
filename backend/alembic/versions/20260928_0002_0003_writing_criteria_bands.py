"""add ielts criteria bands to writing_submissions

Revision ID: 0003
Revises: 0002
Create Date: 2026-09-28

Phase 3.2 — `writing_submissions` ga to'rtta IELTS mezoni bo'yicha ALOHIDA
ustunlar qo'shiladi:

    band_tr   Task Response (Task 2) / Task Achievement (Task 1)
    band_cc   Coherence and Cohesion
    band_lr   Lexical Resource
    band_gra  Grammatical Range and Accuracy

Nega kerak? Ilgari faqat `band_estimate` (umumiy) va `feedback_uz` (matn)
saqlanardi. Tarix ekranida "nima uchun 6.5?" degan savolga javob berish
uchun mezonlar jadvali kerak, va u vaqt o'tishi bilan qaysi mezon
o'sganini ko'rsatadi — buning uchun ular SQL ustuni bo'lishi shart,
`feedback_uz` ichidagi matn emas.

Hammasi NULLABLE: mavjud yozuvlarda mezon yo'q, va dastur ularni
to'ldirib o'tira olmaydi (bahoni qayta hisoblab bo'lmaydi).

QO'LDA YOZILGAN (`--autogenerate` emas) — `0001`/`0002` bilan bir xil
sabab: `init_db()` hali ham `create_all` chaqiradi, va yangi ustunlar
FRESH bazada allaqachon mavjud bo'lardi, ya'ni avtogenerate bo'sh
migratsiya berardi.

To'g'riligini tekshirish (SKRATCH bazada, tirik bazada EMAS — CLAUDE.md):

    docker compose exec -T backend bash -c \\
      'DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic upgrade head && \\
       DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic check'

`alembic check` "No new upgrade operations detected" desa — bu fayl
`models.py` ga AYNAN mos.

DIQQAT — TIRIK BAZA: bu yerda ustun qo'shilyapti, jadval yaratilmayapti.
`create_all` mavjud jadvalga ustun QO'SHA OLMAYDI, shuning uchun tirik
bazada `alembic upgrade head` ni ILOVA ISHGA TUSHDAN OLDIN bajarish shart
emas — lekin baribir shu tartib tavsiya etiladi.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Ustunlar ro'yxati yagona joyda — `upgrade` va `downgrade` bir xil
# to'plam ustida ishlashi kafolatlanadi.
BAND_COLUMNS: tuple[str, ...] = ("band_tr", "band_cc", "band_lr", "band_gra")


def upgrade() -> None:
    # `batch_alter_table` — `env.py` da `render_as_batch=True` o'rnatilgan va
    # SQLite uchun bu majburiy yo'l (u ALTER TABLE cheklovlarini bilmaydi,
    # shuning uchun jadvalni qayta quradi).
    with op.batch_alter_table("writing_submissions") as batch:
        for column in BAND_COLUMNS:
            # NULLABLE va default'siz: mavjud qatorlarga NULL yoziladi.
            # Bu to'g'ri — o'sha ishlarning mezonlari hech qachon
            # hisoblanmagan.
            batch.add_column(sa.Column(column, sa.Float(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("writing_submissions") as batch:
        # Teskari tartibda tashlaymiz — nosimmetrik va o'qish oson.
        for column in reversed(BAND_COLUMNS):
            batch.drop_column(column)
