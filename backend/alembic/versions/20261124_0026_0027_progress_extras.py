"""Progress and motivation: weekly goal and its wins, the daily study-plan tasks and offline replay keys.

Revision ID: 0027
Revises: 0026
"""
from alembic import op
import sqlalchemy as sa

revision = "0027"
down_revision = "0026"
branch_labels = None
depends_on = None


def _user_id(primary_key: bool = False) -> sa.Column:
    return sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"),
                     primary_key=primary_key, nullable=False)


def _created_at() -> sa.Column:
    return sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False)


def upgrade() -> None:
    existing = set(sa.inspect(op.get_bind()).get_table_names())
    if "learner_goals" not in existing:
        op.create_table(
            "learner_goals",
            _user_id(primary_key=True),
            sa.Column("days_per_week", sa.Integer(), nullable=False),
            sa.Column("xp_per_week", sa.Integer(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        )
    if "weekly_goal_wins" not in existing:
        op.create_table(
            "weekly_goal_wins",
            sa.Column("id", sa.Integer(), primary_key=True),
            _user_id(),
            sa.Column("week_start", sa.Date(), nullable=False),
            sa.Column("days_goal", sa.Integer(), nullable=False),
            sa.Column("xp_goal", sa.Integer(), nullable=False),
            _created_at(),
            sa.UniqueConstraint("user_id", "week_start", name="uq_weekly_goal_win"),
        )
    if "daily_task_plans" not in existing:
        op.create_table(
            "daily_task_plans",
            sa.Column("id", sa.Integer(), primary_key=True),
            _user_id(),
            sa.Column("day", sa.Date(), nullable=False),
            sa.Column("tasks", sa.JSON(), nullable=False),
            _created_at(),
            sa.UniqueConstraint("user_id", "day", name="uq_daily_task_plan_day"),
        )
    if "offline_replays" not in existing:
        op.create_table(
            "offline_replays",
            sa.Column("id", sa.Integer(), primary_key=True),
            _user_id(),
            sa.Column("key", sa.String(80), nullable=False),
            _created_at(),
            sa.UniqueConstraint("user_id", "key", name="uq_offline_replay_key"),
        )


def downgrade() -> None:
    for table in ("offline_replays", "daily_task_plans", "weekly_goal_wins", "learner_goals"):
        op.drop_table(table)
