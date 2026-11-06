"""Remember replaced daily words so retries cannot replace another word."""
from alembic import op
import sqlalchemy as sa

revision = '0011'
down_revision = '0010'
branch_labels = None
depends_on = None


def upgrade():
    columns = {column['name'] for column in sa.inspect(op.get_bind()).get_columns('daily_vocabulary')}
    if 'replaced_card_ids' not in columns:
        op.add_column('daily_vocabulary', sa.Column('replaced_card_ids', sa.JSON(), nullable=False, server_default='[]'))


def downgrade():
    op.drop_column('daily_vocabulary', 'replaced_card_ids')
