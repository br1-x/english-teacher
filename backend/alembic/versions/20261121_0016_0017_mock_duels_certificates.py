"""Mock exams, 60-second duels and level certificates."""
from alembic import op
import sqlalchemy as sa

revision = '0017'
down_revision = '0016'
branch_labels = None
depends_on = None


def upgrade():
    inspector = sa.inspect(op.get_bind())
    if not inspector.has_table('mock_attempts'):
        op.create_table(
            'mock_attempts',
            sa.Column('id', sa.String(40), primary_key=True),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('stage', sa.String(12), nullable=False),
            sa.Column('payload', sa.JSON(), nullable=False),
            sa.Column('drafts', sa.JSON(), nullable=False),
            sa.Column('sections', sa.JSON(), nullable=False),
            sa.Column('stage_deadline', sa.DateTime(), nullable=False),
            sa.Column('result', sa.JSON(), nullable=True),
            sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.Column('completed_at', sa.DateTime(), nullable=True),
        )
        op.create_index('ix_mock_attempts_user_created', 'mock_attempts', ['user_id', 'created_at'])
    if not inspector.has_table('duels'):
        op.create_table(
            'duels',
            sa.Column('id', sa.String(24), primary_key=True),
            sa.Column('challenger_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('opponent_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=True),
            sa.Column('items', sa.JSON(), nullable=False),
            sa.Column('challenger_started_at', sa.DateTime(), nullable=True),
            sa.Column('opponent_started_at', sa.DateTime(), nullable=True),
            sa.Column('challenger_result', sa.JSON(), nullable=True),
            sa.Column('opponent_result', sa.JSON(), nullable=True),
            sa.Column('winner_id', sa.Integer(), nullable=True),
            sa.Column('expires_at', sa.DateTime(), nullable=False),
            sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        )
        op.create_index('ix_duels_challenger_id', 'duels', ['challenger_id'])
        op.create_index('ix_duels_opponent_id', 'duels', ['opponent_id'])
    if not inspector.has_table('certificates'):
        op.create_table(
            'certificates',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('kind', sa.String(12), nullable=False),
            sa.Column('value', sa.String(12), nullable=False),
            sa.Column('seen_at', sa.DateTime(), nullable=True),
            sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint('user_id', 'kind', 'value', name='uq_certificate'),
        )


def downgrade():
    op.drop_table('certificates')
    op.drop_index('ix_duels_opponent_id', table_name='duels')
    op.drop_index('ix_duels_challenger_id', table_name='duels')
    op.drop_table('duels')
    op.drop_index('ix_mock_attempts_user_created', table_name='mock_attempts')
    op.drop_table('mock_attempts')
