"""
Ma'lumotlar bazasi sxemasi (SQLAlchemy 2.0).

Jadvallar xaritasi:

    users ─────┬──► conversations ──► messages
               │
               ├──► test_results ──► test_answers
               │
               ├──► vocabulary          (SRS bilan takrorlash)
               ├──► skill_stats         (zaif tomonlarni kuzatish)
               ├──► study_plan          (10 kunlik intensiv reja)
               └──► writing_submissions (yozma ishlar)

    articles   (mustaqil — scraper yuklagan o'quv matnlari, Phase 2)
    listening_tests (mustaqil — Cambridge listening testlari, Phase 4)

Dizayn tamoyillari:
  - Har bir jadval bitta savolga javob beradi.
  - "Zaif tomonlar" alohida jadval emas — `skill_stats` dan hisoblanadi
    (ma'lumot ikki joyda saqlanmasin, aks holda ular ajralib ketadi).
  - Xatolar jurnali ham alohida jadval emas — `test_answers.is_correct=0`
    dan olinadi.
"""

from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base

# =============================================================================
#  1) USERS — o'quvchi profili
# =============================================================================


class User(Base):
    """
    O‘quvchi profili va login ma’lumotlari. Eski profillarda login hali yo‘q.
    """

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(64), index=True)
    username: Mapped[str | None] = mapped_column(String(32), unique=True, index=True, nullable=True)
    password_hash: Mapped[str | None] = mapped_column(String(256), nullable=True)

    # --- Daraja ---
    # B1: Doniyor grammatikani o'rgangan, lekin Band 7+ murakkab
    # topshiriqlaridan oldin poydevorni mustahkamlashi kerak.
    level: Mapped[str] = mapped_column(String(4), default="B1")
    target_band: Mapped[float] = mapped_column(Float, default=7.0)
    # AI to'plagan statistikaga qarab hisoblanadi (taxminiy).
    estimated_band: Mapped[float] = mapped_column(Float, default=5.5)

    # --- Zaif tomonlar ---
    # Doniyor uchun: speaking fluency, complex sentences, advanced vocab.
    # AI shu ro'yxatga qarab mashqlarni moslashtiradi.
    weak_areas: Mapped[list[str]] = mapped_column(JSON, default=list)

    # --- 10 kunlik intensiv reja ---
    plan_started_at: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    plan_day: Mapped[int] = mapped_column(Integer, default=1)

    # --- Imtihon sanasi (Phase 4, migratsiya 0005) ---
    # NULLABLE va shunday qolishi kerak: eski o'quvchilarda bu ustun
    # yo'q edi va sanani o'ylab topib bo'lmaydi. `None` bo'lsa reja eski
    # 10 kunlik shaklda quriladi (`crud.resolve_horizon`).
    #
    # Bu ustun `models.py` da uzoq vaqt YO'Q edi — migratsiya uni bazaga
    # qo'shgan, ORM esa bilmasdi, natijada `user.exam_date` har qanday
    # o'qishda `AttributeError` berardi. Migratsiya va model bir xil
    # bo'lishi shart.
    exam_date: Mapped[dt.date | None] = mapped_column(Date, nullable=True)

    # --- Faollik ---
    streak_days: Mapped[int] = mapped_column(Integer, default=0)
    last_active_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    total_study_minutes: Mapped[int] = mapped_column(Integer, default=0)

    native_language: Mapped[str] = mapped_column(String(8), default="uz")

    # --- Onboarding (Phase 3.3) ---
    # Birinchi ishga tushirishda to'ldiriladi: ism, maqsad band, kunlik
    # vaqt va diagnostik test natijasi.
    #
    # `onboarding_completed_at = None` — o'quvchi hali onboardingdan
    # o'tmagan, ya'ni React qobig'i diagnostika ekranini ko'rsatishi kerak
    # (`GET /api/onboarding/status`). Bu BELGI bazada turadi, brauzer
    # xotirasida emas: kesh tozalansa ham holat yo'qolmaydi, va AI
    # prompt qatlami ham buni ko'radi.
    onboarding_completed_at: Mapped[dt.datetime | None] = mapped_column(
        DateTime, nullable=True
    )
    # Kuniga o'qishga ajratiladigan vaqt (daqiqa). Reja va AI izohlarida
    # ishlatiladi — 30 daqiqalik reja bilan 3 soatlik reja bir xil emas.
    daily_study_minutes: Mapped[int] = mapped_column(Integer, default=60)
    goal_type: Mapped[str] = mapped_column(String(12), default='ielts', server_default='ielts')
    goal_days: Mapped[int] = mapped_column(Integer, default=0, server_default='0')
    target_level: Mapped[str] = mapped_column(String(4), default='B2', server_default='B2')

    # --- Admin belgisi ---
    is_admin: Mapped[bool] = mapped_column(Boolean, server_default="0", nullable=False)
    # Telegram sign-up (@selfengapp, migration 0020): the linked Telegram user and the confirmed Uzbek phone.
    telegram_id: Mapped[int | None] = mapped_column(BigInteger, unique=True, index=True, nullable=True)
    phone: Mapped[str | None] = mapped_column(String(16), unique=True, index=True, nullable=True)
    # Ro'yxatdan o'tish ma'lumoti (admin xabari uchun): IP manzil va kanal (web | telegram).
    registration_ip: Mapped[str | None] = mapped_column(String(45), nullable=True)
    registration_channel: Mapped[str | None] = mapped_column(String(16), nullable=True)

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )
    updated_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )

    # --- Bog'lanishlar ---
    conversations: Mapped[list["Conversation"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", lazy="selectin"
    )
    test_results: Mapped[list["TestResult"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    vocabulary: Mapped[list["Vocabulary"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    skill_stats: Mapped[list["SkillStat"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", lazy="selectin"
    )
    plan_days: Mapped[list["StudyPlanDay"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    writing_submissions: Mapped[list["WritingSubmission"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<User {self.name} level={self.level} band={self.estimated_band}>"


# =============================================================================
#  2) CONVERSATIONS — suhbat sessiyalari
# =============================================================================


class Conversation(Base):
    """
    Bitta dars sessiyasi.

    `mode` maydoni Reading/Listening co-pilot uchun muhim: bir xil suhbat
    ichida chap tomonda matn, o'ng tomonda chat bo'ladi.
    """

    __tablename__ = "conversations"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )

    title: Mapped[str] = mapped_column(String(200), default="Yangi dars")
    # chat | reading | listening | speaking | vocabulary | test
    mode: Mapped[str] = mapped_column(String(20), default="chat")

    # --- Co-pilot rejimi uchun (Step 5 split-screen UI) ---
    passage_title: Mapped[str | None] = mapped_column(String(300), nullable=True)
    passage_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    audio_path: Mapped[str | None] = mapped_column(String(500), nullable=True)

    message_count: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    started_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )
    last_active_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )

    # --- Bog'lanishlar ---
    user: Mapped["User"] = relationship(back_populates="conversations")
    messages: Mapped[list["Message"]] = relationship(
        back_populates="conversation",
        cascade="all, delete-orphan",
        order_by="Message.id",
    )

    __table_args__ = (
        # Eng ko'p ishlatiladigan so'rov: "shu foydalanuvchining oxirgi suhbati"
        Index("ix_conversations_user_active", "user_id", "last_active_at"),
    )

    def __repr__(self) -> str:
        return f"<Conversation #{self.id} mode={self.mode} msgs={self.message_count}>"


# =============================================================================
#  3) MESSAGES — suhbat tarixi
# =============================================================================


class Message(Base):
    """
    Bitta xabar (user / assistant / system).

    Assistant xabarida test bo'lsa — `test_payload` da JSON saqlanadi.
    Bu muhim: sahifa yangilanganda testni qayta chizish va keyin
    javoblarni tekshirish uchun kerak.
    """

    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[int] = mapped_column(
        ForeignKey("conversations.id", ondelete="CASCADE"), index=True
    )

    role: Mapped[str] = mapped_column(String(16))  # user | assistant | system
    content: Mapped[str] = mapped_column(Text)

    # --- Test ---
    has_test: Mapped[bool] = mapped_column(Boolean, default=False)
    test_payload: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)

    # --- Ovoz (STT) ---
    # Whisper natijasi. `transcript_confidence` past bo'lsa — AI buni
    # hisobga olishi kerak (talaffuz noaniq bo'lgan bo'lishi mumkin).
    is_voice: Mapped[bool] = mapped_column(Boolean, default=False)
    audio_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    transcript_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    detected_language: Mapped[str | None] = mapped_column(String(8), nullable=True)

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )

    conversation: Mapped["Conversation"] = relationship(back_populates="messages")

    __table_args__ = (
        # Tarixni oxiridan o'qish uchun (ORDER BY id DESC LIMIT n).
        Index("ix_messages_conversation_id_desc", "conversation_id", "id"),
    )

    def __repr__(self) -> str:
        preview = self.content[:40].replace("\n", " ")
        return f"<Message {self.role}: {preview!r}>"


# =============================================================================
#  4) TEST_RESULTS — test urinishlari
# =============================================================================


class TestResult(Base):
    """Bitta test topshirish natijasi (umumiy ball)."""

    __tablename__ = "test_results"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    conversation_id: Mapped[int | None] = mapped_column(
        ForeignKey("conversations.id", ondelete="SET NULL"), nullable=True
    )

    title: Mapped[str] = mapped_column(String(300), default="Test")
    # vocabulary | grammar | reading | listening | writing | speaking
    skill: Mapped[str] = mapped_column(String(20), index=True)
    difficulty: Mapped[str] = mapped_column(String(4), default="B1")

    total_questions: Mapped[int] = mapped_column(Integer, default=0)
    correct_count: Mapped[int] = mapped_column(Integer, default=0)
    score_percent: Mapped[float] = mapped_column(Float, default=0.0)
    # Shu natijadan chiqarilgan IELTS band taxmini.
    band_estimate: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Only IELTS-format evidence (mock exams, Cambridge tests) moves the learner's overall band.
    counts_for_band: Mapped[bool] = mapped_column(Boolean, default=False, server_default='0')

    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_completed: Mapped[bool] = mapped_column(Boolean, default=True)

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False, index=True
    )

    user: Mapped["User"] = relationship(back_populates="test_results")
    answers: Mapped[list["TestAnswer"]] = relationship(
        back_populates="test_result", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<TestResult {self.skill}/{self.difficulty} {self.correct_count}/{self.total_questions}>"


# =============================================================================
#  5) TEST_ANSWERS — har bir savolga javob (xato tahlili uchun)
# =============================================================================


class TestAnswer(Base):
    """
    Bitta savolga berilgan javob.

    Bu jadval — "xatolarni tahlil qilish" xususiyatining yuragi.
    `is_correct=0` bo'lgan yozuvlar avtomatik xatolar jurnalini tashkil qiladi.
    """

    __tablename__ = "test_answers"

    id: Mapped[int] = mapped_column(primary_key=True)
    test_result_id: Mapped[int] = mapped_column(
        ForeignKey("test_results.id", ondelete="CASCADE"), index=True
    )

    # Model bergan savol ID'si (JSON ichidagi "id").
    question_id: Mapped[int] = mapped_column(Integer)
    # multiple_choice | fill_blank | drag_drop | true_false | short_answer
    kind: Mapped[str] = mapped_column(String(20))
    prompt: Mapped[str] = mapped_column(Text)

    # Javoblar JSON'da saqlanadi: matn ham, {"i1":"t2"} ham, ro'yxat ham
    # bo'lishi mumkin — shuning uchun universal format.
    user_answer: Mapped[Any | None] = mapped_column(JSON, nullable=True)
    correct_answer: Mapped[Any] = mapped_column(JSON)

    is_correct: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    explanation_uz: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Qaysi xato toifasi: grammar | vocabulary | spelling | comprehension |
    # word_order | article | preposition | tense
    error_category: Mapped[str | None] = mapped_column(String(30), nullable=True, index=True)
    time_spent_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)

    test_result: Mapped["TestResult"] = relationship(back_populates="answers")

    def __repr__(self) -> str:
        mark = "✓" if self.is_correct else "✗"
        return f"<TestAnswer {mark} q{self.question_id} {self.kind}>"


# =============================================================================
#  6) VOCABULARY — lug'at banki (SRS bilan)
# =============================================================================


class LearningAttempt(Base):
    """Serverda saqlanadigan diagnostika yoki grammatika sinovi va kaliti."""
    __tablename__ = "learning_attempts"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(20))
    topic_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    level: Mapped[str] = mapped_column(String(4))
    payload: Mapped[dict] = mapped_column(JSON)
    result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now())


class GrammarProgress(Base):
    """Har bir o‘quvchi uchun mavzuning eng yaxshi natijasi."""
    __tablename__ = "grammar_progress"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    topic_id: Mapped[str] = mapped_column(String(100))
    best_score: Mapped[float] = mapped_column(Float, default=0)
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    __table_args__ = (UniqueConstraint("user_id", "topic_id", name="uq_grammar_user_topic"),)


class GrammarLevelPass(Base):
    """A grammar path level the learner proved with a level test (checkpoint or jump)."""
    __tablename__ = "grammar_level_passes"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    level: Mapped[str] = mapped_column(String(4))
    score: Mapped[float] = mapped_column(Float, default=0)
    mode: Mapped[str] = mapped_column(String(16))
    passed_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now())
    __table_args__ = (UniqueConstraint("user_id", "level", name="uq_grammar_level_pass"),)


class DailyVocabulary(Base):
    """Server-side daily assignments; a word counts once after all exercises."""

    __tablename__ = "daily_vocabulary"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    day: Mapped[dt.date] = mapped_column(Date)
    card_id: Mapped[int] = mapped_column(ForeignKey("vocabulary.id", ondelete="CASCADE"))
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    sentence: Mapped[str | None] = mapped_column(Text, nullable=True)
    replaced_card_ids: Mapped[list[int]] = mapped_column(JSON, default=list, server_default='[]')
    __table_args__ = (UniqueConstraint("user_id", "day", "card_id", name="uq_daily_vocabulary"),)


class Vocabulary(Base):
    """
    O'rganilayotgan so'z.

    Doniyorning zaif tomonlaridan biri — "advanced vocabulary retention".
    Shuning uchun bu yerda oddiy ro'yxat emas, **SM-2 ga asoslangan
    takrorlash tizimi** (spaced repetition) bor: har so'zning `due_at`
    sanasi bor va u faqat kerak paytda ko'rsatiladi.
    """

    __tablename__ = "vocabulary"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )

    word: Mapped[str] = mapped_column(String(120), index=True)
    definition_en: Mapped[str | None] = mapped_column(Text, nullable=True)
    translation_uz: Mapped[str | None] = mapped_column(Text, nullable=True)
    example_en: Mapped[str | None] = mapped_column(Text, nullable=True)
    phonetic: Mapped[str | None] = mapped_column(String(120), nullable=True)
    part_of_speech: Mapped[str | None] = mapped_column(String(30), nullable=True)
    topic: Mapped[str | None] = mapped_column(String(60), nullable=True, index=True)
    # Qayerdan olingan: chat | reading | test | manual
    source: Mapped[str] = mapped_column(String(20), default="chat")
    # Intended exercise level; NULL means a legacy/manual word was not classified.
    level: Mapped[str | None] = mapped_column(String(4), nullable=True)

    # --- Oraliq takrorlash (SRS / SM-2 yengillashtirilgan) ---
    # new -> learning -> reviewing -> mastered
    status: Mapped[str] = mapped_column(String(16), default="new", index=True)
    ease: Mapped[float] = mapped_column(Float, default=2.5)      # qiyinlik koeffitsienti
    interval_days: Mapped[int] = mapped_column(Integer, default=0)
    repetitions: Mapped[int] = mapped_column(Integer, default=0)
    due_at: Mapped[dt.date] = mapped_column(Date, index=True)

    times_seen: Mapped[int] = mapped_column(Integer, default=0)
    times_correct: Mapped[int] = mapped_column(Integer, default=0)

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )
    updated_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )

    user: Mapped["User"] = relationship(back_populates="vocabulary")

    __table_args__ = (
        # Bir so'z ikki marta qo'shilmasin.
        UniqueConstraint("user_id", "word", name="uq_vocabulary_user_word"),
        # Eng ko'p ishlatiladigan so'rov: "bugun takrorlash kerak bo'lganlar".
        Index("ix_vocabulary_user_due", "user_id", "due_at"),
    )

    @property
    def accuracy(self) -> float:
        """To'g'ri javob berish foizi."""
        if self.times_seen == 0:
            return 0.0
        return round(self.times_correct / self.times_seen * 100, 1)

    def __repr__(self) -> str:
        return f"<Vocabulary {self.word!r} status={self.status} due={self.due_at}>"


