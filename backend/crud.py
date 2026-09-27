"""
CRUD — bazadagi amallar to'plami.

Routerlar to'g'ridan-to'g'ri SQL yozmasligi uchun butun mantiq shu yerda.
Bu qatlam "repository" vazifasini bajaradi: router biznes-mantiq va
HTTP bilan shug'ullanadi, bu yerda esa faqat ma'lumot.

DIQQAT (SQLAlchemy tuzog'i):
    JSON ustunlarni JOYIDA o'zgartirib bo'lmaydi —
        user.weak_areas.append("articles")   # ❌ baza buni sezmaydi
    Har doim yangi qiymat tayinlang:
        user.weak_areas = [*user.weak_areas, "articles"]   # ✅
"""

from __future__ import annotations

import datetime as dt
import logging
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from models import (
    Article,
    Conversation,
    Message,
    SkillStat,
    StudyPlanDay,
    TestAnswer,
    TestResult,
    User,
    Vocabulary,
    WritingSubmission,
)

logger = logging.getLogger(__name__)

# Qiyinlik zinapoyasi — moslashuvchan o'qitish uchun.
LEVEL_ORDER = ["A2", "B1", "B2", "C1"]

# Doniyorning zaif tomonlari (Step 3 talabiga ko'ra).
DEFAULT_WEAK_AREAS = [
    "speaking fluency",
    "complex sentence structures",
    "advanced vocabulary retention",
]

# =============================================================================
#  10 KUNLIK INTENSIV REJA
# =============================================================================
#  Mantiq: B1 poydevorini mustahkamlash -> murakkab tuzilmalar ->
#  ilg'or lug'at -> to'liq IELTS topshiriqlari.
STUDY_PLAN_TEMPLATE: list[dict[str, Any]] = [
    {
        "day_number": 1,
        "title": "Poydevor: zamonlar tizimi",
        "focus_skills": ["grammar", "sentence_structure"],
        "objectives": [
            "12 zamonni bir tizim sifatida ko'rish",
            "Present Simple vs Continuous farqini avtomatlashtirish",
            "Har bir zamonda 5 tadan gap tuzish",
        ],
        "ai_note": "Speaking'ga majburla: har javobda kamida bitta to'liq gap bo'lsin.",
    },
    {
        "day_number": 2,
        "title": "Poydevor: gap tuzilishi",
        "focus_skills": ["sentence_structure", "grammar"],
        "objectives": [
            "Sodda gapdan qo'shma gapga o'tish (and/but/because)",
            "Subject + Verb + Object tartibini mustahkamlash",
            "5 xil uzunlikdagi gaplar yozish",
        ],
        "ai_note": "Doniyor qisqa gaplarga moyil — uni uzaytirishga undash.",
    },
    {
        "day_number": 3,
        "title": "Poydevor: core lug'at",
        "focus_skills": ["vocabulary"],
        "objectives": [
            "Academic Word List'dan 20 ta so'z",
            "So'zlarni kontekstda ishlatish",
            "Synonymlar bilan almashtirish mashqi",
        ],
        "ai_note": "Yangi so'zlarni albatta vocabulary bankiga qo'shish.",
    },
    {
        "day_number": 4,
        "title": "Murakkab tuzilmalar: relative clauses",
        "focus_skills": ["sentence_structure", "grammar"],
        "objectives": [
            "who / which / that / whose ni to'g'ri qo'llash",
            "Defining vs non-defining farqi",
            "Har javobda bitta relative clause ishlatish",
        ],
        "ai_note": "Bu Doniyorning asosiy zaif tomoni — ko'p mashq qildirish.",
    },
    {
        "day_number": 5,
        "title": "Murakkab tuzilmalar: conditionals",
        "focus_skills": ["sentence_structure", "grammar"],
        "objectives": [
            "0/1/2/3-type conditionals",
            "Mixed conditionals asoslari",
            "Speaking'da 'If I were...' ni erkin ishlatish",
        ],
        "ai_note": "Band 7+ uchun conditional — majburiy element.",
    },
    {
        "day_number": 6,
        "title": "Murakkab tuzilmalar: passive & inversion",
        "focus_skills": ["sentence_structure", "writing"],
        "objectives": [
            "Passive voice'ni academic yozuvda qo'llash",
            "Inversion (Not only... but also)",
            "Cleft sentences (It is ... that ...)",
        ],
        "ai_note": "Bu tuzilmalar Writing Task 2'da ball ko'taradi.",
    },
    {
        "day_number": 7,
        "title": "Ilg'or lug'at: collocations",
        "focus_skills": ["vocabulary", "writing"],
        "objectives": [
            "30 ta academic collocation",
            "So'z birikmalarini tabiiy ishlatish",
            "Lug'atni takrorlash (SRS)",
        ],
        "ai_note": "Vocabulary bankidagi muddati kelgan so'zlarni takrorlash.",
    },
    {
        "day_number": 8,
        "title": "Ilg'or lug'at: paraphrasing",
        "focus_skills": ["vocabulary", "writing", "speaking"],
        "objectives": [
            "Bir fikrni 3 xil usulda aytish",
            "Lug'at boyligini ko'rsatish (lexical resource)",
            "Takrorlanishdan qochish",
        ],
        "ai_note": "Band 7+ uchun lexical resource — to'rt mezonning biri.",
    },
    {
        "day_number": 9,
        "title": "Integratsiya: Writing Task 2",
        "focus_skills": ["writing", "sentence_structure"],
        "objectives": [
            "To'liq essay tuzilishi (4 abzats)",
            "Cohesive devices'ni to'g'ri qo'llash",
            "40 daqiqada 250+ so'z yozish",
        ],
        "ai_note": "Doniyor yozgan essay'ni 4 mezon bo'yicha baholash.",
    },
    {
        "day_number": 10,
        "title": "Integratsiya: Speaking Parts 1-3",
        "focus_skills": ["speaking", "fluency"],
        "objectives": [
            "2 daqiqa uzluksiz gapirish (Part 2)",
            "Fluency'ni oshirish: to'xtamasdan gapirish",
            "Murakkab tuzilmalarni erkin qo'llash",
        ],
        "ai_note": "Asosiy maqsad — ravonlik. Xatolarni keyin tahlil qilish.",
    },
]

