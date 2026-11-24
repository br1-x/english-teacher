"""Game economy: hearts and outfit wallet, XP spend ledger, outfits, streak freezes, daily chest, pair streak.

Revision ID: 0022
Revises: 0021
"""
from alembic import op
import sqlalchemy as sa

revision = "0022"
down_revision = "0021"
branch_labels = None
depends_on = None


def _user_fk() -> sa.ForeignKey:
    return sa.ForeignKey("users.id", ondelete="CASCADE")


def upgrade() -> None:
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    # Databases first created with create_all already have these tables.
    if "learner_wallets" not in tables:
        op.create_table(
            "learner_wallets",
            sa.Column("user_id", sa.Integer(), _user_fk(), primary_key=True),
            sa.Column("hearts", sa.Integer(), nullable=False, server_default="5"),
            sa.Column("hearts_at", sa.DateTime(), nullable=True),
            sa.Column("coins", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("outfit", sa.String(24), nullable=True),
            sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        )
    if "xp_spends" not in tables:
        op.create_table(
            "xp_spends",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), _user_fk(), nullable=False),
            sa.Column("kind", sa.String(16), nullable=False),
            sa.Column("item", sa.String(24), nullable=False),
            sa.Column("ref", sa.String(64), nullable=False),
            sa.Column("amount", sa.Integer(), nullable=False),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("user_id", "ref", name="uq_xp_spend_ref"),
        )
        op.create_index("ix_xp_spends_user_id", "xp_spends", ["user_id"])
    if "learner_outfits" not in tables:
        op.create_table(
            "learner_outfits",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), _user_fk(), nullable=False),
            sa.Column("outfit", sa.String(24), nullable=False),
            sa.Column("paid_with", sa.String(8), nullable=False),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("user_id", "outfit", name="uq_learner_outfit"),
        )
        op.create_index("ix_learner_outfits_user_id", "learner_outfits", ["user_id"])
    if "streak_freezes" not in tables:
        op.create_table(
            "streak_freezes",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), _user_fk(), nullable=False),
            sa.Column("source", sa.String(8), nullable=False),
            sa.Column("acquired_day", sa.Date(), nullable=False),
            sa.Column("used_day", sa.Date(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("user_id", "used_day", name="uq_streak_freeze_day"),
        )
        op.create_index("ix_streak_freezes_user_id", "streak_freezes", ["user_id"])
    if "daily_chests" not in tables:
        op.create_table(
            "daily_chests",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), _user_fk(), nullable=False),
            sa.Column("day", sa.Date(), nullable=False),
            sa.Column("reward", sa.String(8), nullable=False),
            sa.Column("amount", sa.Integer(), nullable=False),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("user_id", "day", name="uq_daily_chest_day"),
        )
        op.create_index("ix_daily_chests_user_id", "daily_chests", ["user_id"])
    if "pair_streaks" not in tables:
        op.create_table(
            "pair_streaks",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("inviter_id", sa.Integer(), _user_fk(), nullable=False),
            sa.Column("invitee_id", sa.Integer(), _user_fk(), nullable=False),
            sa.Column("status", sa.String(10), nullable=False, server_default="pending"),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.Column("accepted_day", sa.Date(), nullable=True),
            sa.Column("ended_at", sa.DateTime(), nullable=True),
        )
        op.create_index("ix_pair_streaks_inviter_id", "pair_streaks", ["inviter_id"])
        op.create_index("ix_pair_streaks_invitee_id", "pair_streaks", ["invitee_id"])


def downgrade() -> None:
    op.drop_index("ix_pair_streaks_invitee_id", table_name="pair_streaks")
    op.drop_index("ix_pair_streaks_inviter_id", table_name="pair_streaks")
    op.drop_table("pair_streaks")
    op.drop_index("ix_daily_chests_user_id", table_name="daily_chests")
    op.drop_table("daily_chests")
    op.drop_index("ix_streak_freezes_user_id", table_name="streak_freezes")
    op.drop_table("streak_freezes")
    op.drop_index("ix_learner_outfits_user_id", table_name="learner_outfits")
    op.drop_table("learner_outfits")
    op.drop_index("ix_xp_spends_user_id", table_name="xp_spends")
    op.drop_table("xp_spends")
    op.drop_table("learner_wallets")
