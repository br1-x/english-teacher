"""initial schema

Revision ID: 0001
Revises:
Create Date: 2026-09-27

Boshlang'ich sxema — `models.py` dagi 8 ta jadval.

MUHIM: bu fayl qo'lda yozilgan, `--autogenerate` bilan emas. Sabab: bazada
jadvallar allaqachon `create_all` orqali mavjud, shuning uchun avtogenerate
"farq yo'q" deb bo'sh migratsiya berardi. Qo'lda yozilgani to'g'riligini
quyidagicha tekshiring (SKRATCH bazada, tirik bazada emas):

    DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic upgrade head
    DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic check

`alembic check` "No new upgrade operations detected" desa — bu fayl
modellarga AYNAN mos. Aks holda chiqqan farqni shu faylga qo'shing.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # ---------------------------------------------------------------- users
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=64), nullable=False),
        sa.Column("level", sa.String(length=4), nullable=False),
        sa.Column("target_band", sa.Float(), nullable=False),
        sa.Column("estimated_band", sa.Float(), nullable=False),
        sa.Column("weak_areas", sa.JSON(), nullable=False),
        sa.Column("plan_started_at", sa.Date(), nullable=True),
        sa.Column("plan_day", sa.Integer(), nullable=False),
        sa.Column("streak_days", sa.Integer(), nullable=False),
        sa.Column("last_active_at", sa.DateTime(), nullable=True),
        sa.Column("total_study_minutes", sa.Integer(), nullable=False),
        sa.Column("native_language", sa.String(length=8), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_users_name", "users", ["name"], unique=True)

    # -------------------------------------------------------- conversations
    op.create_table(
        "conversations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("mode", sa.String(length=20), nullable=False),
        sa.Column("passage_title", sa.String(length=300), nullable=True),
        sa.Column("passage_text", sa.Text(), nullable=True),
        sa.Column("audio_path", sa.String(length=500), nullable=True),
        sa.Column("message_count", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column(
            "started_at", sa.DateTime(), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "last_active_at",
            sa.DateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_conversations_user_id", "conversations", ["user_id"], unique=False)
    op.create_index(
        "ix_conversations_user_active", "conversations", ["user_id", "last_active_at"], unique=False
    )

    # ------------------------------------------------------------- messages
    op.create_table(
        "messages",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("conversation_id", sa.Integer(), nullable=False),
        sa.Column("role", sa.String(length=16), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("has_test", sa.Boolean(), nullable=False),
        sa.Column("test_payload", sa.JSON(), nullable=True),
        sa.Column("is_voice", sa.Boolean(), nullable=False),
        sa.Column("audio_path", sa.String(length=500), nullable=True),
        sa.Column("transcript_confidence", sa.Float(), nullable=True),
        sa.Column("detected_language", sa.String(length=8), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.ForeignKeyConstraint(["conversation_id"], ["conversations.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_messages_conversation_id", "messages", ["conversation_id"], unique=False)
    op.create_index(
        "ix_messages_conversation_id_desc", "messages", ["conversation_id", "id"], unique=False
    )

    # --------------------------------------------------------- test_results
    op.create_table(
        "test_results",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("conversation_id", sa.Integer(), nullable=True),
        sa.Column("title", sa.String(length=300), nullable=False),
        sa.Column("skill", sa.String(length=20), nullable=False),
        sa.Column("difficulty", sa.String(length=4), nullable=False),
        sa.Column("total_questions", sa.Integer(), nullable=False),
        sa.Column("correct_count", sa.Integer(), nullable=False),
        sa.Column("score_percent", sa.Float(), nullable=False),
        sa.Column("band_estimate", sa.Float(), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=True),
        sa.Column("is_completed", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.ForeignKeyConstraint(["conversation_id"], ["conversations.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_test_results_user_id", "test_results", ["user_id"], unique=False)
    op.create_index("ix_test_results_skill", "test_results", ["skill"], unique=False)
    op.create_index("ix_test_results_created_at", "test_results", ["created_at"], unique=False)

    # --------------------------------------------------------- test_answers
    op.create_table(
        "test_answers",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("test_result_id", sa.Integer(), nullable=False),
        sa.Column("question_id", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("user_answer", sa.JSON(), nullable=True),
        sa.Column("correct_answer", sa.JSON(), nullable=False),
        sa.Column("is_correct", sa.Boolean(), nullable=False),
        sa.Column("explanation_uz", sa.Text(), nullable=True),
        sa.Column("error_category", sa.String(length=30), nullable=True),
        sa.Column("time_spent_seconds", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["test_result_id"], ["test_results.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_test_answers_test_result_id", "test_answers", ["test_result_id"], unique=False)
    op.create_index("ix_test_answers_is_correct", "test_answers", ["is_correct"], unique=False)
    op.create_index("ix_test_answers_error_category", "test_answers", ["error_category"], unique=False)

    # ----------------------------------------------------------- vocabulary
    op.create_table(
        "vocabulary",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("word", sa.String(length=120), nullable=False),
        sa.Column("definition_en", sa.Text(), nullable=True),
        sa.Column("translation_uz", sa.Text(), nullable=True),
        sa.Column("example_en", sa.Text(), nullable=True),
        sa.Column("phonetic", sa.String(length=120), nullable=True),
        sa.Column("part_of_speech", sa.String(length=30), nullable=True),
        sa.Column("topic", sa.String(length=60), nullable=True),
        sa.Column("source", sa.String(length=20), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("ease", sa.Float(), nullable=False),
        sa.Column("interval_days", sa.Integer(), nullable=False),
        sa.Column("repetitions", sa.Integer(), nullable=False),
        sa.Column("due_at", sa.Date(), nullable=False),
        sa.Column("times_seen", sa.Integer(), nullable=False),
        sa.Column("times_correct", sa.Integer(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "word", name="uq_vocabulary_user_word"),
    )
    op.create_index("ix_vocabulary_user_id", "vocabulary", ["user_id"], unique=False)
    op.create_index("ix_vocabulary_word", "vocabulary", ["word"], unique=False)
    op.create_index("ix_vocabulary_topic", "vocabulary", ["topic"], unique=False)
    op.create_index("ix_vocabulary_status", "vocabulary", ["status"], unique=False)
    op.create_index("ix_vocabulary_due_at", "vocabulary", ["due_at"], unique=False)
    op.create_index("ix_vocabulary_user_due", "vocabulary", ["user_id", "due_at"], unique=False)

    # ---------------------------------------------------------- skill_stats
    op.create_table(
        "skill_stats",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("skill", sa.String(length=30), nullable=False),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("correct", sa.Integer(), nullable=False),
        sa.Column("accuracy", sa.Float(), nullable=False),
        sa.Column("current_difficulty", sa.String(length=4), nullable=False),
        sa.Column("streak", sa.Integer(), nullable=False),
        sa.Column("last_practiced_at", sa.DateTime(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "skill", name="uq_skill_stats_user_skill"),
    )
    op.create_index("ix_skill_stats_user_id", "skill_stats", ["user_id"], unique=False)
    op.create_index("ix_skill_stats_skill", "skill_stats", ["skill"], unique=False)

    # ----------------------------------------------------------- study_plan
    op.create_table(
        "study_plan",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("day_number", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("focus_skills", sa.JSON(), nullable=False),
        sa.Column("objectives", sa.JSON(), nullable=False),
        sa.Column("ai_note", sa.Text(), nullable=True),
        sa.Column("is_completed", sa.Boolean(), nullable=False),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "day_number", name="uq_study_plan_user_day"),
    )
    op.create_index("ix_study_plan_user_id", "study_plan", ["user_id"], unique=False)


def downgrade() -> None:
    # Teskari tartibda — tashqi kalitlar buzilmasligi uchun.
    op.drop_table("study_plan")
    op.drop_table("skill_stats")
    op.drop_table("vocabulary")
    op.drop_table("test_answers")
    op.drop_table("test_results")
    op.drop_table("messages")
    op.drop_table("conversations")
    op.drop_table("users")