# =============================================================================
#  7) SKILL_STATS — ko'nikma bo'yicha statistika (zaif tomonlar shu yerdan)
# =============================================================================


class SkillStat(Base):
    """
    Har bir ko'nikma bo'yicha yig'ma natija.

    "Zaif tomonlar" shu jadvaldan hisoblanadi: `accuracy` past bo'lgan
    ko'nikmalar birinchi o'ringa chiqadi va AI mashqlarni shunga qaratadi.
    """

    __tablename__ = "skill_stats"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )

    # vocabulary | grammar | reading | listening | writing | speaking |
    # sentence_structure | fluency
    skill: Mapped[str] = mapped_column(String(30), index=True)

    attempts: Mapped[int] = mapped_column(Integer, default=0)
    correct: Mapped[int] = mapped_column(Integer, default=0)
    accuracy: Mapped[float] = mapped_column(Float, default=0.0)

    # Moslashuvchan qiyinlik: A2 -> B1 -> B2 -> C1.
    # Ketma-ket to'g'ri javoblardan keyin oshadi, xatolardan keyin tushadi.
    current_difficulty: Mapped[str] = mapped_column(String(4), default="B1")

    # Necha marta ketma-ket to'g'ri (qiyinlikni oshirish uchun).
    streak: Mapped[int] = mapped_column(Integer, default=0)

    last_practiced_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )
    updated_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )

    user: Mapped["User"] = relationship(back_populates="skill_stats")

    __table_args__ = (
        UniqueConstraint("user_id", "skill", name="uq_skill_stats_user_skill"),
    )

    def __repr__(self) -> str:
        return f"<SkillStat {self.skill} {self.accuracy}% @{self.current_difficulty}>"


