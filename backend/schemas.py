"""
API ning kirish/chiqish shartnomalari (Pydantic sxemalari).

Bu fayl — frontend va backend o'rtasidagi kelishuv. Bu yerdagi har bir
maydon `app.js` dagi mos maydonga to'g'ri keladi.
"""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

# Rollar — Ollama ham aynan shu nomlarni kutadi.
Role = Literal["system", "user", "assistant"]

# Test savoli turlari (frontend shunga qarab UI komponentini tanlaydi).
QuestionKind = Literal[
    "multiple_choice",  # radio tugmalar
    "fill_blank",       # matn kiritish
    "drag_drop",        # sudrab tashlash
    "true_false",       # to'g'ri/noto'g'ri
    "short_answer",     # qisqa yozma javob
]


# =============================================================================
#  Chat
# =============================================================================


class ChatMessage(BaseModel):
    """Bitta suhbat xabari."""

    role: Role
    content: str


class ChatRequest(BaseModel):
    """
    Suhbat so'rovi.

    MUHIM: endi suhbat tarixi BAZADA saqlanadi (Step 3). Shuning uchun
    `messages` dan faqat OXIRGI user xabari olinadi — qolgan kontekst
    `conversation_id` orqali bazadan yuklanadi. Bu tokenlarni tejaydi va
    sahifa yangilanganda tarix yo'qolmaydi.
    """

    messages: list[ChatMessage] = Field(
        ...,
        min_length=1,
        description="Kamida bitta xabar. Faqat oxirgi 'user' xabari ishlatiladi.",
    )

    # --- Suhbat ---
    conversation_id: int | None = Field(
        default=None,
        description="Mavjud suhbat ID'si. None -> yangi suhbat ochiladi.",
    )
    mode: Literal["chat", "reading", "listening", "speaking", "vocabulary", "test"] = "chat"

    # --- Repetitor konteksti (ustuvorlik: baza -> bu maydonlar) ---
    student_name: str | None = Field(
        default=None, description="Bo'sh bo'lsa .env dagi STUDENT_NAME ishlatiladi."
    )
    weak_areas: list[str] | None = Field(
        default=None,
        description="None -> bazadan hisoblanadi (tavsiya etiladi).",
    )
    level: str | None = Field(default=None, description="None -> bazadan olinadi.")
    extra_context: str | None = Field(
        default=None,
        description="Qo'shimcha kontekst — masalan, Reading matni (Co-pilot rejimi).",
    )
    use_system_prompt: bool = Field(
        default=True, description="False bo'lsa system prompt qo'shilmaydi (xom model)."
    )

    # --- Ovoz (STT) ---
    is_voice: bool = Field(default=False, description="Xabar ovoz orqali kelganmi.")
    transcript_confidence: float | None = Field(
        default=None,
        description="Whisper ishonch darajasi. Past bo'lsa AI buni hisobga oladi.",
    )

    # --- Generatsiya parametrlari ---
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)
    num_predict: int | None = Field(default=None, ge=16, le=4096)


class ChatResponse(BaseModel):
    """Oqimsiz (blocking) chat javobi."""

    text: str = Field(description="Ko'rsatiladigan matn (test JSON'i olib tashlangan).")
    test: dict[str, Any] | None = Field(
        default=None, description="Agar model test bergan bo'lsa — tayyor JSON."
    )
    raw: str = Field(description="Modelning xom javobi (debug uchun).")
    model: str
    conversation_id: int = Field(
        description="Suhbat ID'si — keyingi so'rovlarda shuni yuboring."
    )


# =============================================================================
#  Ovoz (Voice)
# =============================================================================


class TTSRequest(BaseModel):
    """Matnni ovozga aylantirish so'rovi."""

    text: str = Field(..., min_length=1, max_length=5000)
    voice: str | None = Field(
        default=None, description="Masalan 'en-GB-SoniaNeural'. None -> tilga qarab."
    )
    lang: Literal["en", "uz"] | None = Field(
        default=None, description="Standart ovozni tanlash uchun."
    )
    rate: str = Field(default="+0%", description="Tezlik: '-20%' sekin, '+0%' normal.")
    volume: str = Field(default="+0%")
    pitch: str = Field(default="+0Hz")


