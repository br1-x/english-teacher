"""
Listening mashqi — manbadan bazaga, bazadan UI'ga.

Bu modul uchta ishni bajaradi va uchalasi ham KESHGA asoslangan:

  1. **Testni topish** (`resolve_test`) — avval baza, keyin scraper.
     Saytga har so'rovda murojaat qilinmaydi.

  2. **Audioni ko'chirish** (`ensure_audio`) — MP3 saytdan bir marta
     yuklanadi va `data/media/listening/` ga yoziladi. Sayt uni
     o'chirsa ham mashq ishlayveradi.

  3. **Transkript yaratish** (`ensure_transcript`) — saytda transkript
     YO'Q, shuning uchun matn lokal Whisper bilan yoziladi.

Transkript nega FONDA bajariladi? Whisper CPU'da 30-60 soniya ishlaydi.
So'rovni shuncha kutdirish yomon (brauzer yoki proksi uzib qo'yishi
mumkin), shuning uchun so'rov darhol "pending" qaytaradi va frontend
holatni so'rab turadi. Buning uchun `transcript_status` ustuni bor —
CLAUDE.md dagi oqim qoidasi ham shuni talab qiladi: fon vazifasi
so'rov sessiyasidan FOYDALANMAYDI, yangi `SessionLocal()` ochadi.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from crud import (
    get_listening_test,
    get_listening_test_by_id,
    save_listening_test,
    set_listening_audio,
    set_listening_transcript,
)
from database import SessionLocal
from models import ListeningTest
from services.content.generate import resolve_listening_audio, save_listening_audio
from services.content.ieltsextremes_listening import (
    ListeningScraperError,
    listening_scraper,
)
from services.content.politeness import FetchError, fetcher
from services import stt

logger = logging.getLogger(__name__)


class ListeningError(RuntimeError):
    """Listening mashqini tayyorlab bo'lmadi."""


# Bir vaqtda faqat bitta transkript hisoblanadi. Whisper modelni xotiraga
# yuklaydi va CPU'ni to'liq egallaydi — parallellik bu yerda foyda emas,
# faqat sekinlashuv va xotira bosimi beradi.
_transcribe_lock = asyncio.Lock()
_transcribing_ids: set[int] = set()


# =============================================================================
#  1. Testni topish
# =============================================================================


def _is_stale(row: ListeningTest) -> bool:
    """
    Kesh qatori eskirganmi?

    Savollar bor, lekin BITTASI HAM javobsiz — bu parser xato
    o'qiganining belgisi (javob kaliti topilmagan yoki noto'g'ri
    ko'rinishda o'qilgan). Bunday qator bazada abadiy qolib, testni
    baholab bo'lmaydigan holga keltiradi: parser tuzatilgach ham
    keshdan o'sha chala natija qaytib keladi.

    Bu `fetched_at` ga qarab emas, NATIJAGA qarab tekshiriladi —
    sana hech narsani aytmaydi, javobsiz savollar esa aniq belgi.
    """
    questions = row.questions or []
    if not questions:
        return False
    return not any(q.get("answer") for q in questions)


async def resolve_test(
    session: AsyncSession,
    url: str,
    *,
    book: int | None = None,
    test: int | None = None,
    force_refresh: bool = False,
) -> tuple[ListeningTest, bool]:
    """
    Testni bazadan oladi, bo'lmasa saytdan yuklaydi va saqlaydi.

    Returns:
        `(row, from_cache)` — ikkinchisi HAQIQIY kesh holati: bazada
        allaqachon bor edimi. Bu ajratilgan qiymat, chunki uni
        `row` dan hisoblab bo'lmaydi (`audio_path` borligi "savollar
        keshdan olindi" degani emas).

    Args:
        book, test: katalogdan olingan raqamlar. Berilmasa URL'dan
            taxmin qilinadi — slug'lar ishonchsiz (parser hujjatiga
            qarang), shuning uchun katalogdan o'tkazish afzal.

    Raises:
        ListeningError: Sayt yuklanmadi yoki sahifada audio/savol yo'q.
    """
    cached = None
    if not force_refresh:
        cached = await get_listening_test(session, url)
        if cached is not None and not _is_stale(cached) and all(part.get('heading_version') == 2 for part in (cached.parts or [])):
            logger.debug("Listening testi bazadan olindi: %s", url)
            return cached, True
        if cached is not None:
            # Qayta yuklash kerak, lekin `force_refresh` NI QO'YMAYMIZ:
            # u sahifani tarmoqdan majburiy yangilaydi, bu yerda esa
            # faqat qayta o'qish kerak.
            logger.info("Kesh eskirgan, qayta o'qiladi: %s", url)

    try:
        material = await listening_scraper.fetch(
            url, book=book, test=test, force_refresh=force_refresh
        )
    except ListeningScraperError as exc:
        if cached is not None and not _is_stale(cached):
            return cached, True
        raise ListeningError(str(exc)) from exc

    row = await save_listening_test(
        session,
        url=material.url,
        title=material.title,
        book=material.book or 0,
        test=material.test or 0,
        audio_url=material.audio_url,
        questions=material.questions,
        parts=[part.as_dict() for part in material.parts],
        answers_url=material.answers_url,
    )
    return row, False


