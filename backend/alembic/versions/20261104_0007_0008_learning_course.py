"""Grammatika kursi natijalari va serverdagi diagnostika kalitlari."""
from alembic import op
import sqlalchemy as sa

revision = '0008'
down_revision = '0007'
branch_labels = None
depends_on = None


def upgrade():
    if not sa.inspect(op.get_bind()).has_table('learning_attempts'):
        op.create_table('learning_attempts',
            sa.Column('id', sa.String(40), primary_key=True),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('kind', sa.String(20), nullable=False),
            sa.Column('topic_id', sa.String(100), nullable=True),
            sa.Column('level', sa.String(4), nullable=False),
            sa.Column('payload', sa.JSON(), nullable=False),
            sa.Column('result', sa.JSON(), nullable=True),
            sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False))
        op.create_index('ix_learning_attempts_user_id', 'learning_attempts', ['user_id'])
    if not sa.inspect(op.get_bind()).has_table('grammar_progress'):
        op.create_table('grammar_progress',
            sa.Column('id', sa.Integer(), primary_key=True),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('topic_id', sa.String(100), nullable=False),
            sa.Column('best_score', sa.Float(), nullable=False),
            sa.Column('completed_at', sa.DateTime(), nullable=True),
            sa.UniqueConstraint('user_id', 'topic_id', name='uq_grammar_user_topic'))


def downgrade():
    op.drop_table('grammar_progress')
    op.drop_index('ix_learning_attempts_user_id', table_name='learning_attempts')
    op.drop_table('learning_attempts')