# =============================================================================
#  8) STUDY_PLAN — 10 kunlik intensiv reja
# =============================================================================


class StudyPlanDay(Base):
    """
    Intensiv rejaning bir kuni.

    Doniyor B1 darajasida va Band 7+ dan oldin poydevorni mustahkamlashi
    kerak. Reja 3 bosqichga bo'lingan:
      1-3 kun  : poydevor (zamonlar, gap tuzilishi asoslari)
      4-6 kun  : murakkab tuzilmalar (conditionals, relative clauses, passive)
      7-8 kun  : ilg'or lug'at va collocations
      9-10 kun : integratsiya (to'liq IELTS topshiriqlari)
    """

    __tablename__ = "study_plan"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )

    day_number: Mapped[int] = mapped_column(Integer)  # 1..10
    title: Mapped[str] = mapped_column(String(200))
    focus_skills: Mapped[list[str]] = mapped_column(JSON, default=list)
    objectives: Mapped[list[str]] = mapped_column(JSON, default=list)
    # AI uchun maxsus ko'rsatma (masalan, "bugun faqat speaking").
    ai_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    # --- Bosqich va qamrov (Phase 4, migratsiya 0005) ---
    # `phase` — reja qaysi bosqichda: foundation | skills | mock | final
    # (`services.plan.PHASES`). `span_days` — qator nechta kunni
    # qamraydi: 1 = kunlik, 7 = haftalik nazorat nuqtasi.
    #
    # Nega `span_days` kerak? Imtihon 6 oydan keyin bo'lsa, har kunga
    # bitta qator yozish ~180 qator beradi va UI o'qib bo'lmas holga
    # keladi — uzoq qism haftalik bloklarga yig'iladi. "Bugungi kun"
    # mantiqi (`crud.get_current_plan_day`) QATORGA tayanadi, sanaga
    # emas, shuning uchun bu ustun hech narsani buzmaydi.
    #
    # Ikkalasi ham `server_default` bilan NOT NULL: migratsiyadan oldingi
    # 10 kunlik qatorlar mantiqan "foundation" va 1 kunlik.
    phase: Mapped[str] = mapped_column(
        String(16), nullable=False, default="foundation", server_default="foundation"
    )
    span_days: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default="1"
    )

    is_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    tasks: Mapped[dict] = mapped_column(JSON, default=dict, server_default='{}')

    user: Mapped["User"] = relationship(back_populates="plan_days")

    __table_args__ = (
        UniqueConstraint("user_id", "day_number", name="uq_study_plan_user_day"),
    )

    def __repr__(self) -> str:
        mark = "✓" if self.is_completed else "·"
        return f"<StudyPlanDay {mark} {self.day_number}. {self.title}>"


