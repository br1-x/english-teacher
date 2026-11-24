"""Shadowing sets written by AI on a learner's own topic.

Revision ID: 0028
Revises: 0027
"""
from alembic import op
import sqlalchemy as sa

revision = "0028"
down_revision = "0027"
branch_labels = None
depends_on = None


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    if "shadowing_custom_sets" in inspector.get_table_names():
        return
    op.create_table(
        "shadowing_custom_sets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("topic", sa.String(80), nullable=False),
        sa.Column("title", sa.String(60), nullable=False),
        sa.Column("level", sa.String(4), nullable=False),
        sa.Column("sentences", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_shadowing_custom_user", "shadowing_custom_sets", ["user_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_shadowing_custom_user", table_name="shadowing_custom_sets")
    op.drop_table("shadowing_custom_sets")
