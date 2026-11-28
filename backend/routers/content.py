"""
/api/content — tashqi manbadan o'quv mashqi tayyorlash.

Ikki oqim:

  Reading:   URL -> scraper -> baza kesh -> `ollama.chat()`
             -> `[[TEST]]` shaklidagi savollar.

  Listening: URL -> scraper -> baza kesh -> audio nusxasi diskda.
             Model BU YO'LDA QATNASHMAYDI: Cambridge savollari va javob
             kaliti manbada tayyor, ularni modelga qayta yozdirish
             savol matni bilan kalitni bir-biridan uzoqlashtirardi.

Nega `ollama.chat()` (oqimsiz)?  Mashq JSON butun bo'lishi shart — uni
bo'lak-bo'lak yig'ish keraksiz murakkablik. Oqim faqat repetitor suhbati
uchun kerak, u yerda o'quvchi harflar yozilishini ko'radi.
"""

from __future__ import annotations

import json
import logging
import uuid
from collections.abc import AsyncIterator
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from crud import check_answer, save_test_result
from services.daily_vocabulary import user_lock
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from crud import (
    get_article_by_url,
    get_listening_test_by_id,
    get_random_article,
    list_articles,
    list_listening_tests,
    save_article,
)
from database import SessionLocal, get_session
from deps import get_current_user
from models import Article, ListeningTest, User, LearningAttempt, TestResult
from schemas import (
    ArticleOut,
    ListeningGenerateRequest,
    ListeningGenerateResponse,
    ListeningMaterialOut,
    ListeningTranscriptResponse,
    ReadingGenerateRequest,
    ReadingGenerateResponse,
)
from services.ai_rate_limit import throttle_ai
from services.content import generate
from services.content.ieltsextremes import (
    IELTSEXTREMES_HOST,
    ScraperError,
    ieltsextremes,
    looks_like_answer_key,
    normalize_url,
)
from services.content.ieltsextremes_listening import (
    ListeningItem,
    ListeningScraperError,
    listening_scraper,
)
from services.content.listening import (
    ListeningError,
    build_test_payload,
    ensure_audio,
    get_transcript,
    ensure_transcript,
    question_evidence,
    resolve_test,
)
from services.content.registry import registry
from services.ollama_client import OllamaError, ollama
from services.ai_exercises import generate_exercise

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/content", tags=["content"])

# Tahliliy vazifa: past harorat barqarorroq va aniqroq JSON beradi
# (`coach.py` dagi bilan bir xil mantiq).
READING_TEMPERATURE = 0.4


def _ndjson(payload: dict[str, Any]) -> str:
    """
    Obyektni bitta NDJSON qatoriga aylantiradi.

    `ensure_ascii=False` — o'zbek harflari Unicode escape ko'rinishiga
    aylanmasin (`routers/ai.py` dagi bilan bir xil).
    """
    return json.dumps(payload, ensure_ascii=False) + "\n"


# =============================================================================
#  Yordamchilar
# =============================================================================