# Har bir ko'nikma uchun boshlang'ich holat.
DEFAULT_SKILLS = [
    "vocabulary",
    "grammar",
    "reading",
    "listening",
    "writing",
    "speaking",
    "sentence_structure",
    "fluency",
]


# =============================================================================
#  FOYDALANUVCHI
# =============================================================================


async def get_or_create_user(session: AsyncSession, name: str) -> User:
    """
    Foydalanuvchini topadi; bo'lmasa — yaratadi va boshlang'ich
    ma'lumotlar bilan to'ldiradi (10 kunlik reja, ko'nikma statistikasi).
    """
    result = await session.execute(select(User).where(User.name == name))
    user = result.scalar_one_or_none()

    if user is not None:
        return user

    logger.info("Yangi o'quvchi yaratilmoqda: %s", name)
    user = User(
        name=name,
        level=settings.student_level,  # .env: STUDENT_LEVEL (standart B1)
        target_band=7.0,
        estimated_band=5.5,
        weak_areas=list(DEFAULT_WEAK_AREAS),
        plan_started_at=dt.date.today(),  # 10 kunlik intensiv shu kundan
        plan_day=1,
        streak_days=0,
    )
    session.add(user)
    await session.flush()  # user.id kerak (quyidagi jadvallar uchun)

    # Ko'nikma statistikasi — barcha ko'nikmalar uchun nol yozuv.
    for skill in DEFAULT_SKILLS:
        session.add(
            SkillStat(
                user_id=user.id, skill=skill, current_difficulty=settings.student_level
            )
        )

    # 10 kunlik reja.
    for day in STUDY_PLAN_TEMPLATE:
        session.add(StudyPlanDay(user_id=user.id, **day))

    await session.commit()
    await session.refresh(user)
    logger.info("O'quvchi tayyor: %s (reja: %d kun)", user.name, len(STUDY_PLAN_TEMPLATE))
    return user


async def touch_activity(session: AsyncSession, user: User) -> None:
    """Oxirgi faollik vaqtini yangilaydi (streak hisoblash uchun asos)."""
    today = dt.date.today()
    last = user.last_active_at.date() if user.last_active_at else None

    if last == today:
        pass                                   # bugun allaqachon kirgan
    elif last == today - dt.timedelta(days=1):
        user.streak_days += 1                  # ketma-ket kun
    elif last is None:
        user.streak_days = 1
    else:
        user.streak_days = 1                   # uzilish — qaytadan

    user.last_active_at = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    await session.commit()


# =============================================================================
#  SUHBAT
# =============================================================================


async def get_or_create_conversation(
    session: AsyncSession,
    user: User,
    *,
    conversation_id: int | None = None,
    mode: str = "chat",
    title: str = "Yangi dars",
    passage_title: str | None = None,
    passage_text: str | None = None,
) -> Conversation:
    """
    Mavjud suhbatni oladi yoki yangisini yaratadi.

    `conversation_id` berilgan bo'lsa va u shu foydalanuvchiga tegishli
    bo'lsa — o'sha qaytariladi (boshqa birovning suhbatiga kirish yo'q).
    """
    if conversation_id is not None:
        result = await session.execute(
            select(Conversation).where(
                Conversation.id == conversation_id,
                Conversation.user_id == user.id,
            )
        )
        existing = result.scalar_one_or_none()
        if existing is not None:
            return existing
        logger.warning(
            "Suhbat topilmadi yoki ruxsat yo'q (id=%s) — yangisi yaratiladi.",
            conversation_id,
        )

    conversation = Conversation(
        user_id=user.id,
        mode=mode,
        title=title[:200],
        passage_title=passage_title,
        passage_text=passage_text,
    )
    session.add(conversation)
    await session.commit()
    await session.refresh(conversation)
    return conversation


async def add_message(
    session: AsyncSession,
    conversation: Conversation,
    *,
    role: str,
    content: str,
    has_test: bool = False,
    test_payload: dict[str, Any] | None = None,
    is_voice: bool = False,
    audio_path: str | None = None,
    transcript_confidence: float | None = None,
    detected_language: str | None = None,
) -> Message:
    """Suhbatga xabar qo'shadi va suhbat hisoblagichlarini yangilaydi."""
    message = Message(
        conversation_id=conversation.id,
        role=role,
        content=content,
        has_test=has_test,
        test_payload=test_payload,
        is_voice=is_voice,
        audio_path=audio_path,
        transcript_confidence=transcript_confidence,
        detected_language=detected_language,
    )
    session.add(message)

    conversation.message_count += 1
    conversation.last_active_at = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    # Birinchi xabardan sarlavha hosil qilamiz (UI'da ro'yxat uchun).
    if conversation.message_count == 1 and role == "user":
        conversation.title = content[:60].replace("\n", " ").strip() or "Yangi dars"

    await session.commit()
    await session.refresh(message)
    return message


