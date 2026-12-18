"""
/api/progress — taraqqiyot, tahlil, lug'at va reja.

Bu router "o'qituvchi xotirasi"ning ko'rinadigan qismi: Doniyor nima
o'rganganini, qayerda xato qilayotganini va keyin nima qilishini ko'rsatadi.
AI esa shu ma'lumotlardan mashqlarni moslashtirish uchun foydalanadi.
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from crud import (
    build_learning_context,
    complete_plan_day,
    get_conversation,
    get_conversation_messages,
    get_current_plan_day,
    get_due_vocabulary,
    get_mistakes,
    get_plan,
    get_progress_summary,
    get_recent_tests,
    get_skill_overview,
    get_vocabulary,
    get_weak_areas,
    list_conversations,
    review_vocabulary,
    save_test_result,
    touch_activity,
    upsert_vocabulary,
)
from config import settings
from database import get_session
from deps import get_current_user
from services import photo_words as photo_words_service
from services.ai_rate_limit import throttle_ai
from models import User, Vocabulary
from crud import schedule_next_review
from schemas import DailyVocabularyComplete, DailyVocabularyExtend, DailyVocabularyReroll, VocabularySentenceRequest
from services.offline_replay import claim
from services.daily_vocabulary import assignments, lesson_day, prepare_daily, user_lock, GOAL, daily_plan, DailyVocabularyUnavailable
from schemas import (
    LearningStatistics,
    ConversationOut,
    MistakeOut,
    PlanDayOut,
    ProgressSummary,
    SaveTestRequest,
    SkillStatOut,
    TestResultOut,
    PhotoWordsOut,
    PhotoWordsRequest,
    PhotoWordsStatus,
    VocabularyCard,
    VocabularyCreate,
    VocabularyReview,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/progress", tags=["progress"])


@router.get('/statistics', response_model=LearningStatistics, summary='O‘rganish statistikasi va o‘sish tahlili')
async def statistics(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    from services.statistics import learning_statistics
    return await learning_statistics(session, user)


def _serialize_vocab(card: Vocabulary) -> VocabularyCard:
    """ORM obyektini API sxemasiga o'giradi."""
    return VocabularyCard(
        id=card.id,
        word=card.word,
        level=card.level,
        definition_en=card.definition_en,
        translation_uz=card.translation_uz,
        example_en=card.example_en,
        phonetic=card.phonetic,
        part_of_speech=card.part_of_speech,
        topic=card.topic,
        status=card.status,
        times_seen=card.times_seen,
        times_correct=card.times_correct,
        due_at=card.due_at.isoformat(),
        accuracy=card.accuracy,
    )


# =============================================================================
#  UMUMIY KO'RSATKICHLAR
# =============================================================================