# =============================================================================
#  9) ARTICLES — scraper yuklagan o'quv matnlari (Phase 2)
# =============================================================================


class Article(Base):
    """
    Tashqi manbadan yuklangan o'quv matni.

    Nega alohida jadval, `conversations.passage_text` yetarli emasmi?
    U SUHBATGA bog'langan: har yangi suhbatda matn qaytadan yuklanardi.
    Bu jadval matnni bir marta saqlaydi va qayta ishlatadi — bu scraper
    odobi uchun ham muhim (2.3): saytga bir marta murojaat qilib, keyin
    o'sha nusxadan ko'p marta foydalanamiz.

    `url` — tabiiy kalit. Bir xil maqola ikki marta saqlanmaydi, va
    `INSERT ... ON CONFLICT` bilan "yukla yoki yangila" qilish mumkin.
    """

    __tablename__ = "articles"

    id: Mapped[int] = mapped_column(primary_key=True)

    url: Mapped[str] = mapped_column(String(600), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(300), default="")
    body: Mapped[str] = mapped_column(Text)

    # Qayerdan olingan: ieltsextremes | manual | ...
    source: Mapped[str] = mapped_column(String(40), default="manual", index=True)
    # Qaysi qatlam ajratgan: site | trafilatura | manual.
    # Bu maydon 2.2 dagi ikki qatlamli tizimni kuzatish uchun kerak:
    # agar ko'p yozuv "trafilatura" bo'lib qolsa — 1-qatlam selektorlari
    # eskirgan, tuzatish vaqti kelgan.
    extractor: Mapped[str] = mapped_column(String(20), default="manual")

    word_count: Mapped[int] = mapped_column(Integer, default=0)
    # A2 | B1 | B2 | C1 — matn uzunligi va so'z boyligidan hisoblangan taxmin.
    difficulty: Mapped[str] = mapped_column(String(4), default="B1", index=True)

    fetched_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False, index=True
    )
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )

    def __repr__(self) -> str:
        return f"<Article {self.source} {self.word_count}w {self.title[:40]!r}>"


# =============================================================================
#  11) LISTENING_TESTS — Cambridge listening testlari (Phase 4)
# =============================================================================


class ListeningTest(Base):
    """
    ieltsextremes.com dan olingan Cambridge listening testi.

    `Article` bilan bir xil mantiq (`url` — tabiiy kalit), lekin uchta
    jiddiy farqi bor:

    1. **Audio bizga ko'chiriladi.** Sayt MP3 ni o'z serverida saqlaydi
       va u o'zgarishi/o'chirilishi mumkin. `audio_path` — bizning
       nusxamiz (`data/media/listening/`), `audio_url` esa manba.
    2. **Transkript SAYTDA YO'Q.** Bu eng muhim nuqta: manba sahifada
       "transcript" so'zi umuman uchramaydi. Matn lokal Whisper orqali
       yaratiladi va shu ustunda saqlanadi — shuning uchun u QIMMAT va
       uni qayta hisoblamaslik kerak.
    3. **Savollar tayyor keladi** — model ularni yozmaydi, saytdan
       ajratib olinadi. `questions` va `parts` shu sababli JSON.

    `transcript_status` — keshning holati, muvaffaqiyati emas:
        none    — hali navbat yo'q (audio ham yuklanmagan bo'lishi mumkin)
        pending — Whisper ishlayapti (CPU'da 30-60 soniya)
        ready   — `transcript` to'liq
        failed  — urinish muvaffaqiyatsiz; qayta urinish mumkin

    `pending` ni alohida saqlashning sababi: Whisper jarayoni so'rovdan
    uzunroq davom etadi, va bir vaqtda ikkita so'rov kelsa ikkalasi ham
    og'ir ishni boshlab yuborardi.
    """

    __tablename__ = "listening_tests"

    id: Mapped[int] = mapped_column(primary_key=True)

    url: Mapped[str] = mapped_column(String(600), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(300), default="")

    # Cambridge kitobi va test raqami. Kitob 12 "test 5-8" deb
    # raqamlangan — bu yerda manbadagi raqam saqlanadi, 1-4 ga
    # o'girilmaydi (javob kaliti ham xuddi shunday raqamlangan).
    book: Mapped[int] = mapped_column(Integer, index=True)
    test: Mapped[int] = mapped_column(Integer, index=True)

    # Manbadagi MP3 va bizning lokal nusxamiz.
    audio_url: Mapped[str] = mapped_column(String(600), default="")
    audio_path: Mapped[str | None] = mapped_column(String(400), nullable=True)
    audio_bytes: Mapped[int] = mapped_column(Integer, default=0)

    transcript: Mapped[str | None] = mapped_column(Text, nullable=True)
    transcript_segments: Mapped[list] = mapped_column(JSON, default=list, server_default='[]')
    transcript_status: Mapped[str] = mapped_column(
        String(16), default="none", index=True
    )

    # Saytdan ajratib olingan savollar: tekis ro'yxat (`test_answers`
    # uchun) va bo'limlarga ajratilgani (UI uchun).
    questions: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    parts: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)

    answers_url: Mapped[str | None] = mapped_column(String(600), nullable=True)

    fetched_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False, index=True
    )
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )

    def __repr__(self) -> str:
        return (
            f"<ListeningTest {self.book}/{self.test} "
            f"{len(self.questions or [])}q {self.transcript_status}>"
        )


