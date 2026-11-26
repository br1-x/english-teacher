"""Grammar stories: one cached AI-written dialogue per grammar topic.

Revision ID: 0031
Revises: 0030
"""
from alembic import op
import sqlalchemy as sa

revision = "0031"
down_revision = "0030"
branch_labels = None
depends_on = None


def upgrade() -> None:
    if "grammar_stories" not in set(sa.inspect(op.get_bind()).get_table_names()):
        op.create_table(
            "grammar_stories",
            sa.Column("topic_id", sa.String(100), primary_key=True),
            sa.Column("version", sa.Integer(), nullable=False),
            sa.Column("payload", sa.JSON(), nullable=False),
            sa.Column("generated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        )


def downgrade() -> None:
    op.drop_table("grammar_stories")