@router.get("/summary", response_model=ProgressSummary, summary="Umumiy taraqqiyot")
async def summary(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> ProgressSummary:
    """Dashboard uchun barcha asosiy raqamlar."""
    await touch_activity(session, user)
    data = await get_progress_summary(session, user)
    return ProgressSummary(**data)


@router.get("/skills", response_model=list[SkillStatOut], summary="Ko'nikmalar bo'yicha natija")
async def skills(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[SkillStatOut]:
    """Har bir ko'nikma bo'yicha aniqlik foizi (eng zaifi birinchi)."""
    rows = await get_skill_overview(session, user.id)
    return [SkillStatOut(**r) for r in rows]


@router.get("/weak-areas", response_model=list[str], summary="Zaif tomonlar")
async def weak_areas(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[str]:
    """
    Zaif ko'nikmalar ro'yxati.

    Ikkisini birlashtiradi: o'lchangan past natijalar + Doniyor o'zi
    aytgan zaif tomonlar (speaking fluency, complex sentences, vocab).
    """
    return await get_weak_areas(session, user.id)


@router.get("/context", summary="AI uchun to'liq kontekst")
async def learning_context(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    """
    System prompt'ga tushadigan dinamik ma'lumot (debug uchun ochiq).
    Bu yerni ko'rib, AI aslida nimalarni "bilishini" tekshirish mumkin.
    """
    return await build_learning_context(session, user)


# =============================================================================
#  TEST NATIJALARI VA XATOLAR
# =============================================================================


@router.get("/tests", response_model=list[TestResultOut], summary="Oxirgi testlar")
async def recent_tests(
    limit: int = Query(20, ge=1, le=100),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[TestResultOut]:
    """Testlar tarixi (eng yangisi birinchi)."""
    tests = await get_recent_tests(session, user.id, limit=limit)
    return [
        TestResultOut(
            id=t.id,
            title=t.title,
            skill=t.skill,
            difficulty=t.difficulty,
            total_questions=t.total_questions,
            correct_count=t.correct_count,
            score_percent=t.score_percent,
            band_estimate=t.band_estimate,
            created_at=t.created_at.isoformat(),
        )
        for t in tests
    ]


@router.post("/tests", summary="Test natijasini saqlash")
async def submit_test(
    body: SaveTestRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    """
    Frontend'dan test natijasini saqlaydi.

    Bu yerda javoblar TEKSHIRILMAYDI — to'g'ri javoblar modelning
    JSON'ida keladi. Backend ularni solishtiradi, xato toifasini
    aniqlaydi va ko'nikma statistikasini yangilaydi.
    """
    result = await save_test_result(
        session,
        user,
        payload=body.payload,
        user_answers=body.user_answers,
        conversation_id=body.conversation_id,
        duration_seconds=body.duration_seconds,
    )

    return {
        "test_id": result.id,
        "correct": result.correct_count,
        "total": result.total_questions,
        "score_percent": result.score_percent,
        "band_estimate": result.band_estimate,
        "message": _feedback_message(result.score_percent),
    }


def _feedback_message(score: float) -> str:
    """Natijaga qarab qisqa o'zbekcha izoh."""
    if score >= 90:
        return "Ajoyib natija! Bu darajani ushlab turing."
    if score >= 75:
        return "Yaxshi! Bir-ikki nuqtani mustahkamlash kifoya."
    if score >= 50:
        return "O'rtacha. Xatolarni ko'rib chiqib, qayta mashq qilamiz."
    return "Qiyin bo'ldi. Poydevorga qaytamiz — bu normal, tushkunlikka tushmang."


@router.get("/mistakes", response_model=list[MistakeOut], summary="Xatolar jurnali")
async def mistakes(
    limit: int = Query(30, ge=1, le=200),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[MistakeOut]:
    """
    Noto'g'ri javob berilgan savollar.

    AI har dars boshida shu ro'yxatga qarab takrorlash mashqlarini tuzadi.
    """
    rows = await get_mistakes(session, user.id, limit=limit)
    return [
        MistakeOut(
            question_id=a.question_id,
            kind=a.kind,
            prompt=a.prompt,
            user_answer=a.user_answer,
            correct_answer=a.correct_answer,
            explanation_uz=a.explanation_uz,
            error_category=a.error_category,
        )
        for a in rows
    ]


# =============================================================================
#  LUG'AT BANKI (SRS)
# =============================================================================


def _daily_payload(rows, day, planned_goal=GOAL):
    return {"day": day.isoformat(), "goal": max(planned_goal, len(rows)), "planned_goal": planned_goal,
            "completed": sum(row.completed for row, _ in rows),
            "cards": [_serialize_vocab(card) for row, card in rows if not row.completed]}


@router.post("/vocabulary/daily", summary="Rejaga mos kunlik so'zlar")
async def daily_vocabulary(
    user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session),
):
    from sqlalchemy.exc import IntegrityError
    async with user_lock(user.id):
        day = lesson_day()
        goal, _ = await daily_plan(session, user)
        try:
            rows = await prepare_daily(session, user, day)
        except IntegrityError:
            # Another worker may have created the same assignments concurrently.
            user_id = user.id
            await session.rollback()
            rows = await assignments(session, user_id, day)
            if len(rows) < goal:
                raise HTTPException(409, "Kunlik dars tayyorlanmoqda. Qayta urinib ko‘ring.")
        except DailyVocabularyUnavailable as exc:
            await session.rollback()
            raise HTTPException(503, str(exc)) from exc
        return _daily_payload(rows, day, goal)


@router.post('/vocabulary/daily/extend', summary='Yana 5, 10 yoki rejadagi miqdorcha so‘z qo‘shish')
async def daily_extend(body: DailyVocabularyExtend, user: User = Depends(get_current_user),
                       session: AsyncSession = Depends(get_session)):
    from sqlalchemy.exc import IntegrityError
    async with user_lock(user.id):
        day = lesson_day()
        if body.day != day:
            raise HTTPException(409, 'Yangi kun boshlandi. Kunlik darsni yangilang.')
        goal, _ = await daily_plan(session, user)
        rows = await assignments(session, user.id, day)
        target = body.expected_total + (body.count if body.count is not None else goal)
        # Replaying a completed request cannot append another batch.
        if len(rows) >= target:
            return _daily_payload(rows, day, goal)
        if len(rows) != body.expected_total or len(rows) < goal:
            raise HTTPException(409, 'Kunlik ro‘yxat o‘zgardi. Holatni yangilab, qayta urinib ko‘ring.')
        user_id = user.id
        try:
            rows = await prepare_daily(session, user, day, target=target, new_only=True)
        except DailyVocabularyUnavailable as exc:
            await session.rollback()
            raise HTTPException(503, str(exc)) from exc
        except IntegrityError as exc:
            await session.rollback()
            rows = await assignments(session, user_id, day)
            if len(rows) < target:
                raise HTTPException(409, 'Qo‘shimcha dars tayyorlanmoqda. Holatni yangilang.') from exc
        return _daily_payload(rows, day, goal)


@router.post('/vocabulary/daily/{card_id}/reroll', summary='Istalmagan kunlik so‘zni almashtirish')
async def daily_reroll(card_id: int, body: DailyVocabularyReroll,
                       user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)):
    async with user_lock(user.id):
        if body.day != lesson_day():
            raise HTTPException(409, 'Yangi kun boshlandi. Kunlik darsni yangilang.')
        goal, _ = await daily_plan(session, user)
        rows = await assignments(session, user.id, body.day)
        # The original card ID is the retry key, including after several rerolls.
        if any(card_id in (row.replaced_card_ids or []) for row, _ in rows):
            return _daily_payload(rows, body.day, goal)
        match = next((row for row, card in rows if card.id == card_id), None)
        if match is None:
            raise HTTPException(404, 'Bu so‘z bugungi darsingizda topilmadi.')
        if match.completed:
            raise HTTPException(409, 'Bajarilgan so‘z mashqini almashtirib bo‘lmaydi.')
        try:
            rows = await prepare_daily(session, user, body.day, new_only=True, replacement=match)
        except DailyVocabularyUnavailable as exc:
            await session.rollback()
            raise HTTPException(503, 'Yangi so‘z tayyorlanmadi. Hozirgi so‘z saqlangan, qayta urinib ko‘ring.') from exc
        return _daily_payload(rows, body.day, goal)


@router.post("/vocabulary/daily/{card_id}/complete", summary="Kunlik so'z mashqini yakunlash")
async def daily_complete(
    card_id: int, body: DailyVocabularyComplete,
    user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session),
):
    from routers.ai import vocabulary_sentence
    async with user_lock(user.id):
        if body.day != lesson_day():
            raise HTTPException(409, "Yangi kun boshlandi. Kunlik darsni yangilang.")
        rows = await assignments(session, user.id, body.day)
        planned_goal, _ = await daily_plan(session, user)
        match = next(((r, c) for r, c in rows if c.id == card_id), None)
        if not match:
            raise HTTPException(404, "Bu so‘z bugungi darsga kiritilmagan.")
        row, card = match
        if row.completed:
            return {**_daily_payload(rows, body.day, planned_goal), "correct": True,
                    "feedback_uz": "Bu so‘z mashqi allaqachon saqlangan.", "improved_sentence": row.sentence}
        def _chk(s): return ' '.join((s or '').strip().casefold().split()).rstrip('.,;:!?')
        if _chk(body.typed_word) != _chk(card.word):
            raise HTTPException(422, "So‘zni xatosiz yozib tugating.")
        if card.example_en and _chk(body.typed_example) != _chk(card.example_en):
            raise HTTPException(422, "Namunaviy gapni xatosiz yozib tugating.")
        normalize = lambda text: ' '.join(text.casefold().split()).rstrip('.!?')
        if normalize(body.sentence) == normalize(card.example_en or ''):
            raise HTTPException(422, "Namunadan boshqa, o‘zingizga oid gap tuzing.")
        feedback = await vocabulary_sentence(VocabularySentenceRequest(word=card.word, sentence=body.sentence), user)
        if feedback.correct:
            # Conditional update makes retrying completion safe across workers too.
            from sqlalchemy import update
            from models import DailyVocabulary
            result = await session.execute(update(DailyVocabulary).where(
                DailyVocabulary.id == row.id, DailyVocabulary.completed.is_(False)
            ).values(completed=True, sentence=body.sentence))
            if result.rowcount:
                card.times_seen += 1
                card.times_correct += 1
                schedule_next_review(card, 4)
                import datetime as dt
                card.due_at = body.day + dt.timedelta(days=card.interval_days)
                await touch_activity(session, user)
            await session.commit()
            rows = await assignments(session, user.id, body.day)
        return {**_daily_payload(rows, body.day, planned_goal), **feedback.model_dump()}


@router.get("/vocabulary", response_model=list[VocabularyCard], summary="Lug'at banki")
async def vocabulary_list(
    limit: int = Query(200, ge=1, le=1000),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[VocabularyCard]:
    """Barcha o'rganilgan so'zlar."""
    cards = await get_vocabulary(session, user.id, limit=limit)
    return [_serialize_vocab(c) for c in cards]


@router.get("/vocabulary/due", response_model=list[VocabularyCard], summary="Takrorlash kerak")
async def vocabulary_due(
    limit: int = Query(20, ge=1, le=100),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[VocabularyCard]:
    """Bugun takrorlash muddati kelgan so'zlar (oraliq takrorlash)."""
    cards = await get_due_vocabulary(session, user.id, limit=limit)
    return [_serialize_vocab(c) for c in cards]


@router.post("/vocabulary", response_model=VocabularyCard, summary="So'z qo'shish")
async def vocabulary_add(
    body: VocabularyCreate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> VocabularyCard:
    """Yangi so'zni lug'at bankiga qo'shadi (yoki mavjudini to'ldiradi)."""
    card, created = await upsert_vocabulary(
        session,
        user.id,
        word=body.word,
        definition_en=body.definition_en,
        translation_uz=body.translation_uz,
        example_en=body.example_en,
        phonetic=body.phonetic,
        part_of_speech=body.part_of_speech,
        topic=body.topic,
        source=body.source,
    )
    return _serialize_vocab(card).model_copy(update={'created': created})


@router.get("/photo-words/status", response_model=PhotoWordsStatus, summary="Suratdan so'zlar holati")
async def photo_words_status(user: User = Depends(get_current_user)) -> PhotoWordsStatus:
    """Funksiya yoqilganmi va serverda OCR (tesseract) bormi."""
    return PhotoWordsStatus(
        enabled=settings.photo_words_enabled,
        ocr_available=photo_words_service.ocr_available(),
    )


@router.post("/photo-words", response_model=PhotoWordsOut, summary="Rasmdan so'zlarni o'qish")
async def photo_words_read(
    body: PhotoWordsRequest,
    user: User = Depends(get_current_user),
) -> PhotoWordsOut:
    """Rasmni lokal OCR bilan o'qib, so'z nomzodlarini qaytaradi. Rasm saqlanmaydi."""
    if not settings.photo_words_enabled:
        raise HTTPException(status_code=403, detail="Suratdan so'zlar hozircha yoqilmagan.")
    throttle_ai(user.id)
    try:
        ocr_ok, words = await photo_words_service.read_words(body.image_base64, body.mime)
    except photo_words_service.PhotoWordsError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from None
    return PhotoWordsOut(ocr_available=ocr_ok, words=words)


@router.post(
    "/vocabulary/{card_id}/review",
    response_model=VocabularyCard,
    summary="So'zni takrorlash (SRS)",
)
async def vocabulary_review(
    card_id: int,
    body: VocabularyReview,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> VocabularyCard:
    """
    Takrorlash natijasini qayd etadi va keyingi sanani belgilaydi.

    `quality`: 0-2 = bilmadi, 3 = qiyin esladi, 4 = esladi, 5 = oson.
    """
    if body.review_id is not None:
        if not await claim(session, user.id, f"vocab-review:{body.review_id}"):
            card = await session.scalar(select(Vocabulary).where(Vocabulary.id == card_id, Vocabulary.user_id == user.id))
            if card is None:
                raise HTTPException(status_code=404, detail="So'z topilmadi.")
            return _serialize_vocab(card)
    card = await review_vocabulary(session, user.id, card_id, body.quality)
    if card is None:
        await session.rollback()
        raise HTTPException(status_code=404, detail="So'z topilmadi.")
    return _serialize_vocab(card)


# =============================================================================
#  INTENSIV REJA (imtihon sanasigacha)
# =============================================================================


@router.get("/plan", response_model=list[PlanDayOut], summary="Intensiv reja")
async def plan(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[PlanDayOut]:
    """
    Butun intensiv reja va uning bajarilish holati.

    Reja uzunligi O'ZGARUVCHAN: imtihon sanasigacha qolgan kunlarga
    qarab quriladi (`services.plan`), shuning uchun bu yerda "10 kun"
    deb qat'iy aytilmaydi. Haftalik bloklar `span_days > 1` bilan
    belgilanadi.
    """
    days = await get_plan(session, user.id)
    current = await get_current_plan_day(session, user.id)
    current_number = current.day_number if current else None

    return [
        PlanDayOut.from_model(d, is_current=(d.day_number == current_number))
        for d in days
    ]


@router.post("/plan/{day_number}/complete", response_model=PlanDayOut, summary="Kunni yakunlash")
async def complete_day(
    day_number: int,
    notes: str | None = Query(None, description="Kun haqida qisqa izoh"),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> PlanDayOut:
    """Kunni tugallangan deb belgilaydi va keyingi kunga o'tadi."""
    day = await complete_plan_day(session, user, day_number, notes=notes)
    if day is None:
        raise HTTPException(status_code=404, detail=f"{day_number}-kun topilmadi.")

    return PlanDayOut.from_model(day)


# =============================================================================
#  SUHBATLAR TARIXI
# =============================================================================


@router.get("/conversations", response_model=list[ConversationOut], summary="Suhbatlar ro'yxati")
async def conversations(
    limit: int = Query(30, ge=1, le=100),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[ConversationOut]:
    """Oldingi darslar ro'yxati."""
    rows = await list_conversations(session, user.id, limit=limit)
    return [
        ConversationOut(
            id=c.id,
            title=c.title,
            mode=c.mode,
            message_count=c.message_count,
            started_at=c.started_at.isoformat(),
            last_active_at=c.last_active_at.isoformat(),
        )
        for c in rows
    ]


@router.get(
    "/conversations/{conversation_id}",
    summary="Suhbat tarixini tiklash",
)
async def conversation_detail(
    conversation_id: int,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> dict[str, Any]:
    """
    Bitta suhbatning to'liq tarixi.

    Sahifa yangilanganda frontend shu endpoint orqali chatni va
    berilgan testlarni qayta tiklaydi.
    """
    conversation = await get_conversation(session, user.id, conversation_id)
    if conversation is None:
        raise HTTPException(status_code=404, detail="Suhbat topilmadi.")

    messages = await get_conversation_messages(session, conversation_id)

    return {
        "id": conversation.id,
        "title": conversation.title,
        "mode": conversation.mode,
        "passage_title": conversation.passage_title,
        "passage_text": conversation.passage_text,
        "messages": [
            {
                "role": m.role,
                "content": m.content,
                "has_test": m.has_test,
                "test_payload": m.test_payload,
                "is_voice": m.is_voice,
                "created_at": m.created_at.isoformat(),
            }
            for m in messages
        ],
    }