async def get_history(
    session: AsyncSession, conversation_id: int, limit: int = 20
) -> list[dict[str, str]]:
    """
    Ollama'ga yuborish uchun oxirgi `limit` ta xabarni qaytaradi.

    MUHIM: bazadan ENG YANGI xabarlarni olamiz, lekin Ollama'ga
    XRONOLOGIK tartibda yuboramiz — shuning uchun `reversed()`.
    System xabarlari saqlanmaydi (har so'rovda qaytadan quriladi).
    """
    result = await session.execute(
        select(Message)
        .where(
            Message.conversation_id == conversation_id,
            Message.role.in_(["user", "assistant"]),
        )
        .order_by(Message.id.desc())
        .limit(limit)
    )
    messages = list(result.scalars().all())
    messages.reverse()

    history: list[dict[str, str]] = []
    for m in messages:
        # Assistant xabaridagi test JSON'ini tarixga QO'SHMAYMIZ —
        # u juda ko'p token yeydi va model o'zini takrorlashga moyil bo'ladi.
        content = m.content
        if m.has_test and m.test_payload:
            content = content or "(test berildi)"
        history.append({"role": m.role, "content": content})
    return history


async def list_conversations(
    session: AsyncSession, user_id: int, limit: int = 30
) -> list[Conversation]:
    """Foydalanuvchining suhbatlari (eng yangisi birinchi)."""
    result = await session.execute(
        select(Conversation)
        .where(Conversation.user_id == user_id)
        .order_by(Conversation.last_active_at.desc())
        .limit(limit)
    )
    return list(result.scalars().all())


async def get_conversation(
    session: AsyncSession, user_id: int, conversation_id: int
) -> Conversation | None:
    """Bitta suhbatni oladi (faqat egasi ko'ra oladi)."""
    result = await session.execute(
        select(Conversation).where(
            Conversation.id == conversation_id, Conversation.user_id == user_id
        )
    )
    return result.scalar_one_or_none()


async def get_conversation_messages(
    session: AsyncSession, conversation_id: int
) -> list[Message]:
    """
    Suhbatning barcha xabarlari (xronologik tartibda).

    Sahifa yangilanganda chat tarixini va berilgan testlarni tiklash uchun.
    """
    result = await session.execute(
        select(Message)
        .where(
            Message.conversation_id == conversation_id,
            Message.role.in_(["user", "assistant"]),
        )
        .order_by(Message.id.asc())
    )
    return list(result.scalars().all())


# =============================================================================
#  TEST NATIJALARI
# =============================================================================


def estimate_band(score_percent: float, difficulty: str) -> float:
    """
    Ball foizidan IELTS band taxmini.

    Bu QO'POL evristika, rasmiy konvertatsiya emas: band faqat to'liq
    mock imtihondan chiqadi. Maqsad — o'quvchiga taraqqiyotni ko'rsatish.
    """
    # Qiyinlik koeffitsienti: qiyinroq testda bir xil ball — yuqoriroq band.
    bonus = {"A2": -0.5, "B1": 0.0, "B2": 0.5, "C1": 1.0}.get(difficulty, 0.0)

    if score_percent >= 90:
        base = 7.5
    elif score_percent >= 80:
        base = 7.0
    elif score_percent >= 70:
        base = 6.5
    elif score_percent >= 60:
        base = 6.0
    elif score_percent >= 50:
        base = 5.5
    elif score_percent >= 35:
        base = 5.0
    else:
        base = 4.5

    # 0.5 qadam bilan chegaralaymiz (IELTS shkalasi).
    band = base + bonus
    return round(min(9.0, max(1.0, round(band * 2) / 2)), 1)


