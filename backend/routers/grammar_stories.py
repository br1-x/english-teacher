"""Grammar stories: read a short dialogue with Selfi and answer the questions between its lines."""
from __future__ import annotations

import uuid
from copy import deepcopy

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import GrammarSharedLesson, GrammarStory, LearningAttempt, User
from services import drill_quality, grammar_mastery, grammar_review, grammar_stories, xp
from services.ai_rate_limit import throttle_ai
from services.daily_vocabulary import user_lock
from services.grammar_course import BY_ID
from services.ollama_client import OllamaError
from services.study_clock import study_day

router = APIRouter(prefix="/api/grammar", tags=["grammar"])
KIND = "grammar_story"


class StoryAnswer(BaseModel):
    attempt_id: str = Field(max_length=40)
    question_id: int = Field(ge=1, le=grammar_stories.MAX_QUESTIONS)
    answer: str = Field(min_length=1, max_length=200)


class StoryReport(BaseModel):
    attempt_id: str = Field(max_length=40)
    target: Literal["line", "question"]
    item_id: int = Field(ge=1, le=grammar_stories.MAX_LINES)
    reason: Literal["translation", "answer", "meaningless", "other"]
    comment: str = Field(default="", max_length=drill_quality.COMMENT_MAX)


def _topic(topic_id: str) -> dict:
    topic = BY_ID.get(topic_id)
    if not topic:
        raise HTTPException(404, "Mavzu topilmadi.")
    return topic


def _view(attempt: LearningAttempt, topic: dict) -> dict:
    story = attempt.payload["story"]
    answers = attempt.payload.get("answers", {})
    return dict(attempt_id=attempt.id, topic_id=topic["id"], topic_title=topic["title"], level=topic["level"],
                story=grammar_stories.public_story(story), answers=answers,
                done=len(answers) == len(story["questions"]), xp=attempt.payload.get("xp", 0))


async def _cached_story(session: AsyncSession, topic: dict, user_id: int) -> dict:
    row = await session.get(GrammarStory, topic["id"])
    if row and row.version == grammar_stories.STORY_VERSION:
        return row.payload
    throttle_ai(user_id)
    async with grammar_stories.topic_lock(topic["id"]):
        row = await session.get(GrammarStory, topic["id"])
        if row and row.version == grammar_stories.STORY_VERSION:
            return row.payload
        shared = await session.get(GrammarSharedLesson, topic["id"])
        teaching = (shared.payload or {}).get("teaching") if shared else None
        try:
            story = await grammar_stories.generate_story(topic["title"], topic["level"], teaching)
        except (OllamaError, ValueError) as exc:
            raise HTTPException(503, "Hikoyani hozir tayyorlab boʼlmadi. Birozdan keyin qayta urinib koʼring.") from exc
        if row:
            row.payload, row.version = story, grammar_stories.STORY_VERSION
        else:
            session.add(GrammarStory(topic_id=topic["id"], version=grammar_stories.STORY_VERSION, payload=story))
        await session.commit()
        return story


@router.post("/{topic_id}/story", summary="Grammatika hikoyasi: boshlash yoki davom ettirish")
async def open_story(topic_id: str, user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_session)):
    topic = _topic(topic_id)
    attempt = await session.scalar(select(LearningAttempt).where(
        LearningAttempt.user_id == user.id, LearningAttempt.kind == KIND, LearningAttempt.topic_id == topic_id)
        .order_by(LearningAttempt.created_at.desc()).limit(1))
    if attempt:
        return _view(attempt, topic)
    story = await _cached_story(session, topic, user.id)
    async with user_lock(user.id):
        # A second tab may have started the story meanwhile.
        attempt = await session.scalar(select(LearningAttempt).where(
            LearningAttempt.user_id == user.id, LearningAttempt.kind == KIND, LearningAttempt.topic_id == topic_id))
        if not attempt:
            # The attempt keeps its own copy, so a regenerated story never mixes with earlier answers.
            attempt = LearningAttempt(id=uuid.uuid4().hex, user_id=user.id, kind=KIND, topic_id=topic_id,
                                      level=topic["level"], payload=dict(story=deepcopy(story), answers={}))
            session.add(attempt)
            await session.commit()
        return _view(attempt, topic)


@router.post("/{topic_id}/story/answer", summary="Hikoya savoliga javob")
async def answer_story(topic_id: str, req: StoryAnswer, user: User = Depends(get_current_user),
                       session: AsyncSession = Depends(get_session)):
    topic = _topic(topic_id)
    async with user_lock(user.id):
        attempt = await session.scalar(select(LearningAttempt).where(
            LearningAttempt.id == req.attempt_id, LearningAttempt.user_id == user.id,
            LearningAttempt.kind == KIND, LearningAttempt.topic_id == topic_id))
        if not attempt:
            raise HTTPException(404, "Hikoya topilmadi.")
        payload = deepcopy(attempt.payload)
        question = next((q for q in payload["story"]["questions"] if q["id"] == req.question_id), None)
        if not question:
            raise HTTPException(404, "Savol topilmadi.")
        if req.answer not in question["options"]:
            raise HTTPException(422, "Variantlardan birini tanlang.")
        answers = payload.setdefault("answers", {})
        feedback = answers.get(str(question["id"]))
        if feedback is None:
            # Only the first answer counts: a retry returns the same verdict and never awards twice.
            feedback = grammar_stories.grade(question, req.answer)
            answers[str(question["id"])] = feedback
            if not feedback["correct"]:
                await grammar_review.record_drill_mistake(session, user.id, topic_id, grammar_stories.as_drill(question))
            if len(answers) == len(payload["story"]["questions"]):
                today = study_day()
                if await xp.award(session, user.id, KIND, topic_id, grammar_stories.STORY_XP, today):
                    payload["xp"] = grammar_stories.STORY_XP
                # A finished story is practice of its topic: it repairs a cracked topic and can earn a crown.
                correct = sum(1 for item in answers.values() if item["correct"])
                payload["mastery"] = await grammar_mastery.record_session(
                    session, user.id, topic_id, attempt.id, "story", correct, len(answers), today)
            attempt.payload = payload
            await session.commit()
        view = _view(attempt, topic)
        return dict(feedback, done=view["done"], xp=view["xp"], mastery=attempt.payload.get("mastery"),
                    correct_count=sum(1 for a in view["answers"].values() if a["correct"]))


@router.post("/{topic_id}/story/report", summary="Hikoyadagi xato haqida xabar berish")
async def report_story(topic_id: str, req: StoryReport, user: User = Depends(get_current_user),
                       session: AsyncSession = Depends(get_session)):
    """A line or question of the learner's own story copy goes to the admin quality review."""
    _topic(topic_id)
    async with user_lock(user.id):
        attempt = await session.scalar(select(LearningAttempt).where(
            LearningAttempt.id == req.attempt_id, LearningAttempt.user_id == user.id,
            LearningAttempt.kind == KIND, LearningAttempt.topic_id == topic_id))
        if not attempt:
            raise HTTPException(404, "Hikoya topilmadi.")
        kind = "story_line" if req.target == "line" else "story_question"
        item = next((i for i in drill_quality.story_items(attempt.payload["story"])
                     if i["kind"] == kind and i["id"] == req.item_id), None)
        if item is None:
            raise HTTPException(404, "Bu qism topilmadi.")
        await drill_quality.record_report(session, user.id, topic_id, item, req.reason, req.comment,
                                          key=drill_quality.story_key(item))
        await session.commit()
    return {"ok": True}