# =============================================================================
#  10) WRITING_SUBMISSIONS — yozma ishlar (Phase 2)
# =============================================================================


class WritingSubmission(Base):
    """
    Writing topshirig'i (Task 1 / Task 2) va uning tahlili.

    Ataylab YENGIL jadval: bu yerda faqat yozma ishning o'zi va AI
    izohi saqlanadi. "Zaif tomonlar" va xatolar jurnali bu yerdan
    hisoblanmaydi — ular `skill_stats` / `test_answers` dan olinadi
    (models.py boshidagi tamoyil: ma'lumot ikki joyda saqlanmasin).
    """

    __tablename__ = "writing_submissions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )

    # task1 | task2
    task_type: Mapped[str] = mapped_column(String(8), default="task2", index=True)
    prompt: Mapped[str] = mapped_column(Text, default="")
    body: Mapped[str] = mapped_column(Text)
    word_count: Mapped[int] = mapped_column(Integer, default=0)

    # IELTS band taxmini (4.0 - 9.0) va o'zbekcha izoh.
    band_estimate: Mapped[float | None] = mapped_column(Float, nullable=True)
    feedback_uz: Mapped[str | None] = mapped_column(Text, nullable=True)

    # --- To'rtta IELTS mezoni bo'yicha ALOHIDA bandlar (Phase 3.2) ---
    # Nega alohida ustunlar, nega `feedback_uz` ichida JSON emas? Tarix
    # ekranida mezonlar jadvalini qayta chizish va "vaqt o'tishi bilan
    # qaysi mezon o'sdi?" degan savolga SQL darajasida javob berish uchun
    # ular ustun bo'lishi kerak (models.py boshidagi tamoyil: hisoblanadigan
    # narsani saqlamaymiz, lekin BAHONI saqlaymiz — uni qaytarib bo'lmaydi).
    #
    # Qisqa nomlar — IELTS mezonlarining bosh harflari:
    #   tr  = Task Response (Task 2) / Task Achievement (Task 1)
    #   cc  = Coherence and Cohesion
    #   lr  = Lexical Resource
    #   gra = Grammatical Range and Accuracy
    # Kalit <-> ustun mosligi yagona manbada: `services/writing.py`
    # dagi `CRITERIA_COLUMNS`.
    #
    # Hammasi `nullable` — mezonlar ajratilmagan eski yozuvlar va model
    # tuzilishni buzgan holatlar uchun (routers/writing.py ga qarang).
    band_tr: Mapped[float | None] = mapped_column(Float, nullable=True)
    band_cc: Mapped[float | None] = mapped_column(Float, nullable=True)
    band_lr: Mapped[float | None] = mapped_column(Float, nullable=True)
    band_gra: Mapped[float | None] = mapped_column(Float, nullable=True)

    # AI-corrected version of this answer (migration 0023): kept so the history
    # timeline shows the before/after diff on every device without a new AI call.
    improved_body: Mapped[str | None] = mapped_column(Text, nullable=True)
    improved_changes: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON, nullable=True)

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False, index=True
    )

    user: Mapped["User"] = relationship(back_populates="writing_submissions")

    def __repr__(self) -> str:
        return f"<WritingSubmission {self.task_type} {self.word_count}w>"


class SpeakingAttempt(Base):
    """One recorded IELTS Speaking Part 1 answer, its transcript and the AI band estimate (migration 0023)."""

    __tablename__ = "speaking_attempts"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    # Client idempotency key: a retried upload returns the stored result instead of a second AI call.
    session: Mapped[str] = mapped_column(String(64))
    question_id: Mapped[str] = mapped_column(String(32))
    topic: Mapped[str] = mapped_column(String(64), default="")
    question: Mapped[str] = mapped_column(Text)
    transcript: Mapped[str] = mapped_column(Text, default="")
    duration_seconds: Mapped[float] = mapped_column(Float, default=0.0)
    band_fluency: Mapped[float | None] = mapped_column(Float, nullable=True)
    band_lexical: Mapped[float | None] = mapped_column(Float, nullable=True)
    band_grammar: Mapped[float | None] = mapped_column(Float, nullable=True)
    band_pronunciation: Mapped[float | None] = mapped_column(Float, nullable=True)
    overall_band: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Comments, corrections and the better sample answer (services/speaking.validate_feedback).
    feedback: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (
        UniqueConstraint("user_id", "session", name="uq_speaking_session"),
        Index("ix_speaking_attempts_user_created", "user_id", "created_at"),
    )


class ReadingBankAttempt(Base):
    """One graded attempt at an imported IELTS Reading practice test (data/reading/bank.json, migration 0024)."""

    __tablename__ = "reading_bank_attempts"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    # Client idempotency key: a retried submit returns the stored result.
    session: Mapped[str] = mapped_column(String(64))
    test_id: Mapped[str] = mapped_column(String(48))
    answers: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    correct: Mapped[int] = mapped_column(Integer, default=0)
    total: Mapped[int] = mapped_column(Integer, default=0)
    band: Mapped[float | None] = mapped_column(Float, nullable=True)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (
        UniqueConstraint("user_id", "session", name="uq_reading_bank_session"),
        Index("ix_reading_bank_attempts_user_test", "user_id", "test_id"),
    )


class AuthSession(Base):
    __tablename__ = "auth_sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime, index=True)


class GrammarSharedLesson(Base):
    """Barcha foydalanuvchilar uchun umumiy AI-generated dars (kesh)."""
    __tablename__ = "grammar_shared_lessons"

    topic_id: Mapped[str] = mapped_column(String(80), primary_key=True)
    payload: Mapped[dict] = mapped_column(JSON, nullable=False)
    generated_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


# =============================================================================
#  GAMIFICATION — XP, daily quests, mistake notebook, mini-game scores
# =============================================================================