async def save_test_result(
    session: AsyncSession,
    user: User,
    *,
    payload: dict[str, Any],
    user_answers: dict[str, Any],
    conversation_id: int | None = None,
    duration_seconds: int | None = None,
) -> TestResult:
    """
    Test natijasini saqlaydi va statistikani yangilaydi.

    Args:
        payload:        Model bergan test JSON'i (savollar + to'g'ri javoblar).
        user_answers:   {question_id: foydalanuvchi javobi}
        conversation_id: Test qaysi suhbatda berilgan.
        duration_seconds: Sarflangan vaqt.

    Returns:
        Saqlangan TestResult (javoblar tahlili bilan).
    """
    questions: list[dict[str, Any]] = payload.get("questions", []) or []
    skill = str(payload.get("skill", "vocabulary"))[:20]
    difficulty = str(payload.get("difficulty", user.level))[:4]
    title = str(payload.get("title", "Test"))[:300]

    result = TestResult(
        user_id=user.id,
        conversation_id=conversation_id,
        title=title,
        skill=skill,
        difficulty=difficulty,
        total_questions=len(questions),
        duration_seconds=duration_seconds,
    )
    session.add(result)
    await session.flush()  # result.id kerak

    correct_count = 0
    for q in questions:
        qid = q.get("id")
        correct_answer = q.get("answer")
        given = user_answers.get(str(qid), user_answers.get(qid))

        is_correct = check_answer(q.get("kind", ""), given, correct_answer)
        if is_correct:
            correct_count += 1

        session.add(
            TestAnswer(
                test_result_id=result.id,
                question_id=int(qid) if str(qid).isdigit() else 0,
                kind=str(q.get("kind", ""))[:20],
                prompt=str(q.get("prompt", ""))[:2000],
                user_answer=given,
                correct_answer=correct_answer,
                is_correct=is_correct,
                explanation_uz=q.get("explanation_uz"),
                error_category=None if is_correct else classify_error(q),
            )
        )

    # --- Yakuniy hisob-kitob ---
    result.correct_count = correct_count
    result.score_percent = round(
        correct_count / len(questions) * 100, 1
    ) if questions else 0.0
    result.band_estimate = estimate_band(result.score_percent, difficulty)

    # --- Ko'nikma statistikasini yangilash ---
    await _update_skill_stats(
        session,
        user_id=user.id,
        skill=skill,
        correct=correct_count,
        total=len(questions),
    )

    # --- Umumiy band taxminini yangilash (oxirgi 10 test o'rtachasi) ---
    await _refresh_estimated_band(session, user)
    await session.commit()
    await session.refresh(result)
    return result


def _normalize(value: Any) -> str:
    """Javobni solishtirish uchun normallashtiradi."""
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, dict):
        # drag_drop: {"i1": "t2"} -> tartibdan qat'i nazar solishtiramiz.
        return "|".join(f"{k}={value[k]}" for k in sorted(value))
    if isinstance(value, (list, tuple)):
        return "|".join(str(v) for v in value)
    return str(value).strip().lower()


# --- True / False / Not Given kanonizatsiyasi (IELTS Reading) ---
# Model va o'quvchi bir xil holatni har xil yozadi: "NG", "N/G",
# "not-given", "Not Given", "no information", "berilmagan". Ularni
# solishtirishdan oldin BITTA ko'rinishga keltirmasak, to'g'ri javob
# "xato" deb baholanardi.
#
# Apostrof turlari ham tushiriladi: "to'g'ri" / "toʻgʻri" / "to'g'ri".
_TFNG_DROP = str.maketrans("", "", " \t\n\r/_-'’ʻ")

_TFNG_NOT_GIVEN = frozenset(
    {"ng", "ni", "notgiven", "noinformation", "noinfo", "berilmagan"}
)
_TFNG_TRUE = frozenset({"true", "t", "yes", "y", "correct", "togri"})
_TFNG_FALSE = frozenset({"false", "f", "no", "n", "incorrect", "notogri"})


def _canonical_tfng(value: Any) -> str:
    """
    True/False/Not Given javobini uchta holatdan biriga keltiradi.

    Noma'lum qiymat O'ZGARTIRILMASDAN qaytariladi — noto'g'ri
    normallashtirish to'g'ri javobni "xato" qilib ko'rsatishi mumkin,
    bu esa o'quvchini chalg'itadi (noto'g'ri qoidadan ko'ra xavfliroq).

    DIQQAT: "ng" tekshiruvi "n" dan OLDIN turadi — aks holda "no" ham,
    "ng" ham bir xil ko'rinishga tushib qolardi.
    """
    compact = _normalize(value).translate(_TFNG_DROP)
    if compact in _TFNG_NOT_GIVEN:
        return "not given"
    if compact in _TFNG_TRUE:
        return "true"
    if compact in _TFNG_FALSE:
        return "false"
    return _normalize(value)


def check_answer(kind: str, given: Any, expected: Any) -> bool:
    """
    Foydalanuvchi javobini to'g'ri javob bilan solishtiradi.

    Har bir savol turi o'z qoidalariga ega:
      - drag_drop / matching_headings : lug'at sifatida (tartib muhim emas)
      - fill_blank      : bo'sh joy va katta-kichik harfga e'tibor bermaydi
      - short_answer    : kalit so'zlar yetarli bo'lsa — to'g'ri
      - true_false_not_given : uch holatga keltirib solishtiradi

    DIQQAT: bu funksiyaning `frontend/app.js` dagi `checkAnswer` bilan
    AYNAN bir xil qoidalari bo'lishi shart. Bittasi o'zgarsa — ikkinchisi
    ham o'zgarishi kerak, aks holda ekrandagi ball bilan bazadagi ball
    bir-biridan farq qiladi.
    """
    if given is None:
        return False

    if kind in ("drag_drop", "matching_headings"):
        return _normalize(given) == _normalize(expected)

    if kind == "true_false_not_given":
        return _canonical_tfng(given) == _canonical_tfng(expected)

    if kind == "short_answer":
        # Kutilgan javob ro'yxat yoki "|" bilan ajratilgan bo'lishi mumkin.
        keywords = (
            expected
            if isinstance(expected, (list, tuple))
            else str(expected).split("|")
        )
        text = _normalize(given)
        # Kalit so'zlarning kamida 60%i topilsa — to'g'ri.
        hits = sum(1 for kw in keywords if _normalize(kw) in text)
        return hits / max(1, len(keywords)) >= 0.6

    # multiple_choice | fill_blank | true_false
    return _normalize(given) == _normalize(expected)


