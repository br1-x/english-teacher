"""Persist daily vocabulary assignments and completion."""
from alembic import op
import sqlalchemy as sa

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade():
    if sa.inspect(op.get_bind()).has_table('daily_vocabulary'):
        return
    op.create_table(
        "daily_vocabulary",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("card_id", sa.Integer(), sa.ForeignKey("vocabulary.id", ondelete="CASCADE"), nullable=False),
        sa.Column("completed", sa.Boolean(), nullable=False),
        sa.Column("sentence", sa.Text(), nullable=True),
        sa.UniqueConstraint("user_id", "day", "card_id", name="uq_daily_vocabulary"),
    )


def downgrade():
    op.drop_table("daily_vocabulary")
