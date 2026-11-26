"""Learner reports about faulty grammar drills and the admin quality review."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user, require_admin
from models import User
from routers.grammar import owned_attempt
from services import drill_quality, grammar_drills
from services.daily_vocabulary import user_lock
from services.ollama_client import OllamaError

router = APIRouter(tags=["grammar"])


class DrillReportRequest(BaseModel):
    attempt_id: str = Field(max_length=40)
    drill_id: int = Field(ge=1, le=grammar_drills.MAX_ID)
    reason: Literal["translation", "answer", "meaningless", "other"]
    comment: str = Field(default="", max_length=drill_quality.COMMENT_MAX)


class DismissRequest(BaseModel):
    drill_key: str = Field(min_length=1, max_length=drill_quality.KEY_MAX)


@router.post("/api/grammar/{topic_id}/drill/report")
async def report_drill(topic_id: str, req: DrillReportRequest, user: User = Depends(get_current_user),
                       session: AsyncSession = Depends(get_session)):
    """Flags a drill of the learner's own lesson; a repeat report updates the same row."""
    async with user_lock(user.id):
        attempt = await owned_attempt(session, user, topic_id, req.attempt_id)
        drill = next((d for d in grammar_drills.all_drills(attempt.payload) if d["id"] == req.drill_id), None)
        if drill is None:
            raise HTTPException(404, "Mashq topilmadi.")
        await drill_quality.record_report(session, user.id, topic_id, drill, req.reason, req.comment)
        await session.commit()
    return {"ok": True}


@router.get("/api/admin/drill-reports")
async def drill_reports(_admin: User = Depends(require_admin), session: AsyncSession = Depends(get_session)):
    """Open reports grouped by topic and drill, with the drill content and its answer (admins only)."""
    return {"groups": await drill_quality.open_reports(session), "reasons": list(drill_quality.REASONS)}


@router.post("/api/admin/drill-reports/{topic_id}/regenerate")
async def regenerate(topic_id: str, _admin: User = Depends(require_admin),
                     session: AsyncSession = Depends(get_session)):
    try:
        return await drill_quality.regenerate_topic(session, topic_id)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from exc
    except OllamaError as exc:
        raise HTTPException(503, "AI hozir javob bermayapti. Keyinroq urinib koʼring.") from exc
    except ValueError as exc:
        raise HTTPException(502, f"Mashqlar sifat tekshiruvidan oʼtmadi: {exc}") from exc


@router.post("/api/admin/drill-reports/{topic_id}/regenerate-story")
async def regenerate_story(topic_id: str, _admin: User = Depends(require_admin),
                           session: AsyncSession = Depends(get_session)):
    try:
        return await drill_quality.regenerate_story(session, topic_id)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from exc
    except OllamaError as exc:
        raise HTTPException(503, "AI hozir javob bermayapti. Keyinroq urinib koʼring.") from exc
    except ValueError as exc:
        raise HTTPException(502, f"Hikoya sifat tekshiruvidan oʼtmadi: {exc}") from exc


@router.post("/api/admin/drill-reports/{topic_id}/dismiss")
async def dismiss(topic_id: str, req: DismissRequest, _admin: User = Depends(require_admin),
                  session: AsyncSession = Depends(get_session)):
    resolved = await drill_quality.resolve(session, topic_id, req.drill_key)
    await session.commit()
    return {"topic_id": topic_id, "resolved": resolved}
