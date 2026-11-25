"""Grammar topic mastery crowns, spaced mistake review and the practice log.

Revision ID: 0030
Revises: 0029
"""
from alembic import op
import sqlalchemy as sa

revision = "0030"
down_revision = "0029"
branch_labels = None
depends_on = None


def upgrade() -> None:
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    if "grammar_mastery" not in tables:
        op.create_table(
            "grammar_mastery",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("topic_id", sa.String(100), nullable=False),
            sa.Column("crowns", sa.Integer(), nullable=False),
            sa.Column("practiced_on", sa.Date(), nullable=True),
            sa.Column("crown_on", sa.Date(), nullable=True),
            sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("user_id", "topic_id", name="uq_grammar_mastery"),
        )
    if "grammar_review_items" not in tables:
        op.create_table(
            "grammar_review_items",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("mistake_id", sa.Integer(), sa.ForeignKey("mistakes.id", ondelete="CASCADE"), nullable=False),
            sa.Column("step", sa.Integer(), nullable=False),
            sa.Column("due_on", sa.Date(), nullable=True),
            sa.Column("wrong_seen", sa.Integer(), nullable=False),
            sa.Column("reviewed_on", sa.Date(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("user_id", "mistake_id", name="uq_grammar_review_item"),
        )
        op.create_index("ix_grammar_review_due", "grammar_review_items", ["user_id", "due_on"])
    if "grammar_practice_log" not in tables:
        op.create_table(
            "grammar_practice_log",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("ref", sa.String(64), nullable=False),
            sa.Column("topic_id", sa.String(100), nullable=False),
            sa.Column("source", sa.String(10), nullable=False),
            sa.Column("day", sa.Date(), nullable=False),
            sa.Column("correct", sa.Integer(), nullable=False),
            sa.Column("total", sa.Integer(), nullable=False),
            sa.Column("crowns_before", sa.Integer(), nullable=False),
            sa.Column("crowns_after", sa.Integer(), nullable=False),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("user_id", "ref", "topic_id", name="uq_grammar_practice_log"),
        )
        op.create_index("ix_grammar_practice_day", "grammar_practice_log", ["user_id", "day"])


def downgrade() -> None:
    op.drop_index("ix_grammar_practice_day", table_name="grammar_practice_log")
    op.drop_table("grammar_practice_log")
    op.drop_index("ix_grammar_review_due", table_name="grammar_review_items")
    op.drop_table("grammar_review_items")
    op.drop_table("grammar_mastery")