class XpEvent(Base):
    """One XP award. (user, source, ref) is unique, so retries never double-award."""
    __tablename__ = "xp_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    source: Mapped[str] = mapped_column(String(20))
    ref: Mapped[str] = mapped_column(String(120))
    amount: Mapped[int] = mapped_column(Integer)
    # Tashkent study day the action happened on; drives the weekly league.
    day: Mapped[dt.date] = mapped_column(Date)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (
        UniqueConstraint("user_id", "source", "ref", name="uq_xp_event"),
        Index("ix_xp_events_day_user", "day", "user_id"),
    )


class DailyQuest(Base):
    """Three quests per learner per study day; progress is computed from real activity."""
    __tablename__ = "daily_quests"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    day: Mapped[dt.date] = mapped_column(Date)
    kind: Mapped[str] = mapped_column(String(20))
    target: Mapped[int] = mapped_column(Integer)
    reward_xp: Mapped[int] = mapped_column(Integer)
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    __table_args__ = (UniqueConstraint("user_id", "day", "kind", name="uq_daily_quest"),)


class Mistake(Base):
    """A wrongly answered question kept for re-practice; the answer never leaves the server."""
    __tablename__ = "mistakes"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    source: Mapped[str] = mapped_column(String(20))
    fingerprint: Mapped[str] = mapped_column(String(64))
    question: Mapped[dict] = mapped_column(JSON)
    times_wrong: Mapped[int] = mapped_column(Integer, default=1)
    correct_streak: Mapped[int] = mapped_column(Integer, default=0)
    last_attempt: Mapped[str | None] = mapped_column(String(64), nullable=True)
    last_correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    resolved_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (
        UniqueConstraint("user_id", "fingerprint", name="uq_mistake"),
        Index("ix_mistakes_user_open", "user_id", "resolved_at"),
    )


class GameScore(Base):
    """One finished mini-game round; `session` is the client's idempotency key."""
    __tablename__ = "game_scores"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    game: Mapped[str] = mapped_column(String(20))
    session: Mapped[str] = mapped_column(String(64))
    score: Mapped[int] = mapped_column(Integer)
    correct: Mapped[int] = mapped_column(Integer)
    wrong: Mapped[int] = mapped_column(Integer)
    best_combo: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (
        UniqueConstraint("user_id", "session", name="uq_game_session"),
        Index("ix_game_scores_user_game", "user_id", "game"),
    )


# =============================================================================
#  SHARED TEST POOL — pre-generated placement and grammar tests
# =============================================================================


class TestPoolItem(Base):
    """A complete AI-generated test shared by all learners; answer keys never leave the server.

    `variant_key` separates shapes inside a level (placement listening 5 vs 10 questions,
    grammar quick-test size). Learners get a private copy in `LearningAttempt`.
    """
    __tablename__ = "test_pool"
    __test__ = False
    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(String(20))
    level: Mapped[str] = mapped_column(String(4))
    variant_key: Mapped[str] = mapped_column(String(20))
    version: Mapped[int] = mapped_column(Integer)
    variant: Mapped[int] = mapped_column(Integer)
    payload: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (
        UniqueConstraint("kind", "level", "variant_key", "version", "variant", name="uq_test_pool_variant"),
    )


# =============================================================================
#  MOCK EXAM, DUELS AND CERTIFICATES (migration 0017)
# =============================================================================


class MockAttempt(Base):
    """A full mock exam (Listening -> Reading -> Writing Task 2) timed on the server.

    `payload` holds the content with answer keys and never leaves the server as is;
    `drafts` autosaves answers per stage and `sections` keeps graded stages.
    """
    __tablename__ = "mock_attempts"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    stage: Mapped[str] = mapped_column(String(12), default="listening")
    payload: Mapped[dict] = mapped_column(JSON)
    drafts: Mapped[dict] = mapped_column(JSON, default=dict)
    sections: Mapped[dict] = mapped_column(JSON, default=dict)
    stage_deadline: Mapped[dt.datetime] = mapped_column(DateTime)
    result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    __table_args__ = (Index("ix_mock_attempts_user_created", "user_id", "created_at"),)


class Duel(Base):
    """A "60 soniya" challenge: both players get the same rounds; scores are computed on the server."""
    __tablename__ = "duels"
    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    challenger_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    opponent_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    items: Mapped[list] = mapped_column(JSON)
    challenger_started_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    opponent_started_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    challenger_result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    opponent_result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    winner_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class Certificate(Base):
    """A reached level (XP level or CEFR level); `seen_at` is set once the learner has seen the card."""
    __tablename__ = "certificates"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(12))
    value: Mapped[str] = mapped_column(String(12))
    seen_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "kind", "value", name="uq_certificate"),)


class TelegramSignup(Base):
    """An unfinished sign-up or /reset conversation with the Telegram bot (one row per Telegram user)."""
    __tablename__ = "telegram_signups"
    telegram_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    step: Mapped[str] = mapped_column(String(24))
    data: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)


# =============================================================================
#  TELEGRAM BOT GROWTH (migration 0021): reminders, weekly report, quiz, referrals, channel posts
# =============================================================================


class BotProfile(Base):
    """Per-learner bot settings and send markers; a row is created lazily."""
    __tablename__ = "bot_profiles"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    reminders_enabled: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1", nullable=False)
    # Set when Telegram answers 403 (bot blocked / chat gone); cleared when the learner writes to the bot again.
    blocked_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    referral_code: Mapped[str] = mapped_column(String(16), unique=True, index=True)
    referred_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True)
    referral_rewarded_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    last_reminder_day: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    last_report_week: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class BotQuiz(Base):
    """The day's mini-quiz question sent in the bot; the answer key stays here."""
    __tablename__ = "bot_quizzes"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    day: Mapped[dt.date] = mapped_column(Date)
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    answered_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "day", name="uq_bot_quiz_day"),)


class BotMarker(Base):
    """A scheduled broadcast that already went out (e.g. "word:2026-11-24"), so restarts never repeat it."""
    __tablename__ = "bot_markers"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


# =============================================================================
#  GAME ECONOMY — hearts, streak freezes, daily chest, Selfi outfits, pair streak (migration 0022)
# =============================================================================


class LearnerWallet(Base):
    """Per-learner game state that is not derived from learning evidence.

    `hearts` is the stored count at `hearts_at`; one heart regenerates every few hours from
    that moment (services/economy.py computes the live value). `coins` are outfit coins won in
    the daily chest. Spendable XP is NOT stored here: it is earned XP minus the `xp_spends` ledger.
    """
    __tablename__ = "learner_wallets"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    hearts: Mapped[int] = mapped_column(Integer, default=5)
    hearts_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    coins: Mapped[int] = mapped_column(Integer, default=0)
    outfit: Mapped[str | None] = mapped_column(String(24), nullable=True)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)


