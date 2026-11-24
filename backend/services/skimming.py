"""Skimming speed: a Reading bank passage is readable for about a minute, then hidden.

The learner then answers main-idea questions. The questions are written once per passage by the
shared AI provider and cached in `reading_skim_sets`; each round keeps its own snapshot with the
answer key in `reading_skim_attempts`, and the key reaches the client only after submitting.
Without a provider the round falls back to a "best title" question built from the bank itself.
"""
from __future__ import annotations

import datetime as dt
import logging
import random
from typing import Any

from bs4 import BeautifulSoup
from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from models import ReadingSkimSet
from prompts import load_json_object
from services import reading_bank
from services.ollama_client import OllamaError, ollama

logger = logging.getLogger(__name__)

VERSION = 1
QUESTIONS = 3
OPTIONS = 4
XP = 10
BASE_SECONDS = 60
MAX_SECONDS = 90
PROMPT_CHARS = 7000

SYSTEM = (
    "You are an IELTS Academic Reading examiner. You write skimming questions: they test the GIST "
    "of a passage (main idea, the writer's purpose, the best title, what the passage mainly describes), "
    "never a detail, number or name that needs scanning. Reply with JSON only."
)
PROMPT = """Passage:
\"\"\"
{text}
\"\"\"

Write exactly {count} multiple-choice questions a learner can answer after skimming this passage for one minute.
Each question has {options} short options (max 18 words); exactly one is correct, the others are plausible but
clearly narrower, broader or off-topic. Include one "best title" question and one "writer's main purpose" question.
Add a one-sentence explanation in Uzbek (Latin script) for each.

JSON: {{"questions": [{{"question": "...", "options": ["...", "...", "...", "..."], "answer": 0, "explanation_uz": "..."}}]}}"""


def now_utc() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


def passages() -> list[tuple[dict[str, Any], dict[str, Any]]]:
    """Every (test, part) of the bank; a passage that also appears in a full test is used once."""
    seen: set[str] = set()
    found = []
    for test in reading_bank.bank()["tests"]:
        for part in test["parts"]:
            key = part["title"].strip().lower()
            if key in seen:
                continue
            seen.add(key)
            found.append((test, part))
    return found


def find(test_id: str, part_number: int) -> tuple[dict[str, Any], dict[str, Any]] | None:
    test = reading_bank.get_test(test_id)
    part = next((p for p in test["parts"] if p["number"] == part_number), None) if test else None
    return (test, part) if part else None


def reading_html(part: dict[str, Any]) -> str:
    """The passage without its title (a title question would be given away) or any answer fields."""
    soup = BeautifulSoup(part["passage_html"], "html.parser")
    for node in soup.find_all(["input", "select"]):
        node.decompose()
    heading = soup.find(["h2", "h3"])
    if heading is not None:
        heading.decompose()
    return str(soup)


def passage_text(part: dict[str, Any]) -> str:
    return " ".join(BeautifulSoup(reading_html(part), "html.parser").get_text(" ").split())


def read_seconds(text: str) -> int:
    """About a minute; long passages get up to 90 s (skimming runs at roughly 700 words a minute)."""
    words = len(text.split())
    return max(BASE_SECONDS, min(MAX_SECONDS, BASE_SECONDS + (words - 700) // 20))


def validate(data: Any) -> list[dict[str, Any]]:
    rows = data.get("questions") if isinstance(data, dict) else None
    if not isinstance(rows, list) or len(rows) < QUESTIONS:
        raise ValueError("questions")
    clean = []
    for row in rows[:QUESTIONS]:
        question, options, answer = row.get("question"), row.get("options"), row.get("answer")
        if not isinstance(question, str) or not 5 <= len(question.strip()) <= 300:
            raise ValueError("question")
        if not isinstance(options, list) or len(options) != OPTIONS or \
                any(not isinstance(o, str) or not 1 <= len(o.strip()) <= 200 for o in options) or \
                len({o.strip().lower() for o in options}) != OPTIONS:
            raise ValueError("options")
        if not isinstance(answer, int) or isinstance(answer, bool) or not 0 <= answer < OPTIONS:
            raise ValueError("answer")
        why = row.get("explanation_uz")
        clean.append({"question": question.strip(), "options": [o.strip() for o in options], "answer": answer,
                      "explanation_uz": why.strip()[:400] if isinstance(why, str) else ""})
    return clean


def shuffled(questions: list[dict[str, Any]], rng: random.Random) -> list[dict[str, Any]]:
    """Models favour option A; every round reorders the options and moves the key with them."""
    result = []
    for question in questions:
        order = list(range(len(question["options"])))
        rng.shuffle(order)
        result.append({**question, "options": [question["options"][i] for i in order],
                       "answer": order.index(question["answer"])})
    return result


def title_question(test: dict[str, Any], part: dict[str, Any], rng: random.Random) -> list[dict[str, Any]]:
    """Offline fallback: pick the passage's real title among three other bank titles."""
    own = part["title"].strip()
    others = sorted({p["title"].strip() for _, p in passages()} - {own})
    if len(others) < OPTIONS - 1 or own.lower().startswith("passage"):
        return []
    options = [own, *rng.sample(others, OPTIONS - 1)]
    return [{"question": "Which title best fits the passage?", "options": options, "answer": 0,
             "explanation_uz": "Bu matnning asl sarlavhasi — u butun matn mazmunini qamraydi."}]


async def question_set(session: AsyncSession, test: dict[str, Any], part: dict[str, Any]) -> list[dict[str, Any]]:
    """Cached AI questions for a passage, generated on first use; [] when none can be made."""
    cached = await session.scalar(select(ReadingSkimSet.questions).where(
        ReadingSkimSet.test_id == test["id"], ReadingSkimSet.part == part["number"], ReadingSkimSet.version == VERSION))
    if cached:
        return list(cached)
    prompt = PROMPT.format(text=passage_text(part)[:PROMPT_CHARS], count=QUESTIONS, options=OPTIONS)
    try:
        raw = await ollama.chat([{"role": "system", "content": SYSTEM}, {"role": "user", "content": prompt}],
                                temperature=0.3)
        questions = validate(load_json_object(raw or ""))
    except (OllamaError, ValueError, AttributeError) as exc:
        logger.warning("Skimming questions for %s/%s not generated: %s", test["id"], part["number"], exc)
        return []
    await session.execute(insert(ReadingSkimSet).values(
        test_id=test["id"], part=part["number"], version=VERSION, questions=questions).on_conflict_do_nothing())
    await session.commit()
    return questions


def public_questions(questions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [{"question": q["question"], "options": q["options"]} for q in questions]


def grade(questions: list[dict[str, Any]], picks: list[Any]) -> dict[str, Any]:
    results = []
    for index, question in enumerate(questions):
        pick = picks[index] if index < len(picks) else None
        pick = pick if isinstance(pick, int) and not isinstance(pick, bool) and 0 <= pick < len(question["options"]) else None
        results.append({**question, "pick": pick, "correct": pick == question["answer"]})
    return {"results": results, "correct": sum(1 for r in results if r["correct"]), "total": len(results)}

