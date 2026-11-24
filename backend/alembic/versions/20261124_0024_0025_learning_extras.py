"""Reading question-type drills, skimming rounds, Reading challenges and word-game runs.

Revision ID: 0025
Revises: 0024
"""
from alembic import op
import sqlalchemy as sa

revision = "0025"
down_revision = "0024"
branch_labels = None
depends_on = None


def _user_id() -> sa.Column:
    return sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)


def _created_at(name: str = "created_at") -> sa.Column:
    return sa.Column(name, sa.DateTime(), server_default=sa.func.now(), nullable=False)


def upgrade() -> None:
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    if "reading_drill_attempts" not in tables:
        op.create_table(
            "reading_drill_attempts",
            sa.Column("id", sa.Integer(), primary_key=True),
            _user_id(),
            sa.Column("session", sa.String(64), nullable=False),
            sa.Column("drill_id", sa.String(64), nullable=False),
            sa.Column("kind", sa.String(24), nullable=False),
            sa.Column("answers", sa.JSON(), nullable=False),
            sa.Column("correct", sa.Integer(), nullable=False),
            sa.Column("total", sa.Integer(), nullable=False),
            sa.Column("duration_seconds", sa.Integer(), nullable=False),
            _created_at(),
            sa.UniqueConstraint("user_id", "session", name="uq_reading_drill_session"),
        )
        op.create_index("ix_reading_drill_attempts_user_kind", "reading_drill_attempts", ["user_id", "kind"])
    if "reading_skim_sets" not in tables:
        op.create_table(
            "reading_skim_sets",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("test_id", sa.String(48), nullable=False),
            sa.Column("part", sa.Integer(), nullable=False),
            sa.Column("version", sa.Integer(), nullable=False),
            sa.Column("questions", sa.JSON(), nullable=False),
            _created_at(),
            sa.UniqueConstraint("test_id", "part", "version", name="uq_reading_skim_set"),
        )
    if "reading_skim_attempts" not in tables:
        op.create_table(
            "reading_skim_attempts",
            sa.Column("id", sa.Integer(), primary_key=True),
            _user_id(),
            sa.Column("session", sa.String(64), nullable=False),
            sa.Column("test_id", sa.String(48), nullable=False),
            sa.Column("part", sa.Integer(), nullable=False),
            sa.Column("read_seconds", sa.Integer(), nullable=False),
            sa.Column("questions", sa.JSON(), nullable=False),
            sa.Column("picks", sa.JSON(), nullable=True),
            sa.Column("correct", sa.Integer(), nullable=True),
            sa.Column("xp_awarded", sa.Integer(), nullable=False),
            _created_at(),
            sa.Column("submitted_at", sa.DateTime(), nullable=True),
            sa.UniqueConstraint("user_id", "session", name="uq_reading_skim_session"),
        )
        op.create_index("ix_reading_skim_attempts_user_test", "reading_skim_attempts", ["user_id", "test_id"])
    if "reading_challenges" not in tables:
        op.create_table(
            "reading_challenges",
            sa.Column("id", sa.String(24), primary_key=True),
            sa.Column("test_id", sa.String(48), nullable=False),
            sa.Column("creator_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("attempt_id", sa.Integer(), sa.ForeignKey("reading_bank_attempts.id", ondelete="CASCADE"),
                      nullable=False),
            _created_at(),
            sa.UniqueConstraint("attempt_id", name="uq_reading_challenge_attempt"),
        )
        op.create_index("ix_reading_challenges_creator_id", "reading_challenges", ["creator_id"])
    if "reading_challenge_entries" not in tables:
        op.create_table(
            "reading_challenge_entries",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("challenge_id", sa.String(24), sa.ForeignKey("reading_challenges.id", ondelete="CASCADE"),
                      nullable=False),
            _user_id(),
            sa.Column("attempt_id", sa.Integer(), sa.ForeignKey("reading_bank_attempts.id", ondelete="SET NULL"),
                      nullable=True),
            _created_at("joined_at"),
            sa.UniqueConstraint("challenge_id", "user_id", name="uq_reading_challenge_entry"),
        )
        op.create_index("ix_reading_challenge_entries_user_id", "reading_challenge_entries", ["user_id"])
    if "word_game_runs" not in tables:
        op.create_table(
            "word_game_runs",
            sa.Column("id", sa.Integer(), primary_key=True),
            _user_id(),
            sa.Column("session", sa.String(64), nullable=False),
            sa.Column("game", sa.String(20), nullable=False),
            sa.Column("items", sa.JSON(), nullable=False),
            sa.Column("result", sa.JSON(), nullable=True),
            _created_at("started_at"),
            sa.UniqueConstraint("user_id", "session", name="uq_word_game_session"),
        )


def downgrade() -> None:
    op.drop_table("word_game_runs")
    op.drop_index("ix_reading_challenge_entries_user_id", table_name="reading_challenge_entries")
    op.drop_table("reading_challenge_entries")
    op.drop_index("ix_reading_challenges_creator_id", table_name="reading_challenges")
    op.drop_table("reading_challenges")
    op.drop_index("ix_reading_skim_attempts_user_test", table_name="reading_skim_attempts")
    op.drop_table("reading_skim_attempts")
    op.drop_table("reading_skim_sets")
    op.drop_index("ix_reading_drill_attempts_user_kind", table_name="reading_drill_attempts")
    op.drop_table("reading_drill_attempts")
