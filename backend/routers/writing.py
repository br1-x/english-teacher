"""
/api/writing — IELTS Writing topshirig'i va tahlili (Phase 3.1).

Ikki oqim:

  Vazifa   (`/task`):   model IELTS vazifasi matnini yozadi (Task 1 / Task 2).
  Tahlil   (`/submit`): o'quvchining yozma ishi to'rtta IELTS mezoni
                        bo'yicha baholanadi va BAZAGA saqlanadi.

=== Nega `ollama.chat()` (oqimsiz)? ===
Tahlil JSON butun bo'lishi shart — uni bo'lak-bo'lak yig'ish keraksiz
murakkablik. Oqim faqat repetitor suhbati uchun kerak (`routers/ai.py`).

=== Javobni saqlash tartibi ===
`/submit` AVVAL modeldan javob oladi, KEYIN saqlaydi. Model tahlil
tuzilishini to'g'ri bermasa ham izoh va ishning o'zi saqlanadi, va javobda
`feedback: null` bo'ladi — kontent jimgina yo'qolmasligi kerak
(CLAUDE.md tamoyili, `routers/content.py` bilan bir xil).

=== To'rtta mezon SAQLANADI ===
Ilgari jadvalda faqat `band_estimate` va `feedback_uz` bor edi, mezonlar
esa faqat javobda qaytardi — tarixni ochganda jadval yo'qolardi. Endi
`band_tr` / `band_cc` / `band_lr` / `band_gra` ustunlari bor (0003
migratsiyasi) va ular tahlil bilan birga yoziladi.

Ustun nomlari `tr`/`cc`/`lr`/`gra` — IELTS mezonlarining bosh harflari.
Mezon kaliti <-> ustun mosligi yagona manbada: `services/writing.py` dagi
`CRITERIA_COLUMNS`. Uni bu yerda takrorlamang.
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from crud import (
    get_writing_submission,
    list_writing_submissions,
    save_writing_submission,
)
from database import get_session
from deps import get_current_user
from models import User, WritingSubmission
from schemas import (
    WritingImproveResponse,
    WritingSubmissionDetail,
    WritingSubmissionOut,
    WritingSubmitRequest,
    WritingSubmitResponse,
    WritingTaskRequest,
    WritingTaskResponse,
)
from services import writing, writing_phrases, writing_revision
from services.ai_rate_limit import throttle_ai
from services.ollama_client import OllamaError, ollama

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/writing", tags=["writing"])

# Tahliliy vazifa: past harorat barqarorroq va izchilroq baho beradi
# (`coach.py` dagi bilan bir xil mantiq). Bu yerda "ijodkorlik" zarar —
# bir xil essega har safar boshqa ball chiqishi o'quvchini chalg'itadi.
TASK_TEMPERATURE = 0.7
FEEDBACK_TEMPERATURE = 0.3


def _bands_from_feedback(feedback: dict[str, Any] | None) -> dict[str, float | None]:
    """
    Tahlildan `{ustun nomi: band}` ni ajratadi.

    Tahlil o'qilmagan bo'lsa — hamma qiymat `None` (ish baribir saqlanadi).
    Ustun nomlari `services/writing.CRITERIA_COLUMNS` dan olinadi, shuning
    uchun bu yerda qattiq yozilgan mezon nomlari yo'q.
    """
    criteria = (feedback or {}).get("criteria") or {}
    return {
        column: (criteria.get(key) or {}).get("band")
        for key, column in writing.CRITERIA_COLUMNS.items()
    }


def _bands_from_row(row: WritingSubmission) -> dict[str, float | None]:
    """Saqlangan yozuvdan `{mezon kaliti: band}` ni oladi (teskari yo'nalish)."""
    return {
        key: getattr(row, column) for key, column in writing.CRITERIA_COLUMNS.items()
    }


def _criteria_or_none(row: WritingSubmission) -> dict[str, float | None] | None:
    """Mezonlar ajratilmagan eski yozuvlar uchun None."""
    criteria = _bands_from_row(row)
    return criteria if any(v is not None for v in criteria.values()) else None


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
        raise HTTPException(status_code=502, detail="Model bo'sh javob qaytardi.")
    return text


# =============================================================================
#  Vazifa matni
# =============================================================================


@router.post(
    "/task",
    response_model=WritingTaskResponse,
    summary="IELTS Writing vazifasi matnini olish",
)
async def writing_task(
    req: WritingTaskRequest,
    user: User = Depends(get_current_user),
) -> WritingTaskResponse:
    """
    Model IELTS Writing vazifasini yozadi (Task 1 yoki Task 2).

    Matn ingliz tilida — imtihondagidek. `min_words` ni backend belgilaydi,
    shuning uchun frontend uni qattiq yozmaydi.
    """
    system, prompt = writing.build_task_prompt(
        task_type=req.task_type,
        difficulty=req.difficulty,
        topic=req.topic,
    )
    text = await _chat(system, prompt, TASK_TEMPERATURE)

    logger.info("Writing vazifasi tuzildi (task_type=%s)", req.task_type)

    return WritingTaskResponse(
        prompt=text,
        task_type=req.task_type,
        min_words=writing.min_words_for(req.task_type),
        model=settings.active_model,
    )


# =============================================================================
#  Yozma ishni baholash
# =============================================================================


@router.post(
    "/submit",
    response_model=WritingSubmitResponse,
    summary="Yozma ishni baholash va saqlash",
)
async def writing_submit(
    req: WritingSubmitRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> WritingSubmitResponse:
    """
    Yozma ishni to'rtta IELTS mezoni bo'yicha baholaydi va saqlaydi.

    `word_count` bu yerda HISOBLANMAYDI — `crud.save_writing_submission`
    o'zi hisoblaydi (ikki joyda hisoblansa ular ajralib ketardi). Javobda
    ko'rsatish uchun esa saqlangan qiymatdan foydalanamiz.
    """
    target_band = req.target_band or user.target_band

    system, prompt = writing.build_feedback_prompt(
        prompt=req.prompt,
        body=req.body,
        task_type=req.task_type,
        target_band=target_band,
    )
    raw = await _chat(system, prompt, FEEDBACK_TEMPERATURE)

    prose, feedback = writing.extract_feedback(raw)
    if feedback is None:
        # Saqlashda davom etamiz — faqat mezonlar jadvali yo'qoladi.
        logger.warning(
            "Writing tahlili o'qilmadi (task_type=%s, %d so'z). "
            "Xom javob uzunligi=%d",
            req.task_type,
            len(req.body.split()),
            len(raw),
        )

    band = feedback["overall_band"] if feedback else None
    bands = _bands_from_feedback(feedback)

    submission = await save_writing_submission(
        session,
        user_id=user.id,
        body=req.body,
        task_type=req.task_type,
        prompt=req.prompt,
        band_estimate=band,
        feedback_uz=prose or None,
        **bands,
    )
    if feedback is not None:
        # Curated upgrades fill in when the model found few; then the rewrite loop is stored.
        feedback["phrase_upgrades"] = writing_phrases.merge_upgrades(feedback["phrase_upgrades"], req.body)
        await writing_revision.create(session, user.id, submission.id, feedback, req.body)

    logger.info(
        "Writing baholandi: #%s task_type=%s band=%s mezonlar=%s",
        submission.id,
        req.task_type,
        band,
        "bor" if feedback else "yo'q",
    )

    return WritingSubmitResponse(
        id=submission.id,
        task_type=req.task_type,
        word_count=submission.word_count,
        min_words=writing.min_words_for(req.task_type),
        band_estimate=band,
        prose=prose,
        feedback=feedback,
        model=settings.active_model,
    )


# =============================================================================
#  Tarix
# =============================================================================


def _submission_title(prompt: str) -> str:
    """
    Ro'yxat uchun qisqa sarlavha.

    To'liq vazifa matni ro'yxatda juda uzun bo'lardi — birinchi gap
    yetarli, o'quvchi uni taniydi.
    """
    text = " ".join(prompt.split())
    if not text:
        return "(vazifasiz)"
    first_sentence = text.split(". ")[0].strip()
    if len(first_sentence) > 80:
        return first_sentence[:77].rstrip() + "…"
    return first_sentence


@router.get(
    "/submissions",
    response_model=list[WritingSubmissionOut],
    summary="Yozma ishlar tarixi",
)
async def writing_submissions(
    limit: int = 20,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[WritingSubmissionOut]:
    """O'quvchining yozma ishlari — eng yangisi birinchi."""
    # Chegarani bu yerda qisamiz: `limit` ni to'g'ridan-to'g'ri so'rovdan
    # olsak, `?limit=100000` butun jadvalni tortib olardi.
    safe_limit = max(1, min(limit, 100))

    rows = await list_writing_submissions(session, user_id=user.id, limit=safe_limit)
    return [
        WritingSubmissionOut(
            id=row.id,
            task_type=row.task_type,
            title=_submission_title(row.prompt),
            word_count=row.word_count,
            band_estimate=row.band_estimate,
            criteria=_criteria_or_none(row),
            has_improved=bool(row.improved_body),
            created_at=str(row.created_at),
        )
        for row in rows
    ]


@router.get(
    "/submissions/{submission_id}",
    response_model=WritingSubmissionDetail,
    summary="Bitta yozma ish",
)
async def writing_submission(
    submission_id: int,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> WritingSubmissionDetail:
    """
    Bitta yozma ish — ish matni, o'zbekcha izoh va mezonlar jadvali bilan.

    `criteria` — `{mezon kaliti: band}`. Eski yozuvlarda (0003 migratsiyasidan
    oldin saqlangan) yoki model tahlilni buzmagan holatda `None` bo'ladi:
    o'shanda frontend jadval o'rniga faqat izohni ko'rsatadi.
    """
    row = await get_writing_submission(
        session, submission_id=submission_id, user_id=user.id
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Bunday yozma ish topilmadi.")

    criteria = _bands_from_row(row)

    return WritingSubmissionDetail(
        id=row.id,
        task_type=row.task_type,
        title=_submission_title(row.prompt),
        prompt=row.prompt,
        body=row.body,
        word_count=row.word_count,
        min_words=writing.min_words_for(row.task_type),
        band_estimate=row.band_estimate,
        feedback_uz=row.feedback_uz,
        criteria=criteria if any(v is not None for v in criteria.values()) else None,
        criteria_labels=writing.criteria_labels(),
        improved=_stored_improved(row),
        created_at=str(row.created_at),
    )


def _stored_improved(row: WritingSubmission) -> WritingImproveResponse | None:
    if not row.improved_body:
        return None
    return WritingImproveResponse(id=row.id, improved=row.improved_body, changes=row.improved_changes or [])


@router.post(
    "/submissions/{submission_id}/improve",
    response_model=WritingImproveResponse,
    summary="Saqlangan ishning yaxshilangan varianti",
)
async def writing_improve(
    submission_id: int,
    refresh: bool = False,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> WritingImproveResponse:
    """O'quvchining o'z matni bir band yuqoriroq darajada qayta yoziladi va saqlanadi (`refresh` — yangi variant)."""
    row = await get_writing_submission(session, submission_id=submission_id, user_id=user.id)
    if row is None:
        raise HTTPException(status_code=404, detail="Bunday yozma ish topilmadi.")
    stored = _stored_improved(row)
    if stored is not None and not refresh:
        return stored
    throttle_ai(getattr(user, "id", None))
    system, prompt = writing.build_improve_prompt(
        prompt=row.prompt, body=row.body, task_type=row.task_type, target_band=user.target_band,
    )
    parsed = writing.parse_improved(await _chat(system, prompt, FEEDBACK_TEMPERATURE), row.body)
    if parsed is None:
        raise HTTPException(status_code=502, detail="Yaxshilangan variant tayyorlanmadi. Qayta urinib koʻring.")
    row.improved_body = parsed["improved"]
    row.improved_changes = parsed["changes"]
    await session.commit()
    return WritingImproveResponse(id=row.id, **parsed)

# writing router