def classify_error(question: dict[str, Any]) -> str | None:
    """
    Xato toifasini aniqlaydi (tahlil uchun).

    Model `error_category` bersa — o'shani ishlatamiz, aks holda
    savol turidan taxmin qilamiz.
    """
    explicit = question.get("error_category")
    if explicit:
        return str(explicit)[:30]

    kind = question.get("kind", "")
    prompt = str(question.get("prompt", "")).lower()

    if kind == "fill_blank":
        if any(w in prompt for w in ("___ (", "verb", "tense")):
            return "tense"
        return "grammar"
    if kind == "drag_drop":
        return "vocabulary"
    if kind == "multiple_choice":
        if any(w in prompt for w in ("preposition", " in ", " on ", " at ")):
            return "preposition"
        if any(w in prompt for w in ("article", " a ", " an ", " the ")):
            return "article"
        return "grammar"
    return None


async def _update_skill_stats(
    session: AsyncSession, *, user_id: int, skill: str, correct: int, total: int
) -> None:
    """
    Ko'nikma statistikasini yangilaydi va qiyinlikni moslashtiradi.

    Moslashuvchan qoida:
      - Ketma-ket 3 marta 85%+ natija -> qiyinlik oshadi (B1 -> B2)
      - 50% dan past natija             -> qiyinlik tushadi (B2 -> B1)
    """
    if total == 0:
        return

    result = await session.execute(
        select(SkillStat).where(SkillStat.user_id == user_id, SkillStat.skill == skill)
    )
    stat = result.scalar_one_or_none()
    if stat is None:
        stat = SkillStat(user_id=user_id, skill=skill, current_difficulty="B1")
        session.add(stat)
        await session.flush()

    stat.attempts += total
    stat.correct += correct
    stat.accuracy = round(stat.correct / stat.attempts * 100, 1)
    stat.last_practiced_at = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)

    session_accuracy = correct / total

    if session_accuracy >= 0.85:
        stat.streak += 1
        if stat.streak >= 3:
            stat.current_difficulty = _shift_level(stat.current_difficulty, +1)
            stat.streak = 0  # yangi darajada qaytadan hisoblaymiz
    elif session_accuracy < 0.5:
        stat.streak = 0
        stat.current_difficulty = _shift_level(stat.current_difficulty, -1)
    else:
        stat.streak = 0


def _shift_level(level: str, delta: int) -> str:
    """Qiyinlik darajasini bir qadam siljitadi (chegaralar ichida)."""
    try:
        index = LEVEL_ORDER.index(level)
    except ValueError:
        index = LEVEL_ORDER.index("B1")
    new_index = min(len(LEVEL_ORDER) - 1, max(0, index + delta))
    return LEVEL_ORDER[new_index]


async def _refresh_estimated_band(session: AsyncSession, user: User) -> None:
    """Oxirgi 10 ta testning o'rtacha band taxminidan umumiy bahoni yangilaydi."""
    result = await session.execute(
        select(TestResult.band_estimate)
        .where(TestResult.user_id == user.id, TestResult.band_estimate.is_not(None))
        .order_by(TestResult.id.desc())
        .limit(10)
    )
    bands = [b for b in result.scalars().all() if b is not None]
    if bands:
        user.estimated_band = round(sum(bands) / len(bands), 1)


async def get_recent_tests(
    session: AsyncSession, user_id: int, limit: int = 20
) -> list[TestResult]:
    """Oxirgi testlar (tahlil sahifasi uchun)."""
    result = await session.execute(
        select(TestResult)
        .where(TestResult.user_id == user_id)
        .order_by(TestResult.id.desc())
        .limit(limit)
    )
    return list(result.scalars().all())


async def get_mistakes(
    session: AsyncSession, user_id: int, limit: int = 30
) -> list[TestAnswer]:
    """
    Xatolar jurnali — noto'g'ri javob berilgan savollar.

    `TestAnswer` -> `TestResult` -> `User` zanjiri orqali filtrlaymiz.
    """
    result = await session.execute(
        select(TestAnswer)
        .join(TestResult, TestAnswer.test_result_id == TestResult.id)
        .where(TestResult.user_id == user_id, TestAnswer.is_correct.is_(False))
        .order_by(TestAnswer.id.desc())
        .limit(limit)
    )
    return list(result.scalars().all())


# =============================================================================
#  ZAIF TOMONLAR TAHLILI
# =============================================================================


async def get_weak_areas(
    session: AsyncSession, user_id: int, *, threshold: float = 75.0, limit: int = 4
) -> list[str]:
    """
    Zaif ko'nikmalarni aniqlaydi.

    Ikki manbadan birlashtiradi:
      1. Foydalanuvchi o'zi aytgan zaif tomonlar (`user.weak_areas`)
      2. Statistikadan chiqqan past natijalar (`skill_stats.accuracy`)

    Natija AI prompt'iga tushadi va mashqlar shunga moslashadi.
    """
    result = await session.execute(
        select(SkillStat)
        .where(SkillStat.user_id == user_id, SkillStat.attempts >= 3)
        .order_by(SkillStat.accuracy.asc())
        .limit(limit)
    )
    measured = [s.skill for s in result.scalars().all() if s.accuracy < threshold]

    # O'lchangan natijalar birinchi, keyin o'zi aytganlari (takrorlanmasin).
    combined: list[str] = []
    for area in [*measured, *DEFAULT_WEAK_AREAS]:
        if area not in combined:
            combined.append(area)

    return combined[:limit]