async def _chat(system: str, prompt: str, temperature: float) -> str:
    """Oqimsiz model chaqiruvi + xatolarni HTTP kodiga o'girish."""
    try:
        raw = await ollama.chat(
            [
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
            temperature=temperature,
        )
    except OllamaError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    text = (raw or "").strip()
    if not text:
        # Bo'sh javob — o'quvchi "Bo'sh" ekran ko'rmasligi kerak.
        raise HTTPException(status_code=502, detail="Model bo'sh javob qaytardi.")
    return text


def _ensure_passage(word_count: int) -> None:
    """
    Matn reading passage uchun yetarlicha uzunmi.

    `content_min_body_chars` (extract.py) "ajratish ishladimi?" ni
    tekshiradi; bu funksiya boshqa savolga javob beradi: "bu haqiqatan
    READING MATNIMI?". Jonli tekshiruvda 179 so'zlik "Answer Key"
    sahifasi ajratishdan muvaffaqiyatli o'tib ketgan edi (`qatlam: site`),
    shuning uchun alohida qo'riqchi kerak.
    """
    if word_count >= settings.content_min_passage_words:
        return
    raise HTTPException(
        status_code=422,
        detail=(
            f"Bu sahifa reading matniga o'xshamaydi: {word_count} so'z "
            f"(kamida {settings.content_min_passage_words} so'z kerak). "
            "Javoblar kaliti yoki e'lon sahifasi emas, passage sahifasi "
            "kerak."
        ),
    )


async def _resolve_article(
    session: AsyncSession,
    req: ReadingGenerateRequest,
) -> tuple[Article, bool]:
    """
    Maqolani topadi: baza keshi -> scraper.

    Returns:
        (Article, from_cache)
    """
    if not req.url:
        # URL berilmagan — keshdagi maqoladan foydalanamiz. Bu tarmoqqa
        # umuman chiqmaslik imkonini beradi.
        article = await get_random_article(session, difficulty=req.difficulty)
        if article is None:
            raise HTTPException(
                status_code=404,
                detail=(
                    "Keshda maqola yo'q. Avval `url` maydoni bilan so'rov "
                    f"yuboring (masalan {IELTSEXTREMES_HOST} manzilidan)."
                ),
            )
        # Ilgari yozib qo'yilgan qisqa yozuv bo'lsa ham o'tkazmaymiz.
        _ensure_passage(article.word_count)
        return article, True

    clean_url = normalize_url(req.url)
    if not ieltsextremes.matches(clean_url):
        raise HTTPException(
            status_code=400,
            detail=f"Bu endpoint faqat {IELTSEXTREMES_HOST} manzilini qo'llab-quvvatlaydi.",
        )

    # Javoblar kaliti sahifasini erta to'xtatamiz: u ham sayt selektorlari
    # bilan "muvaffaqiyatli" o'qiladi, lekin mazmuni matn emas.
    if looks_like_answer_key(clean_url):
        raise HTTPException(
            status_code=400,
            detail=(
                "Bu URL javoblar kalitiga o'xshaydi (`-answers` yoki "
                "`answer-key`). Savol tuzish uchun passage sahifasini "
                "bering."
            ),
        )

    # 1) Baza keshi (2.3 "cache-first" ning ikkinchi darajasi — disk keshi
    #    `PoliteFetcher` ichida, bu esa allaqachon ajratilgan matn).
    if not req.force_refresh:
        cached = await get_article_by_url(session, clean_url)
        if cached is not None:
            logger.info("Maqola bazadan olindi: %s", clean_url)
            _ensure_passage(cached.word_count)
            return cached, True

    # 2) Scraper.
    try:
        scraped = await ieltsextremes.fetch(clean_url, force_refresh=req.force_refresh)
    except ScraperError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    # Saqlashdan OLDIN tekshiramiz — yaroqsiz matn bazaga tushib
    # qolmasin, aks holda `url`siz so'rovlar uni keshdan qaytarardi.
    _ensure_passage(scraped.word_count)

    article = await save_article(
        session,
        url=scraped.url,
        title=scraped.title,
        body=scraped.body,
        source=scraped.source,
        extractor=scraped.extractor,
        word_count=scraped.word_count,
    )
    return article, scraped.from_cache


def _article_out(article: Article) -> ArticleOut:
    return ArticleOut(
        id=article.id,
        url=article.url,
        title=article.title,
        word_count=article.word_count,
        difficulty=article.difficulty,
        source=article.source,
        extractor=article.extractor,
        fetched_at=str(article.fetched_at),
    )


# =============================================================================
#  Reading (2.5)
# =============================================================================


@router.post(
    "/reading/generate",
    response_model=ReadingGenerateResponse,
    summary="Reading mashqi tayyorlash (maqola + savollar)",
)
async def reading_generate(
    req: ReadingGenerateRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> ReadingGenerateResponse:
    """
    Maqolani yuklaydi (yoki keshdan oladi) va ustida savollar tuzadi.

    Model javobi ikkiga bo'linadi: o'zbekcha izoh (`prose`) va savollar
    (`test`). Savol JSON'i buzilgan bo'lsa — `test` `None` bo'ladi, lekin
    matn va izoh BARIBIR qaytariladi: kontent jimgina yo'qolmasligi kerak
    (CLAUDE.md tamoyili).
    """
    throttle_ai(getattr(user, "id", None))
    if req.source == 'ai' and not req.url:
        exercise = await generate_exercise('reading', req.difficulty, req.num_questions, req.topic)
        return ReadingGenerateResponse(
            article_id=0, url='', title=exercise['title'],
            word_count=len(exercise['material'].split()), difficulty=req.difficulty,
            source='ai', extractor='ai', from_cache=False, passage=exercise['material'],
            prose='Matnni o‘qing va savollarga faqat matndagi ma’lumot asosida javob bering.',
            test={key: exercise[key] for key in ('title', 'skill', 'difficulty', 'questions')},
            model=settings.active_model,
        )
    article, from_cache = await _resolve_article(session, req)

    system, prompt = generate.build_reading_prompt(
        title=article.title,
        passage=article.body,
        difficulty=req.difficulty,
        num_questions=req.num_questions,
    )
    raw = await _chat(system, prompt, READING_TEMPERATURE)
    prose, test = generate.extract_script_and_test(raw)

    if test is None:
        raw = await _chat(system, prompt + '\nReturn a complete [[TEST]] JSON block with all requested questions.', READING_TEMPERATURE)
        prose, test = generate.extract_script_and_test(raw)
    if test is None:
        raise HTTPException(502, 'Matn topildi, lekin AI savollarni tuza olmadi. Qayta urinib ko‘ring.')
    questions = test.get('questions') or [q for section in test.get('sections', []) for q in section.get('questions', [])]
    if len(questions) != req.num_questions:
        raise HTTPException(502, f'AI {req.num_questions} ta savolni to‘liq tuzmadi. Qayta urinib ko‘ring.')

    logger.info(
        "Reading mashqi tayyor: maqola=#%s extractor=%s savollar=%s",
        article.id,
        article.extractor,
        len(questions),
    )

    return ReadingGenerateResponse(
        article_id=article.id,
        url=article.url,
        title=article.title,
        word_count=article.word_count,
        difficulty=req.difficulty,
        source=article.source,
        extractor=article.extractor,
        from_cache=from_cache,
        passage=article.body,
        prose=prose,
        test=test,
        model=settings.active_model,
    )


# =============================================================================
#  Listening (Cambridge 1-20)
# =============================================================================
#
#  Eskidan bu yerda "model skript yozadi, TTS ovozga aylantiradi" oqimi
#  bor edi va haqiqiy manba (ieltsextremes.com) faqat ro'yxat sifatida
#  ishlatilardi. Endi teskarisi: manba — HAQIQIY Cambridge audiosi va
#  savollari, model esa bu yo'lda umuman qatnashmaydi. Shu sababli
#  `tts` va `LISTENING_TEMPERATURE` bu moduldan olib tashlandi.
#
#  Uch qatlamli kesh (CLAUDE.md, "cache-first"):
#    disk HTML  -> `PoliteFetcher`
#    baza qatori -> `listening_tests` (savollar + audio manzili)
#    audio fayl -> `data/media/listening/<hash>.mp3`


def _material_out(item: ListeningItem, row: ListeningTest | None) -> ListeningMaterialOut:
    """Katalog yozuvini kesh holati bilan birlashtiradi."""
    return ListeningMaterialOut(
        url=item.url,
        title=item.title,
        book=item.book,
        test=item.test,
        id=row.id if row else None,
        cached=row is not None,
        has_audio=bool(row and row.audio_path),
        transcript_status=row.transcript_status if row else "none",
        # Keshda yo'q test uchun noma'lum (`None`) — yuklamasdan turib
        # savol bor-yo'qligini bilishning yo'li yo'q.
        has_questions=bool(row.questions) if row else None,
    )


@router.get(
    "/listening/materials",
    response_model=list[ListeningMaterialOut],
    summary="Cambridge listening testlari ro'yxati (1-20 kitob)",
)
async def listening_materials(
    force_refresh: bool = False,
    session: AsyncSession = Depends(get_session),
) -> list[ListeningMaterialOut]:
    """
    Katalog: 20 kitob x 4 test, har biri kesh holati bilan.

    Katalog sahifasi tarmoqdan olinadi (30 kunlik disk keshida), lekin
    u yuklanmasa ham endpoint ISHLASHDA DAVOM ETADI: bazadagi
    yuklangan testlar qaytariladi. Sabab — sayt vaqtincha yopilsa,
    allaqachon yuklab olingan mashqlar ochilmasdan qolmasligi kerak.
    """
    try:
        items = await listening_scraper.list_materials(force_refresh=force_refresh)
    except ListeningScraperError as exc:
        cached_rows = await list_listening_tests(session)
        if not cached_rows:
            raise HTTPException(
                status_code=502, detail=f"Ro'yxat yuklanmadi: {exc}"
            ) from exc
        logger.warning("Katalog yuklanmadi, baza keshidan foydalanamiz: %s", exc)
        return [
            ListeningMaterialOut(
                url=row.url,
                title=row.title,
                book=row.book,
                test=row.test,
                id=row.id,
                cached=True,
                has_audio=bool(row.audio_path),
                transcript_status=row.transcript_status,
            )
            for row in cached_rows
        ]

    # Kesh holatini bitta so'rovda olamiz — har bir element uchun alohida
    # so'rov yuborilsa 80 ta SELECT bo'lardi.
    rows = {row.url: row for row in await list_listening_tests(session)}
    return [_material_out(item, rows.get(item.url)) for item in items]


@router.post(
    "/listening/generate",
    response_model=ListeningGenerateResponse,
    summary="Listening mashqini tayyorlash (audio + savollar)",
)
async def listening_generate(
    req: ListeningGenerateRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> ListeningGenerateResponse:
    """
    Testni tayyorlaydi: savollar bazadan (yoki saytdan), MP3 esa lokal
    nusxadan.

    Model CHAQIRILMAYDI — savollar manbada tayyor. Bu ataylab: model
    ularni qayta yozsa, savol matni va javob kaliti bir-biridan
    uzoqlashib ketardi.

    Transkript bu javobda KELMAYDI (u 30-60 soniya CPU talab qiladi) —
    `transcript_status` qaytadi, matnni `GET /listening/{id}/transcript`
    dan olinadi.
    """
    throttle_ai(getattr(user, "id", None))
    if not listening_scraper.matches(req.url):
        raise HTTPException(
            status_code=400,
            detail=f"Faqat {listening_scraper.host} saytidan URL qabul qilinadi.",
        )

    try:
        row, from_cache = await resolve_test(
            session,
            req.url,
            book=req.book,
            test=req.test,
            force_refresh=req.force_refresh,
        )
    except ListeningError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    # Audio yuklanmasa ham savollar qaytariladi: tinglash imkoni
    # bo'lmasa, o'quvchi hech bo'lmasa savollarni ko'rib chiqadi.
    try:
        row = await ensure_audio(session, row)
    except ListeningError as exc:
        logger.warning("Audio yuklanmadi (test #%s): %s", row.id, exc)
    audio_path = row.audio_path

    payload = build_test_payload(row, difficulty=req.difficulty)

    logger.info(
        "Listening tayyor: Cambridge %s test %s — %d savol, %d bo'lim, audio=%s",
        row.book,
        row.test,
        len(row.questions or []),
        len(row.parts or []),
        audio_path or "yo'q",
    )

    attempt = LearningAttempt(id=uuid.uuid4().hex, user_id=user.id, kind='listening',
        topic_id=str(row.id), level=req.difficulty, payload={'test_id': row.id})
    session.add(attempt)
    await session.commit()
    if row.audio_path:
        await ensure_transcript(session, row)

    return ListeningGenerateResponse(
        attempt_id=attempt.id,
        test_id=row.id,
        title=row.title,
        book=row.book,
        test_number=row.test,
        # `audio_path` None bo'lsa bo'sh satr: sxema `str` kutadi va
        # frontend "audio yo'q" ni shu bilan taniydi.
        audio_url=(
            f"{router.prefix}/listening/audio/{audio_path}" if audio_path else ""
        ),
        audio_bytes=row.audio_bytes,
        difficulty=req.difficulty,
        from_cache=from_cache,
        transcript_status=row.transcript_status,
        test=payload,
        parts=row.parts or [],
    )


class ListeningSubmit(BaseModel):
    attempt_id: str = Field(min_length=32, max_length=40)
    answers: dict[str, Any] = Field(default_factory=dict)
    duration_seconds: int = Field(default=0, ge=0, le=86400)


@router.post('/listening/{test_id}/submit')
async def listening_submit(test_id: int, req: ListeningSubmit, user: User = Depends(get_current_user),
                           session: AsyncSession = Depends(get_session)):
    async with user_lock(user.id):
        attempt = await session.scalar(select(LearningAttempt).where(LearningAttempt.id == req.attempt_id,
            LearningAttempt.user_id == user.id, LearningAttempt.kind == 'listening', LearningAttempt.topic_id == str(test_id)))
        if attempt is None:
            raise HTTPException(404, 'Listening urinishi topilmadi.')
        if attempt.result is not None:
            return attempt.result
        row = await get_listening_test_by_id(session, test_id)
        if row is None:
            raise HTTPException(404, 'Test topilmadi.')
        details = [{**q, 'given': req.answers.get(str(q['id'])),
                    'correct': check_answer(q['kind'], req.answers.get(str(q['id'])), q.get('answer'))}
                   for q in (row.questions or [])]
        correct = sum(q['correct'] for q in details)
        result = dict(correct=correct, total=len(details), percent=round(correct / len(details) * 100, 1) if details else 0,
                      details=details, attempt_id=attempt.id)
        if details:
            from services.mock import LISTENING_BANDS, band_for, raw_to_40
            await save_test_result(session, user, payload=build_test_payload(row, difficulty=attempt.level),
                                   user_answers=req.answers, duration_seconds=req.duration_seconds,
                                   # A single 10-question section scaled to 40 would overstate the band.
                                   counts_for_band=len(details) >= 30,
                                   band=band_for(raw_to_40(correct, len(details)), LISTENING_BANDS))
        attempt.result = result
        await session.commit()
        return result


@router.get(
    "/listening/{test_id}/transcript",
    response_model=ListeningTranscriptResponse,
    summary="Transkript (Whisper bilan yaratiladi, keshga saqlanadi)",
)
async def listening_transcript(
    test_id: int,
    attempt_id: str | None = Query(None, max_length=40),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> ListeningTranscriptResponse:
    row = await get_listening_test_by_id(session, test_id)
    if row is None:
        raise HTTPException(404, 'Listening testi topilmadi.')
    if attempt_id:
        attempt = await session.scalar(select(LearningAttempt).where(LearningAttempt.id == attempt_id,
            LearningAttempt.user_id == user.id, LearningAttempt.topic_id == str(test_id), LearningAttempt.kind == 'listening'))
        unlocked = attempt is not None and attempt.result is not None
    else:
        unlocked = await session.scalar(select(TestResult.id).where(TestResult.user_id == user.id,
            TestResult.skill == 'listening', TestResult.title == row.title).limit(1)) is not None
    if not unlocked:
        raise HTTPException(403, 'Transcript test yakunlangandan keyin ochiladi.')
    status, text = await get_transcript(session, row)
    await session.refresh(row)
    segments = row.transcript_segments or []
    return ListeningTranscriptResponse(test_id=test_id, status=status, transcript=text,
        segments=segments, evidence=question_evidence(row.questions or [], segments))


@router.post(
    "/listening/sync",
    summary="Barcha testlarni oldindan yuklash (NDJSON jarayon oqimi)",
)
async def listening_sync(
    limit: int = 4,
    book: int | None = None,
    force_refresh: bool = False,
) -> StreamingResponse:
    """
    Katalogdagi testlarni ketma-ket yuklaydi: savollar + MP3.

    `limit` — bitta chaqiruvda nechta test (standart 4 = bitta kitob).
    Hammasini birdan yuklash ~80 MP3 demakdir; o'quvchi bir kitobdan
    boshlaydi va qolganini keyin bosishi mumkin.

    Oqim NDJSON: har bir satr — bitta hodisa
    (`{"status": "start|progress|done|error", ...}`). Transkript bu
    yerda ATAYLAB yozilmaydi: u har bir test uchun 30-60 soniya CPU,
    ya'ni 80 test uchun bir necha soat. Transkript o'quvchi testni
    ochganda, kerak bo'lganda yaratiladi.
    """

    async def progress() -> AsyncIterator[str]:
        # So'rov sessiyasi bu yerda ISHLATILMAYDI (CLAUDE.md: generator
        # ishga tushganda FastAPI uni allaqachon yopgan bo'lishi mumkin).
        try:
            async with SessionLocal() as session:
                try:
                    items = await listening_scraper.list_materials(
                        force_refresh=force_refresh
                    )
                except ListeningScraperError as exc:
                    yield _ndjson({"status": "error", "message": str(exc)})
                    return

                if book is not None:
                    items = [i for i in items if i.book == book]

                total = min(limit, len(items)) if limit > 0 else len(items)
                yield _ndjson({"status": "start", "total": total})

                done = 0
                for index, item in enumerate(items[:total], start=1):
                    try:
                        row, _ = await resolve_test(
                            session,
                            item.url,
                            book=item.book,
                            test=item.test,
                            force_refresh=force_refresh,
                        )
                        await ensure_audio(session, row)
                        done += 1
                        yield _ndjson(
                            {
                                "status": "progress",
                                "index": index,
                                "total": total,
                                "book": item.book,
                                "test": item.test,
                                "title": item.title,
                                "questions": len(row.questions or []),
                                "audio": bool(row.audio_path),
                            }
                        )
                    except Exception as exc:  # noqa: BLE001
                        # Bitta test yiqilsa butun sinxronizatsiya
                        # to'xtamaydi — qolganlari davom etadi.
                        logger.warning("Sinxronizatsiya xatosi (%s): %s", item.url, exc)
                        yield _ndjson(
                            {
                                "status": "skip",
                                "index": index,
                                "total": total,
                                "book": item.book,
                                "test": item.test,
                                "message": str(exc),
                            }
                        )

                yield _ndjson({"status": "done", "saved": done, "total": total})
        except Exception as exc:  # noqa: BLE001
            logger.exception("Sinxronizatsiya oqimi yiqildi")
            yield _ndjson({"status": "error", "message": str(exc)})

    return StreamingResponse(
        progress(),
        media_type="application/x-ndjson",
        headers={"X-Accel-Buffering": "no"},
    )


@router.get("/listening/audio/{name}", include_in_schema=False)
async def listening_audio(name: str) -> FileResponse:
    """
    Yuklangan MP3 ni beradi.

    Fayl nomi kontent hash'i bo'lgani uchun mazmun hech qachon
    o'zgarmaydi — shuning uchun uzoq muddatli kesh xavfsiz
    (`main.py` dagi `assets/` bilan bir xil).
    """
    path = generate.resolve_listening_audio(name)
    if path is None:
        raise HTTPException(status_code=404, detail="Audio topilmadi.")
    return FileResponse(
        path,
        media_type="audio/mpeg",
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )


# =============================================================================
#  Keshdagi maqolalar va vositalar ro'yxati
# =============================================================================


@router.get("/articles", response_model=list[ArticleOut], summary="Keshdagi maqolalar")
async def articles(
    limit: int = 50,
    session: AsyncSession = Depends(get_session),
) -> list[ArticleOut]:
    """Bazada saqlangan maqolalar — o'quvchi qayta ishlatishi uchun."""
    return [_article_out(a) for a in await list_articles(session, limit=limit)]


@router.get("/tools", summary="Kontent vositalari (MCP shaklida)")
async def tools() -> dict[str, list[dict]]:
    """
    Mavjud vositalar tavsifi — MCP `tools/list` shaklida.

    Har bir vosita o'zini JSON Schema bilan tanishtiradi (2.1). Bu
    endpoint reyestrni ko'rinadigan qiladi: vositani qo'shsangiz yoki
    sxemasini o'zgartirsangiz, natija shu yerda darhol ko'rinadi.
    """
    return {"tools": registry.descriptors()}

# content router
