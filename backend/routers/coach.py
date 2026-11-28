"""
/api/coach — test paytida interaktiv yordam (Talab #5).

O'quvchi Reading yoki Listening testida bitta savolda tiqilib qolsa,
"Yordam" tugmasi orqali shu endpointga murojaat qiladi. AI undan
JAVOBNI aytmasdan yo'l ko'rsatadi:

  Reading:
    - qaysi paragrafga qarash kerak
    - murakkab gap tuzilishini tushuntirish
    - paraphrase tuzog'ini ko'rsatish

  Listening:
    - bo'sh joyga qanday so'z turkumi kelishi (ot/fe'l/sifat/raqam...)
    - Section 3-4 uchun kutilayotgan sinonimlar
    - raqam va sanalarni yozib olish maslahati

=== Javobni oshkor qilmaslik ===
Javob kaliti promptga UMUMAN kirmaydi. `strip_answer_key()` uni
o'chirib tashlaydi, prompt esa faqat shundan keyin quriladi — ya'ni
model to'g'ri javobni bilmaydi ham. Bu promptda "aytmang" deb yozishdan
ko'ra kuchliroq kafolat (7B model ko'rsatmalarga har doim bo'ysunmaydi).

Bu endpoint ATAYLAB HOLATSIZ (stateless): yordam so'rovlari suhbat
tarixiga yozilmaydi. Sababi — hintlar repetitor suhbatining kontekstini
token bilan to'ldirib, asosiy darsni chalg'itardi. Side-panel o'z
tarixini brauzerda saqlaydi. Agar kelajakda hintlarni saqlash kerak
bo'lsa, alohida suhbat (`mode="reading"`) ochish to'g'riroq bo'ladi.
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from database import get_session

from config import settings
from deps import get_current_user
from models import User
from schemas import HintRequest, HintResponse
from services.coaching import build_hint_prompt, strip_answer_key
from services.ollama_client import OllamaError, ollama

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/coach", tags=["coach"])

# Tahliliy vazifa: past harorat barqarorroq va aniqroq javob beradi.
# Suhbat uchun 0.6 ishlatiladi, bu yerda esa "ijodkorlik" zarar.
HINT_TEMPERATURE = 0.3


@router.get('/suggestions', summary='Natijalarga mos repetitor savollari')
async def tutor_suggestions(rotation: int = Query(0, ge=0, le=100000),
                            user: User = Depends(get_current_user),
                            session: AsyncSession = Depends(get_session)):
    from services.tutor_suggestions import suggestions
    return await suggestions(session, user, rotation)


@router.post("/hint", response_model=HintResponse, summary="Test paytida yordam")
async def hint(
    req: HintRequest,
    user: User = Depends(get_current_user),
) -> HintResponse:
    """
    Bitta savol bo'yicha yo'l ko'rsatadi — javobni aytmaydi.

    Javob kaliti promptga kirmaydi (qarang: modul docstring'i).
    """
    # 1) Javob kalitini o'chiramiz — prompt qurilishidan OLDIN.
    safe_question = strip_answer_key(req.question)

    # 2) Maqsad band: so'rovda bo'lsa o'sha, aks holda bazadagi qiymat.
    target_band = req.target_band or user.target_band

    system, prompt = build_hint_prompt(
        mode=req.mode,
        question=safe_question,
        passage=req.passage,
        passage_title=req.passage_title,
        user_answer=req.user_answer,
        section=req.section,
        stage=req.stage,
        target_band=target_band,
        extra_note=req.extra_note,
    )

    # 3) Model.
    try:
        raw = await ollama.chat(
            [
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
            temperature=HINT_TEMPERATURE,
        )
    except OllamaError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    text = (raw or "").strip()
    if not text:
        # Bo'sh javob — o'quvchi "Yordam" bosib hech narsa ko'rmasligi
        # mumkin emas, shuning uchun aniq xato qaytaramiz.
        raise HTTPException(status_code=502, detail="Model bo'sh javob qaytardi.")

    logger.info(
        "Yordam berildi (mode=%s, kind=%s, stage=%s)",
        req.mode,
        safe_question.get("kind"),
        req.stage,
    )

    return HintResponse(hint=text, model=settings.active_model)

# coach router