# =============================================================================
#  2. Audio
# =============================================================================


async def ensure_audio(session: AsyncSession, row: ListeningTest) -> ListeningTest:
    """
    MP3 ning lokal nusxasini kafolatlaydi.

    Fayl nomi KONTENT hash'i (`save_listening_audio`) — shuning uchun
    bir xil audio ikki marta yuklansa diskda bitta fayl qoladi va
    `GET /listening/audio/{name}` uzoq muddatli kesh bera oladi.
    """
    if row.audio_path:
        return row

    if not row.audio_url:
        raise ListeningError("Testda audio manzili yo'q.")

    try:
        data = await fetcher.fetch_bytes(row.audio_url)
    except FetchError as exc:
        raise ListeningError(f"Audio yuklanmadi: {exc}") from exc

    name = save_listening_audio(data)
    logger.info(
        "Audio saqlandi: Cambridge %s test %s -> %s (%.1f MB)",
        row.book,
        row.test,
        name,
        len(data) / 1_048_576,
    )
    return await set_listening_audio(
        session, row, audio_path=name, audio_bytes=len(data)
    )


# =============================================================================
#  3. Transkript
# =============================================================================


async def ensure_transcript(session: AsyncSession, row: ListeningTest) -> ListeningTest:
    """
    Transkriptni tayyorlaydi yoki tayyorlashni boshlaydi.

    QAYTARADI: darhol — fon vazifasi tugashini KUTMAYDI. Holat
    `row.transcript_status` da ko'rinadi:
        ready    — matn tayyor
        pending  — fonda yozilmoqda (frontend so'rab turadi)
        failed   — urinish muvaffaqiyatsiz
    """
    if row.transcript_status == "ready" and row.transcript and row.transcript_segments:
        return row

    # Allaqachon ishlayapti — ikkinchi vazifa boshlanmaydi.
    if row.transcript_status == "pending" and row.id in _transcribing_ids:
        return row

    if not row.audio_path:
        raise ListeningError("Avval audio yuklanishi kerak.")

    _transcribing_ids.add(row.id)
    row = await set_listening_transcript(session, row, status="pending")
    asyncio.create_task(_transcribe_in_background(row.id))
    return row


async def _write_status(
    test_id: int, status: str, transcript: str | None = None, segments: list[dict] | None = None
) -> None:
    """
    Fon vazifasi uchun holat yozuvi — har doim YANGI sessiya.

    `_transcribe_in_background` ning hamma joyida shu ishlatiladi,
    chunki so'rov sessiyasi bu yerda allaqachon yopilgan bo'ladi.
    """
    async with SessionLocal() as session:
        row = await get_listening_test_by_id(session, test_id)
        if row is None:
            return
        await set_listening_transcript(session, row, status=status, transcript=transcript, segments=segments)


async def _transcribe_in_background(test_id: int) -> None:
    """
    Whisper'ni fonda ishga tushiradi.

    So'rov sessiyasini bu yerda ishlatib bo'lmaydi: HTTP javobi
    yuborilgach FastAPI uni yopadi (CLAUDE.md, "Async session handling
    in streams" — ayni shu tuzoq). Shu sababli har bir yozuv
    `_write_status` orqali, yangi sessiyada bajariladi.

    Bu funksiya HECH QACHON istisno ko'tarmaydi: uni `create_task`
    chaqirgan va natijani hech kim kutmaydi, shuning uchun ko'tarilgan
    xato jimgina yo'qolib, transkript abadiy "pending" bo'lib qolardi.
    """
    try:
        async with _transcribe_lock:
            async with SessionLocal() as session:
                row = await get_listening_test_by_id(session, test_id)
                if row is None or row.transcript_status != "pending":
                    return
                audio_path = row.audio_path

            path = resolve_listening_audio(audio_path) if audio_path else None
            if path is None:
                logger.warning("Audio fayl topilmadi (test #%s): %r", test_id, audio_path)
                await _write_status(test_id, "failed")
                return

            try:
                result = await stt.transcribe(path, language="en")
            except Exception as exc:  # noqa: BLE001
                # Whisper xatosi butun mashqni to'xtatmasligi kerak:
                # audio va savollar transkriptsiz ham ishlaydi.
                logger.warning("Transkripsiya xatosi (test #%s): %s", test_id, exc)
                await _write_status(test_id, "failed")
                return

            text = (result.get("text") or "").strip()
            # Bo'sh matn "tayyor" emas: Whisper jim audio uchun ba'zan
            # bo'sh satr qaytaradi va uni keshga "ready" deb yozsak,
            # qayta urinish ham bo'lmaydi.
            await _write_status(
                test_id, "ready" if text else "failed", transcript=text or None,
                segments=clean_segments(result.get("segments", []))
            )
            logger.info("Transkript tayyor: %d so'z (test #%s)", len(text.split()), test_id)
    except Exception:  # noqa: BLE001
        # Fon vazifasidagi xato hech kimga ko'rinmaydi — logga yozamiz,
        # aks holda u jimgina yo'qoladi.
        logger.exception("Transkript fon vazifasi yiqildi (test #%s)", test_id)

    finally:
        _transcribing_ids.discard(test_id)


