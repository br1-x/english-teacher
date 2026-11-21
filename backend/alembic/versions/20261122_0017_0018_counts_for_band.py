"""Only IELTS-format results move the overall band; recompute existing learners.

Revision ID: 0018
Revises: 0017
"""
import json

from alembic import op
import sqlalchemy as sa

revision = '0018'
down_revision = '0017'
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    # Databases first created with create_all already have the column.
    if 'counts_for_band' not in {c['name'] for c in sa.inspect(bind).get_columns('test_results')}:
        with op.batch_alter_table('test_results') as batch:
            batch.add_column(sa.Column('counts_for_band', sa.Boolean(), nullable=False, server_default='0'))
    bind.execute(sa.text("UPDATE test_results SET counts_for_band = 1 WHERE title LIKE 'Mock test — %' "
                         "OR (title LIKE 'Cambridge % — Listening Test %' AND total_questions >= 30)"))

    # Grammar lessons and short quizzes inflated estimated_band; rebuild it from IELTS-format
    # results, otherwise from the learner's latest calibrated placement result.
    for (user_id,) in bind.execute(sa.text('SELECT id FROM users')).fetchall():
        bands = [row[0] for row in bind.execute(sa.text(
            'SELECT band_estimate FROM test_results WHERE user_id = :u AND counts_for_band = 1 '
            'AND band_estimate IS NOT NULL ORDER BY id DESC LIMIT 10'), {'u': user_id}).fetchall()]
        band = round(sum(bands) / len(bands), 1) if bands else None
        if band is None:
            for (result,) in bind.execute(sa.text(
                    "SELECT result FROM learning_attempts WHERE user_id = :u AND kind = 'placement' "
                    'AND result IS NOT NULL ORDER BY created_at DESC'), {'u': user_id}).fetchall():
                data = json.loads(result) if isinstance(result, str) else result
                # The stored onboarding response names it estimated_band; grade() calls it overall_band.
                value = data.get('estimated_band', data.get('overall_band')) if isinstance(data, dict) else None
                if isinstance(value, (int, float)) and value > 0:
                    band = float(value)
                    break
        if band is not None:
            bind.execute(sa.text('UPDATE users SET estimated_band = :b WHERE id = :u'), {'b': band, 'u': user_id})


def downgrade() -> None:
    with op.batch_alter_table('test_results') as batch:
        batch.drop_column('counts_for_band')
