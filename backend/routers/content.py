"""
/api/content — tashqi manbadan o'quv mashqi tayyorlash (Phase 2.5 / 2.7).

Ikki oqim:

  Reading  (2.5):  URL -> scraper (2.1-2.3) -> baza kesh -> `ollama.chat()`
                   -> `[[TEST]]` shaklidagi savollar.

  Listening (2.7): hech qanday scraper YO'Q. Model skript yozadi, savollar
                   ham o'shandan chiqadi, keyin `tts.synthesize()` skriptni
                   MP3 ga aylantiradi va fayl diskdan beriladi.

Nega `ollama.chat()` (oqimsiz)?  Mashq JSON butun bo'lishi shart — uni
bo'lak-bo'lak yig'ish keraksiz murakkablik. Oqim faqat repetitor suhbati
uchun kerak, u yerda o'quvchi harflar yozilishini ko'radi.
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from crud import get_article_by_url, get_random_article, list_articles, save_article
from database import get_session
from deps import get_current_user
from models import Article, User
from schemas import (
    ArticleOut,
    ListeningGenerateRequest,
    ListeningGenerateResponse,
    ReadingGenerateRequest,
    ReadingGenerateResponse,
)
from services import tts
from services.content import generate
from services.content.ieltsextremes import (
    IELTSEXTREMES_HOST,
    ScraperError,
    ieltsextremes,
    looks_like_answer_key,
    normalize_url,
)
from services.content.registry import registry
from services.ollama_client import OllamaError, ollama

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/content", tags=["content"])

# Tahliliy vazifa: past harorat barqarorroq va aniqroq JSON beradi
# (`coach.py` dagi bilan bir xil mantiq).
READING_TEMPERATURE = 0.4
LISTENING_TEMPERATURE = 0.5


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
        logger.warning(
            "Reading: savollar ajratilmadi (maqola=%s). Xom javob uzunligi=%d",
            article.url,
            len(raw),
        )

    logger.info(
        "Reading mashqi tayyor: maqola=#%s extractor=%s savollar=%s",
        article.id,
        article.extractor,
        len(test["questions"]) if test else 0,
    )

    return ReadingGenerateResponse(
        article_id=article.id,
        url=article.url,
        title=article.title,
        word_count=article.word_count,
        difficulty=article.difficulty,
        source=article.source,
        extractor=article.extractor,
        from_cache=from_cache,
        passage=article.body,
        prose=prose,
        test=test,
        model=settings.ollama_model,
    )


# =============================================================================
#  Listening (2.7)
# =============================================================================


@router.post(
    "/listening/generate",
    response_model=ListeningGenerateResponse,
    summary="Listening mashqi (skript + savollar + MP3)",
)
async def listening_generate(
    req: ListeningGenerateRequest,
    user: User = Depends(get_current_user),
) -> ListeningGenerateResponse:
    """
    Skript yozadi, savollar tuzadi va skriptni MP3 ga aylantiradi.

    Skript — model markerlardan OLDIN yozgan matn. Ya'ni `prose` shu
    yerda "izoh" emas, "tinglanadigan matn" ma'nosini beradi.
    """
    system, prompt = generate.build_listening_prompt(
        topic=req.topic,
        section=req.section,
        difficulty=req.difficulty,
        num_questions=req.num_questions,
    )
    raw = await _chat(system, prompt, LISTENING_TEMPERATURE)
    script, test = generate.extract_script_and_test(raw)

    if not script:
        raise HTTPException(
            status_code=502,
            detail="Model tinglanadigan matn yozmadi — faqat savollar qaytardi.",
        )

    # TTS: `synthesize()` MP3 BAYTLARINI qaytaradi, yo'lni emas — shuning
    # uchun faylni o'zimiz yozamiz va keyin `FileResponse` bilan beramiz.
    try:
        audio, _content_type, tts_cached = await tts.synthesize(
            script, voice=req.voice, lang="en"
        )
    except tts.TTSError as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Ovoz yaratilmadi: {exc}",
        ) from exc

    name = generate.save_listening_audio(audio)
    voice_used = tts.resolve_voice(req.voice, "en")

    logger.info(
        "Listening mashqi tayyor: section=%s skript=%d so'z audio=%s (tts kesh=%s)",
        req.section,
        len(script.split()),
        name,
        tts_cached,
    )

    return ListeningGenerateResponse(
        script=script,
        test=test,
        audio_url=f"/api/content/listening/audio/{name}",
        voice=voice_used,
        model=settings.ollama_model,
    )


@router.get("/listening/audio/{name}", include_in_schema=False)
async def listening_audio(name: str) -> FileResponse:
    """
    Tayyor MP3 ni beradi.

    Fayl nomi hash bo'lgani uchun kontent o'zgarmaydi — shuning uchun
    uzoq muddatli kesh xavfsiz (`main.py` dagi `assets/` bilan bir xil).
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