async def get_transcript(
    session: AsyncSession, row: ListeningTest
) -> tuple[str, str]:
    """
    Transkriptni so'raydi. `(status, text)` qaytaradi.

    Bu `ensure_transcript` ning o'qish tomoni: holat `pending` bo'lsa
    matn bo'sh keladi va frontend kutishda davom etadi.
    """
    row = await ensure_transcript(session, row)
    return row.transcript_status, row.transcript or ""


# =============================================================================
#  4. UI uchun shakl
# =============================================================================


def build_test_payload(
    row: ListeningTest, *, difficulty: str = "B1"
) -> dict[str, Any] | None:
    """
    Bazadagi savollarni `[[TEST]]` shakliga o'giradi.

    `parts` ham qo'shiladi: manba 4 ta bo'limdan iborat va o'quvchi
    ularni alohida ko'rishi kerak (har birining o'z ko'rsatmasi bor).
    Tekis `questions` esa baholash uchun qoladi — `POST
    /api/progress/tests` aynan shuni kutadi.

    Savollar bo'lmasa `None` — UI buni "savollar yo'q" deb ko'rsatadi.
    """
    questions = row.questions or []
    if not questions:
        return None

    return {
        "type": "quiz",
        "title": f"Cambridge {row.book} — Listening Test {row.test}",
        "skill": "listening",
        "difficulty": difficulty,
        "questions": questions,
        "parts": row.parts or [],
    }


def clean_segments(segments):
    """Faqat haqiqiy Whisper vaqtlarini saqlaymiz; vaqt taxmin qilinmaydi."""
    import math
    result = []
    for segment in segments:
        try:
            start, end = float(segment['start']), float(segment['end'])
            text = str(segment['text']).strip()
            if math.isfinite(start) and math.isfinite(end) and start >= 0 and end > start and text:
                result.append({'start': round(start, 2), 'end': round(end, 2), 'text': text})
        except (TypeError, ValueError, KeyError):
            continue
    return sorted(result, key=lambda item: item['start'])


def question_evidence(questions, segments):
    """Javobning transkriptdagi parchasini topish; topilmasa vaqt o‘ylab topilmaydi."""
    import re
    def words(text):
        return re.findall(r"[a-z0-9]+", str(text).casefold())
    stop = {'the', 'a', 'an', 'is', 'are', 'was', 'were', 'to', 'of', 'for', 'and', 'in', 'on', 'with', 'what', 'which', 'that', 'they', 'you', 'it', 'has', 'have'}
    evidence = {}
    for question in questions:
        answers = question.get('answer')
        answers = answers if isinstance(answers, list) else [answers]
        options = question.get('options') or []
        variants = []
        for answer in answers:
            value = str(answer or '').strip()
            if len(value) == 1 and value.upper() in 'ABCDEFGH':
                index = ord(value.upper()) - ord('A')
                value = options[index] if index < len(options) else ''
            normalized = ' '.join(words(value))
            if len(normalized) > 2:
                variants.append(normalized)
        matches = []
        prompt_words = set(words(question.get('prompt', ''))) - stop
        for index, segment in enumerate(segments):
            normalized = ' '.join(words(segment['text']))
            exact = any(' ' + variant + ' ' in ' ' + normalized + ' ' for variant in variants)
            overlap = len(prompt_words & (set(words(segment['text'])) - stop))
            if exact or overlap >= 3:
                matches.append((100 + overlap if exact else overlap, index, exact))
        if matches:
            _, index, exact = max(matches, key=lambda item: item[0])
            evidence[str(question['id'])] = {'segment_index': index, 'match': 'answer' if exact else 'context'}
    return evidence