async def get_skill_overview(session: AsyncSession, user_id: int) -> list[dict[str, Any]]:
    """Barcha ko'nikmalar bo'yicha jadval (UI'dagi progress sahifasi uchun)."""
    result = await session.execute(
        select(SkillStat)
        .where(SkillStat.user_id == user_id)
        .order_by(SkillStat.accuracy.asc())
    )
    return [
        {
            "skill": s.skill,
            "accuracy": s.accuracy,
            "attempts": s.attempts,
            "correct": s.correct,
            "difficulty": s.current_difficulty,
            "last_practiced_at": s.last_practiced_at.isoformat() if s.last_practiced_at else None,
        }
        for s in result.scalars().all()
    ]


async def get_progress_summary(session: AsyncSession, user: User) -> dict[str, Any]:
    """Umumiy taraqqiyot ko'rsatkichlari (dashboard uchun)."""
    tests_count = await session.scalar(
        select(func.count(TestResult.id)).where(TestResult.user_id == user.id)
    )
    avg_score = await session.scalar(
        select(func.avg(TestResult.score_percent)).where(TestResult.user_id == user.id)
    )
    vocab_count = await session.scalar(
        select(func.count(Vocabulary.id)).where(Vocabulary.user_id == user.id)
    )
    mastered = await session.scalar(
        select(func.count(Vocabulary.id)).where(
            Vocabulary.user_id == user.id, Vocabulary.status == "mastered"
        )
    )
    due_today = await session.scalar(
        select(func.count(Vocabulary.id)).where(
            Vocabulary.user_id == user.id, Vocabulary.due_at <= dt.date.today()
        )
    )
    messages_count = await session.scalar(
        select(func.count(Message.id))
        .join(Conversation, Message.conversation_id == Conversation.id)
        .where(Conversation.user_id == user.id)
    )

    return {
        "student_name": user.name,
        "level": user.level,
        "target_band": user.target_band,
        "estimated_band": user.estimated_band,
        "plan_day": user.plan_day,
        "plan_total_days": len(STUDY_PLAN_TEMPLATE),
        "streak_days": user.streak_days,
        "total_study_minutes": user.total_study_minutes,
        "tests_taken": tests_count or 0,
        "average_score": round(avg_score, 1) if avg_score else 0.0,
        "vocabulary_total": vocab_count or 0,
        "vocabulary_mastered": mastered or 0,
        "vocabulary_due_today": due_today or 0,
        "messages_exchanged": messages_count or 0,
        "weak_areas": await get_weak_areas(session, user.id),
    }


# =============================================================================
#  LUG'AT BANKI + SRS
# =============================================================================


async def upsert_vocabulary(
    session: AsyncSession,
    user_id: int,
    *,
    word: str,
    definition_en: str | None = None,
    translation_uz: str | None = None,
    example_en: str | None = None,
    phonetic: str | None = None,
    part_of_speech: str | None = None,
    topic: str | None = None,
    source: str = "chat",
) -> tuple[Vocabulary, bool]:
    """
    So'zni lug'at bankiga qo'shadi yoki mavjudini yangilaydi.

    Returns:
        (Vocabulary, created) — created=True bo'lsa yangi qo'shildi.
    """
    normalized = word.strip().lower()
    result = await session.execute(
        select(Vocabulary).where(
            Vocabulary.user_id == user_id, Vocabulary.word == normalized
        )
    )
    card = result.scalar_one_or_none()

    if card is not None:
        # Mavjud yozuvni to'ldiramiz (bo'sh maydonlar uchungina).
        if definition_en and not card.definition_en:
            card.definition_en = definition_en
        if translation_uz and not card.translation_uz:
            card.translation_uz = translation_uz
        if example_en and not card.example_en:
            card.example_en = example_en
        await session.commit()
        await session.refresh(card)
        return card, False

    card = Vocabulary(
        user_id=user_id,
        word=normalized,
        definition_en=definition_en,
        translation_uz=translation_uz,
        example_en=example_en,
        phonetic=phonetic,
        part_of_speech=part_of_speech,
        topic=topic,
        source=source,
        status="new",
        ease=2.5,
        interval_days=0,
        repetitions=0,
        due_at=dt.date.today(),  # yangi so'z darhol takrorlashga tayyor
    )
    session.add(card)
    await session.commit()
    await session.refresh(card)
    return card, True


def schedule_next_review(card: Vocabulary, quality: int) -> None:
    """
    SM-2 algoritmining yengillashtirilgan varianti.

    Args:
        quality: 0..5 —
            0-2 = bilmadi (qaytadan o'rganish)
            3   = qiyinchilik bilan esladi
            4   = esladi
            5   = oson esladi
    """
    quality = max(0, min(5, quality))

    if quality < 3:
        # Bilmadi — boshidan boshlaymiz, ertaga qayta so'raymiz.
        card.repetitions = 0
        card.interval_days = 1
        card.status = "learning"
    else:
        if card.repetitions == 0:
            interval = 1
        elif card.repetitions == 1:
            interval = 3
        else:
            interval = max(1, round(card.interval_days * card.ease))
        card.repetitions += 1
        card.interval_days = min(interval, 180)  # 6 oydan oshmasin
        # 21+ kun interval — amalda o'zlashtirilgan hisoblanadi.
        card.status = "mastered" if card.interval_days >= 21 else "reviewing"

    # Qiyinlik koeffitsienti (SM-2 formulasi).
    card.ease = max(1.3, card.ease + (0.1 - (5 - quality) * 0.08))
    card.due_at = dt.date.today() + dt.timedelta(days=card.interval_days)


