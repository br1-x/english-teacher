"""Learner reports about faulty grammar drills.

Revision ID: 0029
Revises: 0028
"""
from alembic import op
import sqlalchemy as sa

revision = "0029"
down_revision = "0028"
branch_labels = None
depends_on = None


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    if "drill_reports" in inspector.get_table_names():
        return
    op.create_table(
        "drill_reports",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("topic_id", sa.String(64), nullable=False),
        sa.Column("drill_key", sa.String(400), nullable=False),
        sa.Column("reason", sa.String(20), nullable=False),
        sa.Column("comment", sa.String(500), nullable=False),
        sa.Column("drill", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column("resolved_at", sa.DateTime(), nullable=True),
        sa.UniqueConstraint("user_id", "topic_id", "drill_key", name="uq_drill_report_user_drill"),
    )
    op.create_index("ix_drill_reports_topic_open", "drill_reports", ["topic_id", "resolved_at"])


def downgrade() -> None:
    op.drop_index("ix_drill_reports_topic_open", table_name="drill_reports")
    op.drop_table("drill_reports")
