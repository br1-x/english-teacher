"""Separate account credentials and revocable sessions; preserve learner IDs."""
from alembic import op
import sqlalchemy as sa
revision = '0010'
down_revision = '0009'
branch_labels = None
depends_on = None


def upgrade():
    inspector = sa.inspect(op.get_bind())
    columns = {c['name'] for c in inspector.get_columns('users')}
    if 'username' not in columns:
        op.add_column('users', sa.Column('username', sa.String(32), nullable=True))
    if 'password_hash' not in columns:
        op.add_column('users', sa.Column('password_hash', sa.String(256), nullable=True))
    indexes = {i['name']: i for i in inspector.get_indexes('users')}
    if indexes.get('ix_users_name', {}).get('unique'):
        op.drop_index('ix_users_name', table_name='users')
        op.create_index('ix_users_name', 'users', ['name'])
    if 'ix_users_username' not in indexes:
        op.create_index('ix_users_username', 'users', ['username'], unique=True)
    if 'auth_sessions' not in inspector.get_table_names():
        op.create_table('auth_sessions',
            sa.Column('token_hash', sa.String(64), primary_key=True),
            sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
            sa.Column('expires_at', sa.DateTime(), nullable=False))
        op.create_index('ix_auth_sessions_user_id', 'auth_sessions', ['user_id'])
        op.create_index('ix_auth_sessions_expires_at', 'auth_sessions', ['expires_at'])


def downgrade():
    raise RuntimeError('Restore a database backup to downgrade authentication safely.')
