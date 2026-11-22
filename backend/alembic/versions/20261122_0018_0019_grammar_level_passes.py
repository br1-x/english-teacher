"""Grammar path levels proven by a level test (checkpoint or jump).

Revision ID: 0019
Revises: 0018
"""
from alembic import op
import sqlalchemy as sa

revision = "0019"
down_revision = "0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Databases first created with create_all already have the table.
    if "grammar_level_passes" in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        "grammar_level_passes",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("level", sa.String(4), nullable=False),
        sa.Column("score", sa.Float(), nullable=False),
        sa.Column("mode", sa.String(16), nullable=False),
        sa.Column("passed_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("user_id", "level", name="uq_grammar_level_pass"),
    )
    op.create_index("ix_grammar_level_passes_user_id", "grammar_level_passes", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_grammar_level_passes_user_id", table_name="grammar_level_passes")
    op.drop_table("grammar_level_passes")
