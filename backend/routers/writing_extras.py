"""/api/writing extras: the Task 2 question bank, phrase upgrades and the essay rewrite loop."""
from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from crud import get_writing_submission
from database import get_session
from deps import get_current_user
from models import User, WritingRevision, WritingSubmission
from routers import writing as writing_router
from services import task2_bank, writing, writing_phrases, writing_revision
from services.ai_rate_limit import throttle_ai
from services.study_clock import study_day
from services.xp import award

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/writing", tags=["writing"])


class RewriteRequest(BaseModel):
    text: str = Field(..., min_length=2, max_length=writing_revision.MAX_SENTENCE_CHARS)


class RevisedEssayRequest(BaseModel):
    body: str = Field(..., min_length=20, max_length=20000)


@router.get("/task2-bank", summary="Task 2 savollar banki (mavzu va esse turi boʼyicha)")
async def task2_questions(user: User = Depends(get_current_user),
                          session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    prompts = set(await session.scalars(select(WritingSubmission.prompt).where(
        WritingSubmission.user_id == user.id, WritingSubmission.task_type == "task2")))
    return task2_bank.payload(prompts)


@router.get("/phrase-upgrades", summary="Band 7+ ibora almashtirishlari roʼyxati")
async def phrase_upgrades(user: User = Depends(get_current_user)) -> dict[str, Any]:
    return {"upgrades": writing_phrases.catalogue()}


async def _revision(session: AsyncSession, user: User, submission_id: int) -> WritingRevision:
    row = await session.scalar(select(WritingRevision).where(
        WritingRevision.submission_id == submission_id, WritingRevision.user_id == user.id))
    if row is None:
        raise HTTPException(404, "Bu ish uchun tuzatish mashqi yoʼq.")
    return row


def _sentence(row: WritingRevision, index: int) -> dict[str, Any]:
    if not 0 <= index < len(row.sentences):
        raise HTTPException(404, "Bunday gap topilmadi.")
    return row.sentences[index]


@router.get("/submissions/{submission_id}/revision", summary="Tuzatish mashqi holati")
async def get_revision(submission_id: int, user: User = Depends(get_current_user),
                       session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return writing_revision.public(await _revision(session, user, submission_id))


@router.post("/submissions/{submission_id}/revision/sentences/{index}", summary="Tuzatilgan gapni tekshirish")
async def check_sentence(submission_id: int, index: int, req: RewriteRequest,
                         user: User = Depends(get_current_user),
                         session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await _revision(session, user, submission_id)
    item = _sentence(row, index)
    rewrite = " ".join(req.text.split())
    # An accepted sentence (or the same text sent again) returns the stored verdict.
    if item["status"] != "open" or (rewrite == item["rewrite"] and item["hint_uz"]):
        return writing_revision.public(row)
    verdict = writing_revision.quick_verdict(item, rewrite)
    if verdict is None:
        throttle_ai(user.id)
        system, prompt = writing_revision.build_check_prompt(item, rewrite)
        raw = await writing_router._chat(system, prompt, writing_router.FEEDBACK_TEMPERATURE)
        verdict = writing_revision.parse_check(raw)
        if verdict is None:
            raise HTTPException(502, "AI javobi oʼqilmadi. Qayta tekshirib koʼring.")
    writing_revision.apply_verdict(row, index, rewrite, *verdict)
    await session.commit()
    return writing_revision.public(row)


@router.post("/submissions/{submission_id}/revision/sentences/{index}/reveal", summary="Tavsiya etilgan tuzatishni koʼrsatish")
async def reveal_sentence(submission_id: int, index: int, user: User = Depends(get_current_user),
                          session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await _revision(session, user, submission_id)
    item = _sentence(row, index)
    if item["status"] == "open" and item["attempts"] < writing_revision.REVEAL_AFTER:
        raise HTTPException(409, "Avval oʼzingiz tuzatib koʼring.")
    writing_revision.reveal(row, index)
    await session.commit()
    return writing_revision.public(row)


@router.post("/submissions/{submission_id}/revision/finish", summary="Yangilangan essening bandini baholash")
async def finish_revision(submission_id: int, req: RevisedEssayRequest, user: User = Depends(get_current_user),
                          session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    row = await _revision(session, user, submission_id)
    body = req.body.strip()
    if row.revised_body == body and row.revised_band is not None:
        return {**writing_revision.public(row), "xp_awarded": 0}
    submission = await get_writing_submission(session, submission_id=submission_id, user_id=user.id)
    if submission is None:
        raise HTTPException(404, "Bunday yozma ish topilmadi.")
    throttle_ai(user.id)
    system, prompt = writing.build_feedback_prompt(prompt=submission.prompt, body=body,
                                                   task_type=submission.task_type, target_band=user.target_band)
    raw = await writing_router._chat(system, prompt, writing_router.FEEDBACK_TEMPERATURE)
    _, feedback = writing.extract_feedback(raw)
    if feedback is None:
        raise HTTPException(502, "Yangilangan band hisoblanmadi. Qayta urinib koʼring.")
    row.revised_body = body
    row.revised_band = feedback["overall_band"]
    row.revised_criteria = {key: value["band"] for key, value in feedback["criteria"].items()}
    xp = writing_revision.REWRITE_XP if await award(session, user.id, "writing", f"rewrite:{submission_id}",
                                                    writing_revision.REWRITE_XP, study_day()) else 0
    await session.commit()
    logger.info("Writing qayta baholandi: #%s %s -> %s", submission_id, submission.band_estimate, row.revised_band)
    return {**writing_revision.public(row), "xp_awarded": xp}
