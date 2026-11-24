"""Speaking mock sessions, shadowing/picture speaking attempts and writing rewrite loops.

Revision ID: 0026
Revises: 0025
"""
from alembic import op
import sqlalchemy as sa

revision = "0026"
down_revision = "0025"
branch_labels = None
depends_on = None


def upgrade() -> None:
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    if "speaking_mock_sessions" not in tables:
        op.create_table(
            "speaking_mock_sessions",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("status", sa.String(12), nullable=False),
            sa.Column("plan", sa.JSON(), nullable=False),
            sa.Column("answers", sa.JSON(), nullable=False),
            sa.Column("result", sa.JSON(), nullable=True),
            sa.Column("overall_band", sa.Float(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.Column("finished_at", sa.DateTime(), nullable=True),
        )
        op.create_index("ix_speaking_mock_user_created", "speaking_mock_sessions", ["user_id", "created_at"])
    if "speaking_practice_attempts" not in tables:
        op.create_table(
            "speaking_practice_attempts",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("session", sa.String(64), nullable=False),
            sa.Column("kind", sa.String(16), nullable=False),
            sa.Column("item_id", sa.String(64), nullable=False),
            sa.Column("transcript", sa.Text(), nullable=False),
            sa.Column("score", sa.Float(), nullable=True),
            sa.Column("result", sa.JSON(), nullable=False),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("user_id", "session", name="uq_speaking_practice_session"),
        )
        op.create_index("ix_speaking_practice_user_kind", "speaking_practice_attempts",
                        ["user_id", "kind", "created_at"])
    if "writing_revisions" not in tables:
        op.create_table(
            "writing_revisions",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("submission_id", sa.Integer(),
                      sa.ForeignKey("writing_submissions.id", ondelete="CASCADE"), nullable=False),
            sa.Column("sentences", sa.JSON(), nullable=False),
            sa.Column("upgrades", sa.JSON(), nullable=False),
            sa.Column("revised_body", sa.Text(), nullable=True),
            sa.Column("revised_band", sa.Float(), nullable=True),
            sa.Column("revised_criteria", sa.JSON(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("submission_id", name="uq_writing_revision_submission"),
        )
        op.create_index("ix_writing_revisions_user_id", "writing_revisions", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_writing_revisions_user_id", table_name="writing_revisions")
    op.drop_table("writing_revisions")
    op.drop_index("ix_speaking_practice_user_kind", table_name="speaking_practice_attempts")
    op.drop_table("speaking_practice_attempts")
    op.drop_index("ix_speaking_mock_user_created", table_name="speaking_mock_sessions")
    op.drop_table("speaking_mock_sessions")
