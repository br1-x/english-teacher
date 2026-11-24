"""Telegram bot growth: per-learner bot settings/referrals, the daily bot quiz and broadcast markers.

Revision ID: 0021
Revises: 0020
"""
from alembic import op
import sqlalchemy as sa

revision = "0021"
down_revision = "0020"
branch_labels = None
depends_on = None


def upgrade() -> None:
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    # Databases first created with create_all already have these.
    if "bot_profiles" not in tables:
        op.create_table(
            "bot_profiles",
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
            sa.Column("reminders_enabled", sa.Boolean(), server_default="1", nullable=False),
            sa.Column("blocked_at", sa.DateTime(), nullable=True),
            sa.Column("referral_code", sa.String(16), nullable=False),
            sa.Column("referred_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
            sa.Column("referral_rewarded_at", sa.DateTime(), nullable=True),
            sa.Column("last_reminder_day", sa.Date(), nullable=True),
            sa.Column("last_report_week", sa.Date(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        )
        op.create_index("ix_bot_profiles_referral_code", "bot_profiles", ["referral_code"], unique=True)
        op.create_index("ix_bot_profiles_referred_by", "bot_profiles", ["referred_by"])
    if "bot_quizzes" not in tables:
        op.create_table(
            "bot_quizzes",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("day", sa.Date(), nullable=False),
            sa.Column("payload", sa.JSON(), nullable=False),
            sa.Column("answered_at", sa.DateTime(), nullable=True),
            sa.Column("correct", sa.Boolean(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("user_id", "day", name="uq_bot_quiz_day"),
        )
    if "bot_markers" not in tables:
        op.create_table(
            "bot_markers",
            sa.Column("key", sa.String(64), primary_key=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        )


def downgrade() -> None:
    op.drop_table("bot_markers")
    op.drop_table("bot_quizzes")
    op.drop_index("ix_bot_profiles_referred_by", table_name="bot_profiles")
    op.drop_index("ix_bot_profiles_referral_code", table_name="bot_profiles")
    op.drop_table("bot_profiles")
