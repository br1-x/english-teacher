"""Telegram sign-up: users.telegram_id and users.phone, plus the bot conversation state.

Revision ID: 0020
Revises: 0019
"""
from alembic import op
import sqlalchemy as sa

revision = "0020"
down_revision = "0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    columns = {column["name"] for column in inspector.get_columns("users")}
    # Databases first created with create_all already have these.
    with op.batch_alter_table("users") as batch:
        if "telegram_id" not in columns:
            batch.add_column(sa.Column("telegram_id", sa.BigInteger(), nullable=True))
        if "phone" not in columns:
            batch.add_column(sa.Column("phone", sa.String(16), nullable=True))
    indexes = {index["name"] for index in sa.inspect(op.get_bind()).get_indexes("users")}
    if "ix_users_telegram_id" not in indexes:
        op.create_index("ix_users_telegram_id", "users", ["telegram_id"], unique=True)
    if "ix_users_phone" not in indexes:
        op.create_index("ix_users_phone", "users", ["phone"], unique=True)
    if "telegram_signups" not in inspector.get_table_names():
        op.create_table(
            "telegram_signups",
            sa.Column("telegram_id", sa.BigInteger(), primary_key=True),
            sa.Column("step", sa.String(24), nullable=False),
            sa.Column("data", sa.JSON(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        )


def downgrade() -> None:
    op.drop_table("telegram_signups")
    op.drop_index("ix_users_phone", table_name="users")
    op.drop_index("ix_users_telegram_id", table_name="users")
    with op.batch_alter_table("users") as batch:
        batch.drop_column("phone")
        batch.drop_column("telegram_id")
