"""Add XP events, daily quests, mistake notebook and mini-game scores."""
from alembic import op
import sqlalchemy as sa

revision = '0015'
down_revision = '0014'
branch_labels = None
depends_on = None


def _user_fk():
    return sa.ForeignKey('users.id', ondelete='CASCADE')


def upgrade():
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    if 'xp_events' not in tables:
        op.create_table(
            'xp_events',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('user_id', sa.Integer(), _user_fk(), nullable=False),
            sa.Column('source', sa.String(20), nullable=False),
            sa.Column('ref', sa.String(120), nullable=False),
            sa.Column('amount', sa.Integer(), nullable=False),
            sa.Column('day', sa.Date(), nullable=False),
            sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint('user_id', 'source', 'ref', name='uq_xp_event'),
        )
        op.create_index('ix_xp_events_day_user', 'xp_events', ['day', 'user_id'])
    if 'daily_quests' not in tables:
        op.create_table(
            'daily_quests',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('user_id', sa.Integer(), _user_fk(), nullable=False),
            sa.Column('day', sa.Date(), nullable=False),
            sa.Column('kind', sa.String(20), nullable=False),
            sa.Column('target', sa.Integer(), nullable=False),
            sa.Column('reward_xp', sa.Integer(), nullable=False),
            sa.Column('completed_at', sa.DateTime(), nullable=True),
            sa.UniqueConstraint('user_id', 'day', 'kind', name='uq_daily_quest'),
        )
    if 'mistakes' not in tables:
        op.create_table(
            'mistakes',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('user_id', sa.Integer(), _user_fk(), nullable=False),
            sa.Column('source', sa.String(20), nullable=False),
            sa.Column('fingerprint', sa.String(64), nullable=False),
            sa.Column('question', sa.JSON(), nullable=False),
            sa.Column('times_wrong', sa.Integer(), nullable=False),
            sa.Column('correct_streak', sa.Integer(), nullable=False),
            sa.Column('last_attempt', sa.String(64), nullable=True),
            sa.Column('last_correct', sa.Boolean(), nullable=True),
            sa.Column('resolved_at', sa.DateTime(), nullable=True),
            sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint('user_id', 'fingerprint', name='uq_mistake'),
        )
        op.create_index('ix_mistakes_user_open', 'mistakes', ['user_id', 'resolved_at'])
    if 'game_scores' not in tables:
        op.create_table(
            'game_scores',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('user_id', sa.Integer(), _user_fk(), nullable=False),
            sa.Column('game', sa.String(20), nullable=False),
            sa.Column('session', sa.String(64), nullable=False),
            sa.Column('score', sa.Integer(), nullable=False),
            sa.Column('correct', sa.Integer(), nullable=False),
            sa.Column('wrong', sa.Integer(), nullable=False),
            sa.Column('best_combo', sa.Integer(), nullable=False),
            sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.UniqueConstraint('user_id', 'session', name='uq_game_session'),
        )
        op.create_index('ix_game_scores_user_game', 'game_scores', ['user_id', 'game'])


def downgrade():
    op.drop_index('ix_game_scores_user_game', 'game_scores')
    op.drop_table('game_scores')
    op.drop_index('ix_mistakes_user_open', 'mistakes')
    op.drop_table('mistakes')
    op.drop_table('daily_quests')
    op.drop_index('ix_xp_events_day_user', 'xp_events')
    op.drop_table('xp_events')