class XpSpend(Base):
    """Ledger of XP spent in the shop. League and level XP keep summing `xp_events` only."""
    __tablename__ = "xp_spends"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(16))
    item: Mapped[str] = mapped_column(String(24))
    ref: Mapped[str] = mapped_column(String(64))
    amount: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "ref", name="uq_xp_spend_ref"),)


class LearnerOutfit(Base):
    """A Selfi outfit the learner owns (bought with XP or an outfit coin)."""
    __tablename__ = "learner_outfits"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    outfit: Mapped[str] = mapped_column(String(24))
    paid_with: Mapped[str] = mapped_column(String(8))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "outfit", name="uq_learner_outfit"),)


class StreakFreeze(Base):
    """An owned streak freeze; `used_day` is the missed study day it covered (NULL while held)."""
    __tablename__ = "streak_freezes"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    source: Mapped[str] = mapped_column(String(8))
    acquired_day: Mapped[dt.date] = mapped_column(Date)
    used_day: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "used_day", name="uq_streak_freeze_day"),)


class DailyChest(Base):
    """Today's chest: one row per learner and study day; the reward is decided once on the server."""
    __tablename__ = "daily_chests"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    day: Mapped[dt.date] = mapped_column(Date)
    reward: Mapped[str] = mapped_column(String(8))
    amount: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "day", name="uq_daily_chest_day"),)


class PairStreak(Base):
    """Two learners sharing a streak: it grows only on days both studied (status pending/active/declined/ended)."""
    __tablename__ = "pair_streaks"
    id: Mapped[int] = mapped_column(primary_key=True)
    inviter_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    invitee_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    status: Mapped[str] = mapped_column(String(10), default="pending")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    accepted_day: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    ended_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)


# =============================================================================
#  Speaking and writing extras (migration 0026)
# =============================================================================


class SpeakingMockSession(Base):
    """A full Speaking mock (Parts 1-3): the examiner's plan, per-question transcripts and the final bands."""
    __tablename__ = "speaking_mock_sessions"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    # active -> done, or abandoned when a new mock replaces a stale one.
    status: Mapped[str] = mapped_column(String(12), default="active")
    plan: Mapped[list[dict[str, Any]]] = mapped_column(JSON)
    answers: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    result: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    overall_band: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    finished_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    __table_args__ = (Index("ix_speaking_mock_user_created", "user_id", "created_at"),)


class SpeakingPracticeAttempt(Base):
    """One shadowing or picture-description recording; `session` is the client idempotency key."""
    __tablename__ = "speaking_practice_attempts"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    session: Mapped[str] = mapped_column(String(64))
    kind: Mapped[str] = mapped_column(String(16))  # shadowing | picture
    item_id: Mapped[str] = mapped_column(String(64))
    transcript: Mapped[str] = mapped_column(Text, default="")
    score: Mapped[float | None] = mapped_column(Float, nullable=True)
    result: Mapped[dict[str, Any]] = mapped_column(JSON)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (
        UniqueConstraint("user_id", "session", name="uq_speaking_practice_session"),
        Index("ix_speaking_practice_user_kind", "user_id", "kind", "created_at"),
    )


class WritingRevision(Base):
    """The rewrite loop of one checked essay: flagged sentences, phrase upgrades and the re-graded version."""
    __tablename__ = "writing_revisions"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    submission_id: Mapped[int] = mapped_column(ForeignKey("writing_submissions.id", ondelete="CASCADE"))
    # [{original, improved, why_uz, status: open|accepted|revealed, attempts, rewrite, hint_uz}]
    sentences: Mapped[list[dict[str, Any]]] = mapped_column(JSON)
    # [{plain, better, why_uz}]
    upgrades: Mapped[list[dict[str, Any]]] = mapped_column(JSON)
    revised_body: Mapped[str | None] = mapped_column(Text, nullable=True)
    revised_band: Mapped[float | None] = mapped_column(Float, nullable=True)
    revised_criteria: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("submission_id", name="uq_writing_revision_submission"),)


# =============================================================================
#  PROGRESS EXTRAS — weekly goal, daily study plan, offline replays (migration 0027)
# =============================================================================


class LearnerGoal(Base):
    """The learner's weekly goal: active days and XP per Monday–Sunday study week."""
    __tablename__ = "learner_goals"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    days_per_week: Mapped[int] = mapped_column(Integer)
    xp_per_week: Mapped[int] = mapped_column(Integer)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class WeeklyGoalWin(Base):
    """A study week in which the weekly goal was met; the goal is copied so later edits never rewrite history."""
    __tablename__ = "weekly_goal_wins"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    week_start: Mapped[dt.date] = mapped_column(Date)
    days_goal: Mapped[int] = mapped_column(Integer)
    xp_goal: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "week_start", name="uq_weekly_goal_win"),)


class DailyTaskPlan(Base):
    """Today's three study-plan tasks, chosen once per study day so a finished task never disappears."""
    __tablename__ = "daily_task_plans"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    day: Mapped[dt.date] = mapped_column(Date)
    tasks: Mapped[list[dict[str, Any]]] = mapped_column(JSON)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "day", name="uq_daily_task_plan_day"),)


class OfflineReplay(Base):
    """Client idempotency keys of writes that may be replayed from the offline queue (e.g. SRS reviews)."""
    __tablename__ = "offline_replays"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    key: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "key", name="uq_offline_replay_key"),)


# =============================================================================
#  READING / LISTENING / VOCABULARY GAMES (migration 0025)
# =============================================================================


class ReadingDrillAttempt(Base):
    """One graded question-type drill: a single question group of a Reading bank test."""
    __tablename__ = "reading_drill_attempts"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    session: Mapped[str] = mapped_column(String(64))
    drill_id: Mapped[str] = mapped_column(String(64))
    kind: Mapped[str] = mapped_column(String(24))
    answers: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    correct: Mapped[int] = mapped_column(Integer, default=0)
    total: Mapped[int] = mapped_column(Integer, default=0)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (
        UniqueConstraint("user_id", "session", name="uq_reading_drill_session"),
        Index("ix_reading_drill_attempts_user_kind", "user_id", "kind"),
    )


class ReadingSkimSet(Base):
    """AI-written main-idea questions for one bank passage, shared by all learners (keys stay here)."""
    __tablename__ = "reading_skim_sets"
    id: Mapped[int] = mapped_column(primary_key=True)
    test_id: Mapped[str] = mapped_column(String(48))
    part: Mapped[int] = mapped_column(Integer)
    version: Mapped[int] = mapped_column(Integer)
    questions: Mapped[list] = mapped_column(JSON)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("test_id", "part", "version", name="uq_reading_skim_set"),)