async def review_vocabulary(
    session: AsyncSession, user_id: int, card_id: int, quality: int
) -> Vocabulary | None:
    """So'zni takrorlash natijasini qayd etadi va keyingi sanani belgilaydi."""
    result = await session.execute(
        select(Vocabulary).where(Vocabulary.id == card_id, Vocabulary.user_id == user_id)
    )
    card = result.scalar_one_or_none()
    if card is None:
        return None

    card.times_seen += 1
    if quality >= 3:
        card.times_correct += 1

    schedule_next_review(card, quality)
    await session.commit()
    await session.refresh(card)
    return card


async def get_due_vocabulary(
    session: AsyncSession, user_id: int, limit: int = 20
) -> list[Vocabulary]:
    """Bugun takrorlash kerak bo'lgan so'zlar."""
    result = await session.execute(
        select(Vocabulary)
        .where(Vocabulary.user_id == user_id, Vocabulary.due_at <= dt.date.today())
        .order_by(Vocabulary.due_at.asc(), Vocabulary.times_seen.asc())
        .limit(limit)
    )
    return list(result.scalars().all())


async def get_vocabulary(
    session: AsyncSession, user_id: int, limit: int = 200
) -> list[Vocabulary]:
    """Butun lug'at banki."""
    result = await session.execute(
        select(Vocabulary)
        .where(Vocabulary.user_id == user_id)
        .order_by(Vocabulary.created_at.desc())
        .limit(limit)
    )
    return list(result.scalars().all())


# =============================================================================
#  10 KUNLIK REJA
# =============================================================================


async def get_plan(session: AsyncSession, user_id: int) -> list[StudyPlanDay]:
    """Butun reja (1..10 kun)."""
    result = await session.execute(
        select(StudyPlanDay)
        .where(StudyPlanDay.user_id == user_id)
        .order_by(StudyPlanDay.day_number.asc())
    )
    return list(result.scalars().all())


async def get_current_plan_day(
    session: AsyncSession, user_id: int
) -> StudyPlanDay | None:
    """Joriy kun rejasi (birinchi tugallanmagan kun)."""
    result = await session.execute(
        select(StudyPlanDay)
        .where(StudyPlanDay.user_id == user_id, StudyPlanDay.is_completed.is_(False))
        .order_by(StudyPlanDay.day_number.asc())
        .limit(1)
    )
    return result.scalar_one_or_none()


async def complete_plan_day(
    session: AsyncSession, user: User, day_number: int, notes: str | None = None
) -> StudyPlanDay | None:
    """Kunni tugallangan deb belgilaydi va keyingi kunga o'tadi."""
    result = await session.execute(
        select(StudyPlanDay).where(
            StudyPlanDay.user_id == user.id, StudyPlanDay.day_number == day_number
        )
    )
    day = result.scalar_one_or_none()
    if day is None:
        return None

    day.is_completed = True
    day.completed_at = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    if notes:
        day.notes = notes

    # Keyingi tugallanmagan kunni joriy qilamiz.
    next_day = await session.execute(
        select(StudyPlanDay)
        .where(StudyPlanDay.user_id == user.id, StudyPlanDay.is_completed.is_(False))
        .order_by(StudyPlanDay.day_number.asc())
        .limit(1)
    )
    upcoming = next_day.scalar_one_or_none()
    user.plan_day = upcoming.day_number if upcoming else day_number

    await session.commit()
    await session.refresh(day)
    return day


# =============================================================================
#  AI UCHUN KONTEKST
# =============================================================================


async def build_learning_context(session: AsyncSession, user: User) -> dict[str, Any]:
    """
    System prompt'ga qo'shiladigan dinamik ma'lumotlarni yig'adi.

    Bu — "repetitor xotirasi": har suhbatda AI Doniyorning hozirgi holatini
    bilib boshlaydi. Usiz har dars noldan boshlanardi.
    """
    plan_day = await get_current_plan_day(session, user.id)
    weak_areas = await get_weak_areas(session, user.id)
    skill_overview = await get_skill_overview(session, user.id)
    due_words = await get_due_vocabulary(session, user.id, limit=5)
    recent_tests = await get_recent_tests(session, user.id, limit=3)

    # Faqat o'lchangan ko'nikmalar (attempts > 0) haqida gapiramiz.
    measured = [s for s in skill_overview if s["attempts"] > 0]

    return {
        "weak_areas": weak_areas,
        "level": _dominant_difficulty(skill_overview) or user.level,
        "plan_day": plan_day.day_number if plan_day else user.plan_day,
        "plan_title": plan_day.title if plan_day else None,
        "plan_objectives": plan_day.objectives if plan_day else [],
        "plan_note": plan_day.ai_note if plan_day else None,
        "plan_total_days": len(STUDY_PLAN_TEMPLATE),
        "streak_days": user.streak_days,
        "estimated_band": user.estimated_band,
        "target_band": user.target_band,
        "skill_accuracy": {
            s["skill"]: s["accuracy"] for s in measured if s["accuracy"] > 0
        },
        "due_vocabulary": [w.word for w in due_words],
        "recent_test_summary": [
            f"{t.skill} {t.difficulty}: {t.correct_count}/{t.total_questions} "
            f"({t.score_percent}%)"
            for t in recent_tests
        ],
    }


