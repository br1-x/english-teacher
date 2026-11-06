"""Record vocabulary teaching levels without guessing legacy classifications."""
from alembic import op
import sqlalchemy as sa

revision = '0012'
down_revision = '0011'
branch_labels = None
depends_on = None


def upgrade():
    columns = {column['name'] for column in sa.inspect(op.get_bind()).get_columns('vocabulary')}
    if 'level' not in columns:
        op.add_column('vocabulary', sa.Column('level', sa.String(4), nullable=True))


def downgrade():
    op.drop_column('vocabulary', 'level')
