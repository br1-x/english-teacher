"""
API ning kirish/chiqish shartnomalari (Pydantic sxemalari).

Bu fayl — frontend va backend o'rtasidagi kelishuv. Bu yerdagi har bir
maydon `app.js` dagi mos maydonga to'g'ri keladi.
"""

from __future__ import annotations

import datetime as dt
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

from services.plan import MAX_HORIZON_DAYS, MIN_HORIZON_DAYS, horizon_days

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
    "multi_select",         # IELTS Listening: "Choose TWO letters" (javob — to'plam)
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
    mode: Literal["chat", "reading", "listening", "vocabulary", "test"] = "chat"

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

    text: str = Field(
        description="Ko'rsatiladigan matn (test va dars JSON'i olib tashlangan)."
    )
    test: dict[str, Any] | None = Field(
        default=None, description="Agar model test bergan bo'lsa — tayyor JSON."
    )
    lesson: dict[str, Any] | None = Field(
        default=None,
        description="Agar model dars bloki bergan bo'lsa — tayyor JSON (`[[LESSON]]`).",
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
    goal_type: str = 'ielts'
    goal_days: int = 0
    target_level: str = 'B2'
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
    # Imtihon sanasi va undan qolgan kun — reja uzunligi shundan
    # hisoblanadi. `days_until_exam` SERVERDA hisoblanadi (mijoz soati va
    # vaqt mintaqasi hisobni buzmasligi uchun).
    exam_date: str | None = None
    days_until_exam: int | None = None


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
    level: str | None = None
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
    # Set only by POST /vocabulary: False means the word was already saved.
    created: bool | None = None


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

    @field_validator("word")
    @classmethod
    def clean_word(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("So'z bo'sh bo'lishi mumkin emas.")
        return value


class ProgressCount(BaseModel):
    completed: int
    total: int
    percent: float


class ScorePoint(BaseModel):
    date: str
    score: float


class ProgressTrend(BaseModel):
    key: str
    label: str
    unit: Literal['band', 'percent']
    count: int
    baseline: float | None
    current: float | None
    change: float | None
    window_size: int
    history: list[ScorePoint]
    diagnosis: str


class WritingTrend(ProgressTrend):
    criteria: list[ProgressTrend]


class LearningStatistics(BaseModel):
    vocabulary: ProgressCount
    vocabulary_mastered: int
    vocabulary_today: ProgressCount
    grammar: ProgressCount
    writing: list[WritingTrend]
    listening: list[ProgressTrend]
    target_band: float


class VocabularySuggestRequest(BaseModel):
    """Mavzu yoki joriy Writing vazifasi asosida so'zlar olish."""

    context: str = Field(..., min_length=2, max_length=12000)
    mode: Literal["vocabulary", "lookup", "task1", "task2"] = "vocabulary"
    difficulty: Literal["A2", "B1", "B2", "C1"] = "B1"

    @field_validator("context")
    @classmethod
    def clean_context(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Mavzu yoki vazifa matnini kiriting.")
        return value


class ReadingVocabularyRequest(BaseModel):
    passage: str = Field(min_length=20, max_length=30000)
    difficulty: Literal['A1', 'A2', 'B1', 'B2', 'C1'] = 'A1'

    @field_validator('passage')
    @classmethod
    def clean_passage(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 20:
            raise ValueError('Tahlil uchun reading matnini kiriting.')
        return value


class VocabularySuggestion(BaseModel):
    """Bitta so'z yoki birikma va undan foydalanish misoli."""

    word: str
    translation_uz: str
    definition_en: str
    example_en: str
    usage_uz: str
    phonetic: str = ""
    image_query: str = ""
    image_url: str = ""
    br_audio: str = ""
    us_audio: str = ""
    source_url: str = ""
    provider: str = ""
    word_class: str = ""
    examples: list[str] = Field(default_factory=list)


class VocabularySuggestResponse(BaseModel):
    items: list[VocabularySuggestion]
    model: str


class PhotoWordsStatus(BaseModel):
    """Suratdan so'zlar funksiyasi holati."""

    enabled: bool
    ocr_available: bool


class PhotoWordsRequest(BaseModel):
    """Base64 kodlangan rasm (JPEG/PNG/WEBP). Rasm saqlanmaydi."""

    image_base64: str = Field(..., min_length=1, max_length=7_000_000)
    mime: str | None = Field(default=None, max_length=40)


class PhotoWordsOut(BaseModel):
    ocr_available: bool
    words: list[str]


class VocabularyReview(BaseModel):
    """SRS takrorlash natijasi. quality: 0..5 (5 = oson esladi)."""

    quality: int = Field(..., ge=0, le=5)
    # Client idempotency key: a review replayed from the offline queue is applied once.
    review_id: str | None = Field(None, min_length=8, max_length=64)


class PlanDayOut(BaseModel):
    """
    Rejaning bir qatori.

    Phase 4 dan boshlab reja uzunligi O'ZGARUVCHAN (imtihon sanasiga
    qarab), shuning uchun "10 kunlik" degan tavsif olib tashlandi.
    `span_days` — qator nechta kunni qamraydi: 1 (kunlik) yoki 7
    (haftalik nazorat nuqtasi, faqat uzoq muddatli rejalarda).
    """

    day_number: int
    title: str
    focus_skills: list[str]
    objectives: list[str]
    ai_note: str | None = None
    phase: str = Field(
        default="foundation",
        description="foundation | skills | mock | final.",
    )
    span_days: int = Field(default=1, description="Qator qamragan kunlar soni.")
    tasks: dict[str, Any] = Field(default_factory=dict)
    is_completed: bool
    completed_at: str | None = None
    notes: str | None = None
    is_current: bool = False

    @classmethod
    def from_model(cls, day: Any, *, is_current: bool = False) -> "PlanDayOut":
        """
        `StudyPlanDay` ORM obyektini sxemaga o'giradi.

        Shu turdagi o'girish ilgari `routers/progress.py` da ikki marta
        qo'lda yozilgan edi — uchinchi nusxa qo'shmaymiz, chunki maydon
        qo'shilsa uchtasi ham yangilanishi kerak bo'lardi.

        `day` ataylab `Any`: `schemas.py` modellarni import qilmaydi
        (yo'nalish bir tomonlama bo'lsin — models -> schemas emas).
        """
        return cls(
            day_number=day.day_number,
            title="Writing: gap va matn tuzish" if "speaking" in (day.focus_skills or []) else day.title,
            focus_skills=list(dict.fromkeys("writing" if skill in {"speaking", "fluency"} else skill for skill in (day.focus_skills or []))),
            objectives=["To‘liq gaplar va izchil matn yozish", "Grammatik xatolarni tahlil qilish"] if "speaking" in (day.focus_skills or []) else day.objectives or [],
            ai_note="Yozma javoblarni tahlil qiling." if "speaking" in (day.focus_skills or []) else day.ai_note,
            phase=day.phase,
            span_days=day.span_days,
            is_completed=day.is_completed,
            completed_at=day.completed_at.isoformat() if day.completed_at else None,
            notes=day.notes,
            tasks=getattr(day, "tasks", None) or {},
            is_current=is_current,
        )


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
DifficultyLevel = Literal["A1", "A2", "B1", "B2", "C1"]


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
    source: Literal["ai", "cache", "url"] = "ai"
    topic: str = Field(default="Everyday life, learning and the world", max_length=200)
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


# --- Listening (Cambridge 1-20, ieltsextremes.com dan) -----------------------
#  Manba BITTA MP3 beradi (butun test, 4 bo'lim) va savollarni sahifa
#  matnida. Skript/transkript manbada YO'Q — u lokal Whisper bilan
#  yaratiladi, shuning uchun u alohida endpoint va alohida holat
#  (`transcript_status`) orqali keladi: tayyorlash 30-60 soniya oladi
#  va uni `generate` javobiga qo'shish butun so'rovni kutdirardi.


class ListeningMaterialOut(BaseModel):
    """
    Katalogdagi bitta test — va uning kesh holati.

    Kesh maydonlari (`cached`, `has_audio`, `transcript_status`) UI ga
    "bu test tayyormi yoki internet kerakmi?" ni ko'rsatadi.
    """

    url: str
    title: str
    book: int
    test: int
    # Bazada saqlangan nusxa bo'lsa — id; aks holda None.
    id: int | None = None
    cached: bool = False
    has_audio: bool = False
    transcript_status: str = "none"
    # Savol qog'ozi bormi. `None` — hali yuklanmagan, ya'ni NOMA'LUM;
    # `False` — yuklangan va savollar yo'q (1-14 kitoblar: saytda faqat
    # audio bor). Bu ikkisini aralashtirib bo'lmaydi: noma'lumni
    # "savolsiz" deb ko'rsatsak, o'quvchi savolli testni tanlamay qo'yardi.
    has_questions: bool | None = None


class ListeningGenerateRequest(BaseModel):
    """
    Listening mashqini tayyorlash so'rovi.

    `book`/`test` IXTIYORIY, lekin tavsiya etiladi: katalogdagi havola
    matnidan olinadi. URL slug'lari ishonchsiz (ba'zi sahifalar
    `cambrige-20-...`, ba'zilari `cambridge-10-...-recording/`), shuning
    uchun raqamlarni URL'dan taxmin qilishdan ko'ra katalogdan uzatish
    aniqroq.
    """

    url: str = Field(
        max_length=500,
        description="IELTS Extremes listening sahifasining to'liq URL'i.",
    )
    book: int | None = Field(default=None, ge=1, le=20)
    test: int | None = Field(default=None, ge=1, le=8)
    difficulty: DifficultyLevel = "B1"
    force_refresh: bool = Field(
        default=False,
        description="True -> baza keshi chetlab o'tilib, sahifa qayta yuklanadi.",
    )


class ListeningGenerateResponse(BaseModel):
    attempt_id: str | None = None
    """
    Tayyor listening mashqi.

    `audio_url` — BIZNING backend manzili (`/api/content/listening/audio/...`),
    saytdagisi emas: MP3 bir marta yuklab olinadi va shundan keyin
    o'ynash tashqi saytga bog'liq bo'lmaydi.
    """

    test_id: int
    title: str
    book: int
    # `test` EMAS: butun loyihada `test` — savollar to'plami
    # (`[[TEST]]` shakli, `ReadingGenerateResponse.test`). Bu yerda
    # kitob ichidagi test raqami kerak, shuning uchun nom aniqroq.
    test_number: int
    audio_url: str
    audio_bytes: int
    difficulty: str
    from_cache: bool
    transcript_status: str = Field(
        description="none | pending | ready | failed — transkript alohida so'raladi."
    )
    test: dict[str, Any] | None = Field(
        default=None,
        description="[[TEST]] shaklidagi savollar (baholash uchun tekis ro'yxat).",
    )
    parts: list[dict[str, Any]] = Field(
        default_factory=list,
        description="Savollar bo'limlarga ajratilgan holda (har birining o'z ko'rsatmasi).",
    )


class ListeningTranscriptResponse(BaseModel):
    """Transkript so'rovi javobi. `pending` bo'lsa matn hali bo'sh."""

    test_id: int
    status: str = Field(description="none | pending | ready | failed")
    transcript: str = ""
    segments: list[dict[str, Any]] = Field(default_factory=list)
    evidence: dict[str, Any] = Field(default_factory=dict)


# =============================================================================
#  Writing — topshiriq va tahlil (Phase 3.1)
# =============================================================================
#  `writing_submissions` jadvali va `crud.save_writing_submission` allaqachon
#  bor edi, lekin HTTP qatlami yo'q edi — shu bo'lim o'sha bo'shliqni to'ldiradi.

# Task 1 — grafik/jadval tavsifi, Task 2 — esse.
TaskType = Literal["task1", "task2"]


class WritingTaskRequest(BaseModel):
    """Writing vazifasi matnini generatsiya qilish so'rovi."""

    task_type: TaskType = "task2"
    difficulty: DifficultyLevel = "B1"
    topic: str | None = Field(
        default=None,
        max_length=200,
        description="Ixtiyoriy mavzu. None -> model o'zi tanlaydi.",
    )


class WritingTaskResponse(BaseModel):
    """Model yozgan IELTS Writing vazifasi matni."""

    prompt: str = Field(description="Ingliz tilidagi vazifa matni (imtihondagidek).")
    task_type: TaskType
    min_words: int = Field(description="Eng kam so'z soni (Task 1 -> 150, Task 2 -> 250).")
    model: str


class WritingSubmitRequest(BaseModel):
    """
    Yozma ishni baholashga yuborish.

    `prompt` — o'quvchi javob yozgan vazifa matni. Tahlil sifatli bo'lishi
    uchun u kerak: modelsiz "vazifani bajarish" mezonini baholab bo'lmaydi.
    """

    task_type: TaskType = "task2"
    prompt: str = Field(default="", max_length=4000, description="Vazifa matni.")
    body: str = Field(
        ...,
        min_length=1,
        description="O'quvchining yozma ishi. `word_count` backend'da hisoblanadi.",
    )
    target_band: float | None = Field(default=None, ge=1.0, le=9.0)


class WritingSubmitResponse(BaseModel):
    """
    Baholangan yozma ish.

    `feedback` — to'rtta IELTS mezoni bo'yicha tahlil:

        {"criteria": {"task_achievement": {"band": 6.5, "comment_uz": "..."},
                      "coherence_cohesion": {...},
                      "lexical_resource": {...},
                      "grammatical_range_accuracy": {...}},
         "criteria_labels": {"task_achievement": "Vazifani bajarish", ...},
         "overall_band": 6.5,
         "strengths_uz": [...], "improvements_uz": [...],
         "corrected_examples": [{"original": ..., "improved": ..., "why_uz": ...}]}

    `None` bo'lishi mumkin: model tuzilishni buzsa ham `prose` va ishning
    o'zi SAQLANADI — kontent jimgina yo'qolmasligi kerak.
    """

    id: int
    task_type: TaskType
    word_count: int
    min_words: int = Field(description="Shu vazifa turi uchun eng kam so'z soni.")
    band_estimate: float | None = None
    prose: str = Field(default="", description="O'zbekcha izoh (tahlildan tashqari).")
    feedback: dict[str, Any] | None = None
    model: str


class WritingSubmissionOut(BaseModel):
    """Ro'yxatdagi bitta yozma ish (tahlilsiz — ro'yxat yengil qolsin)."""

    id: int
    task_type: TaskType
    title: str = Field(description="Vazifa matnining boshi yoki '(vazifasiz)'.")
    word_count: int
    band_estimate: float | None = None
    # Mezon kaliti -> band; tarix grafigida mezonlar chizig'i uchun.
    criteria: dict[str, float | None] | None = None
    # True once an AI-corrected version is stored (history timeline badge).
    has_improved: bool = False
    created_at: str


class WritingImproveChange(BaseModel):
    from_text: str = Field(alias="from")
    to: str
    why_uz: str = ""

    model_config = {"populate_by_name": True}


class WritingImproveResponse(BaseModel):
    """Saqlangan ishning yaxshilangan varianti (0023 dan beri bazada saqlanadi)."""

    id: int
    improved: str
    changes: list[WritingImproveChange]


class WritingSubmissionDetail(BaseModel):
    """
    Bitta yozma ish — to'liq matn, izoh va mezonlar jadvali bilan.

    `criteria` — mezon kaliti -> band, masalan
    `{"task_achievement": 6.5, "coherence_cohesion": 6.0, ...}`.
    `None` bo'lishi mumkin: 0003 migratsiyasidan oldin saqlangan yozuvlarda
    mezonlar yo'q, va model tahlil tuzilishini buzmagan holatda ham
    (o'shanda ish va izoh baribir saqlanadi).
    """

    id: int
    task_type: TaskType
    title: str
    prompt: str
    body: str
    word_count: int
    min_words: int
    band_estimate: float | None = None
    feedback_uz: str | None = Field(
        default=None, description="O'zbekcha izoh (tahlilning matn qismi)."
    )
    criteria: dict[str, float | None] | None = Field(
        default=None,
        description="Mezon kaliti -> band. Saqlanmagan bo'lsa None.",
    )
    criteria_labels: dict[str, str] = Field(
        default_factory=dict, description="Mezon kaliti -> o'zbekcha nom."
    )
    # Stored AI-corrected version (migration 0023); None until requested.
    improved: WritingImproveResponse | None = None
    created_at: str


# =============================================================================
#  Onboarding va diagnostika (Phase 3.3)
# =============================================================================
#  Birinchi ishga tushirish oqimi:
#      GET  /api/onboarding/status      -> o'tganmi?
#      GET  /api/onboarding/diagnostic  -> qat'iy test (javoblarsiz)
#      POST /api/onboarding/complete    -> profil + javoblar -> reja
#
#  AI savollari va javob kaliti serverdagi `learning_attempts` da saqlanadi.
#  Frontend ushbu sxemalardan faqat savollarni oladi.


class OnboardingStatus(BaseModel):
    """
    Onboarding o'tganmi — React qobig'i shunga qarab ekran tanlaydi.

    `completed=False` bo'lsa, frontend qobiq o'rniga onboarding
    ekranini ko'rsatadi. Bu javob `GET /api/health` dan ATAYLAB alohida:
    health — tizim holati, bu esa o'quvchi holati.

    `days_until_exam` SERVERDA hisoblanadi (bugungi sana bo'yicha).
    Frontendda hisoblansa, brauzer soati noto'g'ri bo'lsa yoki vaqt
    mintaqasi boshqa bo'lsa, "imtihonga 12 kun qoldi" degan raqam
    backenddagi reja bilan mos kelmay qolardi.
    """

    completed: bool = Field(description="Diagnostika topshirilganmi.")
    completed_at: str | None = Field(
        default=None, description="Tugatilgan vaqt (ISO). None -> hali o'tmagan."
    )
    name: str
    goal_type: str = 'ielts'
    goal_days: int = 0
    target_level: str = 'B2'
    target_band: float
    estimated_band: float = Field(description="Diagnostikadan olingan taxmin.")
    level: str = Field(description="CEFR darajasi: A1 | A2 | B1 | B2 | C1.")
    daily_study_minutes: int
    exam_date: str | None = Field(
        default=None, description="Imtihon sanasi (ISO). None -> belgilanmagan."
    )
    days_until_exam: int | None = Field(
        default=None, description="Imtihongacha qolgan kun (imtihon kuni = 1)."
    )


class DiagnosticQuestion(BaseModel):
    """Frontend ko'radigan savol — to'g'ri javobni O'Z ICHIGA OLMAYDI."""

    id: int
    kind: QuestionKind
    prompt: str
    options: list[str] = Field(
        default_factory=list,
        description="Tanlov variantlari. Bo'sh bo'lsa — erkin yozma javob.",
    )
    level: str = Field(description="Savol darajasi: A2 | B1 | B2.")


class DiagnosticSection(BaseModel):
    """Bitta ko'nikma bo'limi (grammar / vocabulary / reading)."""

    skill: str
    title_uz: str
    intro_uz: str
    questions: list[DiagnosticQuestion]


class DiagnosticTestResponse(BaseModel):
    """Aralash darajali AI diagnostikasi (javoblarsiz)."""

    calibration_version: int = 3

    sections: list[DiagnosticSection]
    attempt_id: str | None = None
    level: str = "B1"
    listening_audio_url: str | None = None
    reading_passage: str = Field(
        description="Reading bo'limi savollari tayanadigan matn."
    )
    total_questions: int
    estimated_minutes: int
    instructions_uz: str


class DiagnosticSectionResult(BaseModel):
    """Bo'lim natijasi (javoblardan keyin)."""

    skill: str
    title_uz: str
    correct: int
    total: int
    percent: float = Field(description="Bo‘limdagi to‘g‘ri javoblar foizi.")
    band: float
    level: str | None = None
    level_evidence: dict[str, dict[str, int]] = Field(default_factory=dict)
    weak: bool = Field(description="Zaif hisoblanadimi (75% dan past).")


class ExamDateMixin(BaseModel):
    """
    Imtihon sanasi maydoni + validatsiyasi (ikki sxemada ishlatiladi).

    Sana MAJBURIY: usiz reja "10 kunlik shablon" bo'lib qoladi va
    o'quvchi imtihonga qancha vaqt qolganini ko'rmaydi. Shu bilan birga
    u REAL bo'lishi kerak — o'tib ketgan sana ma'nosiz reja beradi.

    `horizon_days` bilan bir xil chegaralar (`services/plan.py`):
    bugun (1 kun) dan ikki yilgacha. Yuqori chegara — deyarli har doim
    yil xato kiritilganini bildiradi.

    Chegara AYNAN o'sha konstantalardan olinadi, nusxalanmaydi: ilgari
    bu yerda `> 730` yozilgan edi, natijada "bugundan 730 kun keyin"
    sanasi validatsiyadan o'tib, `build_plan` da yiqilardi — u kunni
    boshqacha sanaydi (imtihon kuni = 1), ya'ni 731 chiqadi. Ikkala
    modul bir xil sonni ishlatishi shart.
    """

    exam_date: dt.date = Field(description="Imtihon kuni (YYYY-MM-DD).")

    @field_validator("exam_date")
    @classmethod
    def _validate_exam_date(cls, value: dt.date | None) -> dt.date | None:
        if value is None:
            return None
        remaining = horizon_days(value)
        if remaining < MIN_HORIZON_DAYS:
            raise ValueError(
                "Imtihon sanasi o'tib ketgan bo'lishi mumkin emas "
                f"({value.isoformat()}). Bugun: {dt.date.today().isoformat()}."
            )
        if remaining > MAX_HORIZON_DAYS:
            raise ValueError(
                "Imtihon sanasi juda uzoqda (2 yildan ko'p). "
                "Yilni to'g'ri kiritganingizni tekshiring."
            )
        return value


class GoalSettings(BaseModel):
    goal_type: Literal['ielts', 'english'] = 'ielts'
    goal_days: int | None = Field(default=None, ge=1, le=730)
    target_level: DifficultyLevel = 'B2'


class ProfileUpdate(ExamDateMixin, GoalSettings):
    name: str = Field(min_length=1, max_length=64)
    target_band: float = Field(ge=1, le=9)
    daily_study_minutes: int = Field(ge=15, le=480)
    exam_date: dt.date | None = None

    @field_validator('name')
    @classmethod
    def clean_name(cls, value):
        if not value.strip():
            raise ValueError('Ismingizni kiriting.')
        return value.strip()


class BeginnerStart(ExamDateMixin, GoalSettings):
    """Diagnostikasiz, 0 dan boshlash: faqat profil, daraja server tomonda A1."""

    name: str = Field(..., min_length=1, max_length=64)
    exam_date: dt.date | None = None
    target_band: float = Field(..., ge=1.0, le=9.0)
    daily_study_minutes: int = Field(..., ge=15, le=480)

    @field_validator('name')
    @classmethod
    def _clean_name(cls, value: str) -> str:
        if not value.strip():
            raise ValueError('Ismingizni kiriting.')
        return value.strip()


class OnboardingRequest(ExamDateMixin, GoalSettings):
    """
    Onboardingni yakunlash so'rovi: profil + diagnostika javoblari.

    Ikkalasi BITTA so'rovda yuboriladi, chunki natija ham bitta:
    javoblarsiz shaxsiy reja tuzib bo'lmaydi, reja bo'lmasa esa
    onboardingning ma'nosi yo'q. Imtihon sanasi ham shu sababdan shu
    yerda: u reja SHAKLINI belgilaydi.
    """

    name: str = Field(..., min_length=1, max_length=64)
    exam_date: dt.date | None = None
    attempt_id: str = Field(min_length=32, max_length=40)
    target_band: float = Field(..., ge=1.0, le=9.0)
    daily_study_minutes: int = Field(
        ..., ge=15, le=480, description="Kuniga o'qishga ajratiladigan daqiqa."
    )
    answers: dict[str, Any] = Field(
        default_factory=dict,
        description="`{savol_id: javob}`. Yetishmagan savol — noto'g'ri hisoblanadi.",
    )

    @field_validator('name')
    @classmethod
    def _clean_name(cls, value: str) -> str:
        if not value.strip():
            raise ValueError('Ismingizni kiriting.')
        return value.strip()


class ExamDateUpdate(ExamDateMixin):
    """
    `PUT /api/onboarding/exam-date` — sanani keyin o'zgartirish.

    Imtihon sanalari ko'chadi (markaz, viza, kasallik). Sana "bir marta
    kiritiladi" bo'lib qolsa, o'quvchi noto'g'ri jadval bilan qolardi.
    """


class OnboardingResponse(BaseModel):
    """Onboarding natijasi: o'lchangan daraja va SHAXSIY reja."""

    name: str
    goal_type: str = 'ielts'
    goal_days: int = 0
    target_level: str = 'B2'
    target_band: float
    daily_study_minutes: int
    estimated_band: float
    level: str
    level_evidence: dict[str, dict[str, int]] = Field(default_factory=dict)
    exam_date: str | None = Field(
        default=None, description="Imtihon sanasi (ISO). None -> belgilanmagan."
    )
    days_until_exam: int | None = Field(
        default=None, description="Imtihongacha qolgan kun (imtihon kuni = 1)."
    )
    sections: list[DiagnosticSectionResult]
    weak_skills: list[str]
    correct: int
    total: int
    percent: float
    plan: list[PlanDayOut] = Field(
        description="Imtihon sanasigacha cho'zilgan, bosqichlarga bo'lingan reja."
    )


class VocabularySentenceRequest(BaseModel):
    """Yangi so'z bilan tuzilgan gapni tekshirish."""

    word: str = Field(..., min_length=1, max_length=120)
    sentence: str = Field(..., min_length=3, max_length=2000)


class VocabularySentenceResponse(BaseModel):
    correct: bool
    feedback_uz: str
    improved_sentence: str


class VocabularyImageResponse(BaseModel):
    status: str = 'ready'
    score: float | None = None
    provider: str = "Yandex Images"
    url: str | None = None
    source_url: str | None = None
    author: str | None = None
    license: str | None = None


class DailyVocabularyExtend(BaseModel):
    day: dt.date
    count: Literal[5, 10] | None = None
    expected_total: int = Field(ge=0)


class DailyVocabularyReroll(BaseModel):
    day: dt.date


class DailyVocabularyComplete(BaseModel):
    day: dt.date
    typed_word: str = Field(min_length=1, max_length=120)
    typed_example: str = Field(default="", max_length=1500)
    sentence: str = Field(min_length=3, max_length=1500)
    heard: Literal[True]