class STTResponse(BaseModel):
    """Transkripsiya natijasi."""

    text: str
    language: str
    language_name: str
    language_probability: float
    duration: float
    segments: list[dict[str, Any]] = Field(default_factory=list)


class VoiceOption(BaseModel):
    """Tanlanadigan ovoz."""

    id: str
    label: str
    lang: str


# =============================================================================
#  Tizim holati
# =============================================================================


class HealthResponse(BaseModel):
    """Umumiy health javobi."""

    status: Literal["ok", "degraded"]
    app: str
    version: str
    student_name: str
    ollama: dict[str, Any]
    whisper: dict[str, Any]


# =============================================================================
#  Taraqqiyot (Progress) — Step 3
# =============================================================================


class ProgressSummary(BaseModel):
    """Umumiy taraqqiyot ko'rsatkichlari (dashboard)."""

    student_name: str
    level: str
    target_band: float
    estimated_band: float
    plan_day: int
    plan_total_days: int
    streak_days: int
    total_study_minutes: int
    tests_taken: int
    average_score: float
    vocabulary_total: int
    vocabulary_mastered: int
    vocabulary_due_today: int
    messages_exchanged: int
    weak_areas: list[str]


class SkillStatOut(BaseModel):
    """Bitta ko'nikma bo'yicha natija."""

    skill: str
    accuracy: float
    attempts: int
    correct: int
    difficulty: str
    last_practiced_at: str | None = None


class VocabularyCard(BaseModel):
    """Lug'at bankidagi so'z."""

    id: int
    word: str
    definition_en: str | None = None
    translation_uz: str | None = None
    example_en: str | None = None
    phonetic: str | None = None
    part_of_speech: str | None = None
    topic: str | None = None
    status: str
    times_seen: int
    times_correct: int
    due_at: str
    accuracy: float


class VocabularyCreate(BaseModel):
    """Yangi so'z qo'shish so'rovi."""

    word: str = Field(..., min_length=1, max_length=120)
    definition_en: str | None = None
    translation_uz: str | None = None
    example_en: str | None = None
    phonetic: str | None = None
    part_of_speech: str | None = None
    topic: str | None = None
    source: str = "manual"


class VocabularyReview(BaseModel):
    """SRS takrorlash natijasi. quality: 0..5 (5 = oson esladi)."""

    quality: int = Field(..., ge=0, le=5)


class PlanDayOut(BaseModel):
    """10 kunlik rejaning bir kuni."""

    day_number: int
    title: str
    focus_skills: list[str]
    objectives: list[str]
    ai_note: str | None = None
    is_completed: bool
    completed_at: str | None = None
    notes: str | None = None
    is_current: bool = False


class TestResultOut(BaseModel):
    """Test natijasi (tahlil sahifasi uchun)."""

    id: int
    title: str
    skill: str
    difficulty: str
    total_questions: int
    correct_count: int
    score_percent: float
    band_estimate: float | None = None
    created_at: str


class MistakeOut(BaseModel):
    """Xatolar jurnalidagi bitta yozuv."""

    question_id: int
    kind: str
    prompt: str
    user_answer: Any = None
    correct_answer: Any = None
    explanation_uz: str | None = None
    error_category: str | None = None


class ConversationOut(BaseModel):
    """Suhbat ro'yxatidagi yozuv."""

    id: int
    title: str
    mode: str
    message_count: int
    started_at: str
    last_active_at: str


class ConversationDetail(BaseModel):
    """Suhbat tarixi (sahifa yangilanganda tiklash uchun)."""

    id: int
    title: str
    mode: str
    passage_title: str | None = None
    passage_text: str | None = None
    messages: list[dict[str, Any]]


class ChatMessageOut(BaseModel):
    """Suhbatdagi bitta xabar."""

    role: str
    content: str
    has_test: bool = False
    test_payload: dict[str, Any] | None = None
    created_at: str


class SaveTestRequest(BaseModel):
    """Test natijasini saqlash so'rovi (frontend'dan)."""

    conversation_id: int | None = None
    payload: dict[str, Any] = Field(..., description="Model bergan test JSON'i")
    user_answers: dict[str, Any] = Field(
        default_factory=dict, description="{question_id: javob}"
    )
    duration_seconds: int | None = None