class ReadingSkimAttempt(Base):
    """A skimming round: the passage is readable for `read_seconds`, then only the questions remain."""
    __tablename__ = "reading_skim_attempts"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    session: Mapped[str] = mapped_column(String(64))
    test_id: Mapped[str] = mapped_column(String(48))
    part: Mapped[int] = mapped_column(Integer)
    read_seconds: Mapped[int] = mapped_column(Integer)
    # A snapshot with the answer key, so a later regenerated set never changes this round.
    questions: Mapped[list] = mapped_column(JSON)
    picks: Mapped[list | None] = mapped_column(JSON, nullable=True)
    correct: Mapped[int | None] = mapped_column(Integer, nullable=True)
    xp_awarded: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    submitted_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    __table_args__ = (
        UniqueConstraint("user_id", "session", name="uq_reading_skim_session"),
        Index("ix_reading_skim_attempts_user_test", "user_id", "test_id"),
    )


class ReadingChallenge(Base):
    """A learner's finished Reading bank attempt, shared as a link for friends to beat."""
    __tablename__ = "reading_challenges"
    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    test_id: Mapped[str] = mapped_column(String(48))
    creator_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    attempt_id: Mapped[int] = mapped_column(ForeignKey("reading_bank_attempts.id", ondelete="CASCADE"))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("attempt_id", name="uq_reading_challenge_attempt"),)


class ReadingChallengeEntry(Base):
    """A friend who accepted a challenge; their first attempt of the test after joining is compared."""
    __tablename__ = "reading_challenge_entries"
    id: Mapped[int] = mapped_column(primary_key=True)
    challenge_id: Mapped[str] = mapped_column(ForeignKey("reading_challenges.id", ondelete="CASCADE"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    attempt_id: Mapped[int | None] = mapped_column(ForeignKey("reading_bank_attempts.id", ondelete="SET NULL"),
                                                   nullable=True)
    joined_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("challenge_id", "user_id", name="uq_reading_challenge_entry"),)


class WordGameRun(Base):
    """One collocation or paraphrase run: rounds are built and scored on the server."""
    __tablename__ = "word_game_runs"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    session: Mapped[str] = mapped_column(String(64))
    game: Mapped[str] = mapped_column(String(20))
    items: Mapped[list] = mapped_column(JSON)
    result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    started_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "session", name="uq_word_game_session"),)


# --- Shadowing sets written by AI on a learner's own topic (migration 0028) ---

class ShadowingCustomSet(Base):
    """A learner's own shadowing topic; the AI-written sentences are kept so attempts stay comparable."""
    __tablename__ = "shadowing_custom_sets"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    topic: Mapped[str] = mapped_column(String(80))
    title: Mapped[str] = mapped_column(String(60), default="")
    level: Mapped[str] = mapped_column(String(4))
    sentences: Mapped[list] = mapped_column(JSON)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (Index("ix_shadowing_custom_user", "user_id", "created_at"),)


# --- Learner reports about faulty grammar drills (migration 0029) ---

class DrillReport(Base):
    """A learner's flag on one grammar drill; a repeat report updates the same row."""
    __tablename__ = "drill_reports"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    topic_id: Mapped[str] = mapped_column(String(64))
    drill_key: Mapped[str] = mapped_column(String(400))
    reason: Mapped[str] = mapped_column(String(20))
    comment: Mapped[str] = mapped_column(String(500), default="")
    # Snapshot of the drill (with its answer) as the learner saw it; shown to admins only.
    drill: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    resolved_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    __table_args__ = (
        UniqueConstraint("user_id", "topic_id", "drill_key", name="uq_drill_report_user_drill"),
        Index("ix_drill_reports_topic_open", "topic_id", "resolved_at"),
    )


# --- Grammar mastery crowns and spaced mistake review (migration 0030) ---

class GrammarMastery(Base):
    """Crowns (0-5) per grammar topic and when it was last practised; rules live in services/grammar_mastery.py."""
    __tablename__ = "grammar_mastery"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    topic_id: Mapped[str] = mapped_column(String(100))
    crowns: Mapped[int] = mapped_column(Integer, default=0)
    practiced_on: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    crown_on: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "topic_id", name="uq_grammar_mastery"),)


class GrammarReviewItem(Base):
    """Spaced-repetition schedule of one grammar mistake (services/grammar_review.py)."""
    __tablename__ = "grammar_review_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    mistake_id: Mapped[int] = mapped_column(ForeignKey("mistakes.id", ondelete="CASCADE"))
    step: Mapped[int] = mapped_column(Integer, default=0)
    # None once the item graduated (answered right after the longest interval).
    due_on: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    # Mistake.times_wrong already seen; a higher value means a new mistake outside review.
    wrong_seen: Mapped[int] = mapped_column(Integer, default=0)
    reviewed_on: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (
        UniqueConstraint("user_id", "mistake_id", name="uq_grammar_review_item"),
        Index("ix_grammar_review_due", "user_id", "due_on"),
    )


class GrammarPracticeLog(Base):
    """One finished grammar lesson test or mistake review, per topic. (user, ref, topic) is unique,
    so a retried submit never counts twice; drives crowns and the weekly summary."""
    __tablename__ = "grammar_practice_log"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    ref: Mapped[str] = mapped_column(String(64))
    topic_id: Mapped[str] = mapped_column(String(100), default="")
    source: Mapped[str] = mapped_column(String(10))
    day: Mapped[dt.date] = mapped_column(Date)
    correct: Mapped[int] = mapped_column(Integer, default=0)
    total: Mapped[int] = mapped_column(Integer, default=0)
    crowns_before: Mapped[int] = mapped_column(Integer, default=0)
    crowns_after: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    __table_args__ = (
        UniqueConstraint("user_id", "ref", "topic_id", name="uq_grammar_practice_log"),
        Index("ix_grammar_practice_day", "user_id", "day"),
    )


# --- Grammar stories: one AI-written dialogue per topic, shared by everyone (migration 0031) ---

class GrammarStory(Base):
    """Cached story with its answer keys; learners' answers live in LearningAttempt(kind='grammar_story')."""
    __tablename__ = "grammar_stories"
    topic_id: Mapped[str] = mapped_column(String(100), primary_key=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    payload: Mapped[dict] = mapped_column(JSON)
    generated_at: Mapped[dt.datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
