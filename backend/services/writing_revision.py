"""Essay rewrite loop: the learner fixes the flagged sentences themselves, then the essay is re-graded.

A revision is created when an essay is checked: the corrected examples whose original sentence
really occurs in the essay become tasks, and the phrase upgrades come along. Each rewrite is
accepted locally when it matches the suggested correction, rejected locally when nothing
changed, and otherwise judged by the AI, which gives a hint instead of the answer.
"""
from __future__ import annotations

import re
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from models import WritingRevision
from prompts import load_json_object

REWRITE_XP = 15
REVEAL_AFTER = 2  # failed attempts before the suggested correction may be shown
MAX_SENTENCE_CHARS = 600


def _plain(text: str) -> str:
    return re.sub(r"[\s\"'“”‘’.,!?;:]+", " ", text.lower()).strip()


async def create(session: AsyncSession, user_id: int, submission_id: int, feedback: dict[str, Any],
                 body: str) -> WritingRevision:
    sentences = [{"original": ex["original"], "improved": ex["improved"], "why_uz": ex["why_uz"],
                  "status": "open", "attempts": 0, "rewrite": "", "hint_uz": ""}
                 for ex in feedback["corrected_examples"] if ex["original"] in body]
    row = WritingRevision(user_id=user_id, submission_id=submission_id, sentences=sentences,
                          upgrades=feedback["phrase_upgrades"])
    session.add(row)
    await session.commit()
    return row


def public(row: WritingRevision) -> dict[str, Any]:
    """Revision state; the suggested correction stays hidden until accepted or revealed."""
    return {
        "submission_id": row.submission_id,
        "sentences": [{"index": index, "original": item["original"], "why_uz": item["why_uz"],
                       "status": item["status"], "attempts": item["attempts"], "rewrite": item["rewrite"],
                       "hint_uz": item["hint_uz"], "can_reveal": item["attempts"] >= REVEAL_AFTER,
                       "improved": item["improved"] if item["status"] != "open" else None}
                      for index, item in enumerate(row.sentences)],
        "upgrades": row.upgrades,
        "revised_body": row.revised_body,
        "revised_band": row.revised_band,
        "revised_criteria": row.revised_criteria,
    }


def quick_verdict(item: dict[str, Any], rewrite: str) -> tuple[bool, str] | None:
    """Accept/reject without the AI when the answer is obvious; None means ask the AI."""
    said = _plain(rewrite)
    if said == _plain(item["original"]):
        return False, "Gap oʼzgarmadi. Izohni qayta oʼqing va xatoni tuzating."
    if said == _plain(item["improved"]):
        return True, "Toʼgʼri! Aynan shunday."
    return None


CHECK_SYSTEM = """You are an IELTS Writing teacher for an Uzbek learner. The learner rewrote one \
of their own sentences after feedback. Accept the rewrite when it fixes the problem and is \
grammatically correct and natural, even if it differs from the suggested correction. When it \
is not yet right, give a short hint in Uzbek (Latin script) that points at what is still \
wrong without writing the full corrected sentence."""


def build_check_prompt(item: dict[str, Any], rewrite: str) -> tuple[str, str]:
    user = f"""Original sentence from the essay: {item['original']}
The problem (teacher's note, Uzbek): {item['why_uz'] or "(no note)"}
One possible correction: {item['improved']}
The learner's rewrite: {rewrite}

Return ONLY JSON: {{"accepted": true or false, "feedback_uz": "short praise or a hint"}}"""
    return CHECK_SYSTEM, user


def parse_check(raw: str) -> tuple[bool, str] | None:
    data = load_json_object(raw)
    if not isinstance(data, dict) or not isinstance(data.get("accepted"), bool):
        return None
    return data["accepted"], str(data.get("feedback_uz") or "").strip()


def apply_verdict(row: WritingRevision, index: int, rewrite: str, accepted: bool, note: str) -> None:
    sentences = [dict(item) for item in row.sentences]
    item = sentences[index]
    item["rewrite"] = rewrite
    if accepted:
        item["status"] = "accepted"
        item["hint_uz"] = note or "Toʼgʼri!"
    else:
        item["attempts"] += 1
        item["hint_uz"] = note or "Hali toʼliq emas — izohga yana bir bor qarang."
    row.sentences = sentences


def reveal(row: WritingRevision, index: int) -> None:
    sentences = [dict(item) for item in row.sentences]
    if sentences[index]["status"] == "open":
        sentences[index]["status"] = "revealed"
    row.sentences = sentences
