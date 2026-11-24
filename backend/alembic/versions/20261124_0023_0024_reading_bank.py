"""Imported IELTS Reading practice tests: one row per graded attempt.

Revision ID: 0024
Revises: 0023
"""
from alembic import op
import sqlalchemy as sa

revision = "0024"
down_revision = "0023"
branch_labels = None
depends_on = None


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    if "reading_bank_attempts" in inspector.get_table_names():
        return
    op.create_table(
        "reading_bank_attempts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("session", sa.String(64), nullable=False),
        sa.Column("test_id", sa.String(48), nullable=False),
        sa.Column("answers", sa.JSON(), nullable=False),
        sa.Column("correct", sa.Integer(), nullable=False),
        sa.Column("total", sa.Integer(), nullable=False),
        sa.Column("band", sa.Float(), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("user_id", "session", name="uq_reading_bank_session"),
    )
    op.create_index("ix_reading_bank_attempts_user_test", "reading_bank_attempts", ["user_id", "test_id"])


def downgrade() -> None:
    op.drop_index("ix_reading_bank_attempts_user_test", table_name="reading_bank_attempts")
    op.drop_table("reading_bank_attempts")
