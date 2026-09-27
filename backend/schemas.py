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
    "multiple_choice",      # radio tugmalar
    "fill_blank",           # matn kiritish
    "drag_drop",            # sudrab tashlash
    "true_false",           # to'g'ri/noto'g'ri (2 holat)
    "short_answer",         # qisqa yozma javob
    "true_false_not_given", # IELTS Reading: True / False / Not Given (3 holat)
    "matching_headings",    # IELTS Reading: paragraf -> sarlavha moslashtirish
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


# =============================================================================
#  Interaktiv yordam (hint) — Talab #5
# =============================================================================


class HintRequest(BaseModel):
    """
    Test paytida yordam so'rovi (Reading/Listening).

    DIQQAT: `question` javob kalitini (`answer`) o'z ichiga olishi mumkin —
    backend uni prompt qurishdan OLDIN o'chiradi
    (`services.coaching.strip_answer_key`). Frontend o'chirishi shart emas,
    ya'ni tasodifan oshkor qilish xavfi yo'q.
    """

    mode: Literal["reading", "listening"]
    question: dict[str, Any] = Field(
        ..., description="Bitta savol (javob kaliti bilan yoki bo'lmasa ham)"
    )
    passage: str | None = Field(default=None, description="Reading matni")
    passage_title: str | None = None
    user_answer: Any | None = Field(
        default=None, description="O'quvchi hozir tanlagan javob"
    )
    section: int | None = Field(
        default=None, ge=1, le=4, description="Listening Section 1-4"
    )
    stage: Literal["pre", "during", "post"] = Field(
        default="during", description="Mashqdan oldin / paytida / keyin"
    )
    extra_note: str | None = Field(
        default=None, description="O'quvchining o'z so'zi bilan so'rovi"
    )
    target_band: float | None = Field(default=None, ge=1.0, le=9.0)


class HintResponse(BaseModel):
    """Yordam javobi — o'zbekcha, to'g'ri javobni oshkor qilmaydi."""

    hint: str
    model: str


# =============================================================================
#  Kontent — Reading / Listening generatsiyasi (Phase 2.5 / 2.7)
# =============================================================================

# Moslashuvchan qiyinlik `skill_stats.current_difficulty` bilan bir xil
# shkalada — shunda generatsiya qilingan mashq o'quvchining joriy
# darajasiga to'g'ridan-to'g'ri mos keladi.
DifficultyLevel = Literal["A2", "B1", "B2", "C1"]


class ArticleOut(BaseModel):
    """Bazadagi maqola haqida qisqa ma'lumot (matnsiz — ro'yxat uchun)."""

    id: int
    url: str
    title: str
    word_count: int
    difficulty: str
    source: str
    # Qaysi qatlam ajratgan (site | trafilatura) — scraper sog'ligini
    # kuzatish uchun: ko'pi "trafilatura" bo'lsa, selektorlar eskirgan.
    extractor: str
    fetched_at: str


class ReadingGenerateRequest(BaseModel):
    """
    Reading mashqi generatsiyasi so'rovi.

    `url` berilmasa — bazadagi keshlangan maqolalardan biri olinadi. Bu
    tarmoqqa umuman chiqmaslik imkonini beradi (offline ishlash).
    """

    url: str | None = Field(
        default=None,
        description="Manba maqola URL'i (ieltsextremes.com). None -> keshdan olinadi.",
    )
    difficulty: DifficultyLevel = "B1"
    num_questions: int = Field(default=5, ge=1, le=13)
    force_refresh: bool = Field(
        default=False, description="True -> kesh chetlab o'tilib, sahifa qayta yuklanadi."
    )


class ReadingGenerateResponse(BaseModel):
    """Reading mashqi: matn + model tuzgan savollar."""

    # --- Maqola (bazaga saqlangan nusxa) ---
    article_id: int
    url: str
    title: str
    word_count: int
    difficulty: str
    source: str
    extractor: str
    from_cache: bool

    # --- Mashq ---
    passage: str = Field(description="O'qish matni (co-pilot panelida ko'rsatiladi).")
    prose: str = Field(description="Modelning o'zbekcha izohi (test JSON'isiz).")
    test: dict[str, Any] | None = Field(
        default=None, description="[[TEST]] shaklidagi savollar to'plami."
    )
    model: str


class ListeningGenerateRequest(BaseModel):
    """
    Listening mashqi generatsiyasi so'rovi.

    DIQQAT: bu yerda scraper YO'Q — skript model tomonidan yoziladi,
    keyin `tts.synthesize()` orqali ovozga aylantiriladi.
    """

    topic: str = Field(default="IELTS Listening", max_length=200)
    section: int = Field(default=2, ge=1, le=4, description="IELTS Listening Section 1-4")
    num_questions: int = Field(default=5, ge=1, le=10)
    difficulty: DifficultyLevel = "B1"
    voice: str | None = Field(
        default=None, description="Masalan 'en-GB-SoniaNeural'. None -> tilga qarab."
    )


class ListeningGenerateResponse(BaseModel):
    """Listening mashqi: skript + savollar + tayyor MP3 havolasi."""

    script: str = Field(description="Tinglanadigan matn (yashirin — javob tekshirish uchun).")
    test: dict[str, Any] | None = None
    audio_url: str = Field(description="Tayyor MP3 ni yuklab olish yo'li.")
    voice: str
    model: str
