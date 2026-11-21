"""Add the shared pre-generated test pool (placement and grammar quick tests)."""
from alembic import op
import sqlalchemy as sa

revision = '0016'
down_revision = '0015'
branch_labels = None
depends_on = None


def upgrade():
    if not sa.inspect(op.get_bind()).has_table('test_pool'):
        op.create_table(
            'test_pool',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('kind', sa.String(20), nullable=False),
            sa.Column('level', sa.String(4), nullable=False),
            sa.Column('variant_key', sa.String(20), nullable=False),
            sa.Column('version', sa.Integer(), nullable=False),
            sa.Column('variant', sa.Integer(), nullable=False),
            sa.Column('payload', sa.JSON(), nullable=False),
            sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint('kind', 'level', 'variant_key', 'version', 'variant',
                                name='uq_test_pool_variant'),
        )


def downgrade():
    op.drop_table('test_pool')
