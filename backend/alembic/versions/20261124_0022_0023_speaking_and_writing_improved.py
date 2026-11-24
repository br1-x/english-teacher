"""Speaking Part 1 attempts and stored AI-corrected Writing versions.

Revision ID: 0023
Revises: 0022
"""
from alembic import op
import sqlalchemy as sa

revision = "0023"
down_revision = "0022"
branch_labels = None
depends_on = None


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    columns = {column["name"] for column in inspector.get_columns("writing_submissions")}
    # Databases first created with create_all already have these.
    with op.batch_alter_table("writing_submissions") as batch:
        if "improved_body" not in columns:
            batch.add_column(sa.Column("improved_body", sa.Text(), nullable=True))
        if "improved_changes" not in columns:
            batch.add_column(sa.Column("improved_changes", sa.JSON(), nullable=True))
    if "speaking_attempts" not in inspector.get_table_names():
        op.create_table(
            "speaking_attempts",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("session", sa.String(64), nullable=False),
            sa.Column("question_id", sa.String(32), nullable=False),
            sa.Column("topic", sa.String(64), nullable=False),
            sa.Column("question", sa.Text(), nullable=False),
            sa.Column("transcript", sa.Text(), nullable=False),
            sa.Column("duration_seconds", sa.Float(), nullable=False),
            sa.Column("band_fluency", sa.Float(), nullable=True),
            sa.Column("band_lexical", sa.Float(), nullable=True),
            sa.Column("band_grammar", sa.Float(), nullable=True),
            sa.Column("band_pronunciation", sa.Float(), nullable=True),
            sa.Column("overall_band", sa.Float(), nullable=True),
            sa.Column("feedback", sa.JSON(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint("user_id", "session", name="uq_speaking_session"),
        )
        op.create_index("ix_speaking_attempts_user_created", "speaking_attempts", ["user_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_speaking_attempts_user_created", table_name="speaking_attempts")
    op.drop_table("speaking_attempts")
    with op.batch_alter_table("writing_submissions") as batch:
        batch.drop_column("improved_changes")
        batch.drop_column("improved_body")
