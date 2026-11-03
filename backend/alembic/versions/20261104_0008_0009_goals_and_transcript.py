"""Maqsad muddati, kunlik vazifalar va transcript vaqt belgilari."""
from alembic import op
import sqlalchemy as sa
revision = '0009'
down_revision = '0008'
branch_labels = None
depends_on = None


def upgrade():
    additions = {
        'users': [sa.Column('goal_type', sa.String(12), nullable=False, server_default='ielts'),
                  sa.Column('goal_days', sa.Integer(), nullable=False, server_default='0'),
                  sa.Column('target_level', sa.String(4), nullable=False, server_default='B2')],
        'study_plan': [sa.Column('tasks', sa.JSON(), nullable=False, server_default='{}')],
        'listening_tests': [sa.Column('transcript_segments', sa.JSON(), nullable=False, server_default='[]')],
    }
    for table, columns in additions.items():
        existing = {column['name'] for column in sa.inspect(op.get_bind()).get_columns(table)}
        with op.batch_alter_table(table) as batch:
            for column in columns:
                if column.name not in existing:
                    batch.add_column(column)


def downgrade():
    with op.batch_alter_table('listening_tests') as batch:
        batch.drop_column('transcript_segments')
    with op.batch_alter_table('study_plan') as batch:
        batch.drop_column('tasks')
    with op.batch_alter_table('users') as batch:
        batch.drop_column('target_level'); batch.drop_column('goal_days'); batch.drop_column('goal_type')