def _dominant_difficulty(skill_overview: list[dict[str, Any]]) -> str | None:
    """Eng ko'p mashq qilingan ko'nikmaning joriy qiyinligi."""
    practiced = [s for s in skill_overview if s["attempts"] > 0]
    if not practiced:
        return None
    return practiced[0]["difficulty"]


# =============================================================================
#  KONTENT — maqolalar (Phase 2.4)
# =============================================================================
#  Scraper yuklagan matnlar shu yerda saqlanadi va qayta ishlatiladi.
#  `url` — tabiiy kalit: bir xil maqola ikki marta yozilmaydi.

# So'z soni -> qiyinlik chegaralari. ATAYLAB qo'pol: haqiqiy qiyinlik so'z
# boyligi va gap tuzilishiga bog'liq, uzunlikka emas. Lekin saqlash paytida
# hech bo'lmaganda guruhlash kerak — keyin model aniqroq baho beradi.
_DIFFICULTY_BY_WORDS = ((250, "A2"), (500, "B1"), (900, "B2"))


def estimate_article_difficulty(word_count: int) -> str:
    """So'z sonidan taxminiy qiyinlik darajasi."""
    for limit, level in _DIFFICULTY_BY_WORDS:
        if word_count < limit:
            return level
    return "C1"


async def get_article_by_url(session: AsyncSession, url: str) -> Article | None:
    """URL bo'yicha maqolani topadi (kesh tekshiruvi)."""
    result = await session.execute(select(Article).where(Article.url == url))
    return result.scalar_one_or_none()


async def save_article(
    session: AsyncSession,
    *,
    url: str,
    title: str,
    body: str,
    source: str,
    extractor: str,
    word_count: int,
    difficulty: str | None = None,
) -> Article:
    """
    Maqolani saqlaydi yoki mavjudini yangilaydi (upsert).

    Nega upsert? Saytdagi maqola tahrirlanishi mumkin, va qayta
    yuklaganimizda dublikat yozuv paydo bo'lmasligi kerak — `url` unique.
    """
    article = await get_article_by_url(session, url)
    level = difficulty or estimate_article_difficulty(word_count)

    if article is None:
        article = Article(
            url=url,
            title=title,
            body=body,
            source=source,
            extractor=extractor,
            word_count=word_count,
            difficulty=level,
        )
        session.add(article)
    else:
        article.title = title
        article.body = body
        article.source = source
        article.extractor = extractor
        article.word_count = word_count
        article.difficulty = level
        # Qayta yuklandi — vaqtni yangilaymiz. Naive datetime: modeldagi
        # `fetched_at` timezone'siz (qolgan jadval bilan bir xil uslub).
        article.fetched_at = dt.datetime.now()

    await session.commit()
    await session.refresh(article)
    logger.info(
        "Maqola saqlandi: #%s %s (%s so'z, %s, %s)",
        article.id,
        url,
        word_count,
        level,
        extractor,
    )
    return article


async def list_articles(session: AsyncSession, limit: int = 50) -> list[Article]:
    """Eng yangi maqolalar ro'yxati."""
    result = await session.execute(
        select(Article).order_by(Article.fetched_at.desc()).limit(limit)
    )
    return list(result.scalars().all())


async def get_random_article(
    session: AsyncSession,
    *,
    difficulty: str | None = None,
) -> Article | None:
    """
    Keshdagi tasodifiy maqola.

    URL berilmaganda ishlatiladi — shunda mashq tarmoqqa chiqmasdan
    ham tuziladi.
    """
    stmt = select(Article)
    if difficulty:
        stmt = stmt.where(Article.difficulty == difficulty)
    # `func.random()` — SQLite'ning RANDOM(). Katta jadvalda sekin, lekin
    # bu yerda o'nlab yozuv bor.
    result = await session.execute(stmt.order_by(func.random()).limit(1))
    return result.scalar_one_or_none()


# =============================================================================
#  KONTENT — yozma ishlar (Phase 2.4)
# =============================================================================


async def save_writing_submission(
    session: AsyncSession,
    *,
    user_id: int,
    body: str,
    task_type: str = "task2",
    prompt: str = "",
    band_estimate: float | None = None,
    feedback_uz: str | None = None,
) -> WritingSubmission:
    """
    Yozma ishni saqlaydi.

    `word_count` bu yerda hisoblanadi — chaqiruvchi uni yuborishi shart
    emas, va ikki joyda hisoblansa ular ajralib ketardi.
    """
    submission = WritingSubmission(
        user_id=user_id,
        task_type=task_type,
        prompt=prompt,
        body=body,
        word_count=len(body.split()),
        band_estimate=band_estimate,
        feedback_uz=feedback_uz,
    )
    session.add(submission)
    await session.commit()
    await session.refresh(submission)
    logger.info(
        "Yozma ish saqlandi: #%s %s (%s so'z)",
        submission.id,
        task_type,
        submission.word_count,
    )
    return submission
