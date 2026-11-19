"""Add grammar_shared_lessons table for shared AI lesson cache."""
from alembic import op
import sqlalchemy as sa

revision = '0013'
down_revision = '0012'
branch_labels = None
depends_on = None


def upgrade():
    if not sa.inspect(op.get_bind()).has_table('grammar_shared_lessons'):
        op.create_table(
            'grammar_shared_lessons',
            sa.Column('topic_id', sa.String(80), primary_key=True),
            sa.Column('payload', sa.JSON(), nullable=False),
            sa.Column(
                'generated_at',
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
        )


def downgrade():
    op.drop_table('grammar_shared_lessons')
