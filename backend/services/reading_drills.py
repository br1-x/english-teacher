"""Question-type practice: one question group of an imported Reading test, with its passage.

Groups are classified when the bank loads, from the group's instructions and its fields, so the
bank never needs re-importing. A drill shows the whole passage, but only the fields of its own
questions; answers are graded on the server by `reading_bank.grade` (`crud.check_answer`).
"""
from __future__ import annotations

import re
from typing import Any

from bs4 import BeautifulSoup, Tag

from services import reading_bank

KINDS: dict[str, str] = {
    "tfng": "True / False / Not Given",
    "ynng": "Yes / No / Not Given",
    "headings": "Matching headings",
    "multiple_choice": "Multiple choice",
    "gap_fill": "Gap fill / Summary",
    "matching_information": "Matching information",
    "matching_features": "Matching features",
    "sentence_endings": "Sentence endings",
    "short_answer": "Short answer",
}
XP = 5
FIELD = re.compile(r"^q(\d+(?:_\d+)*)$")
TITLE_RANGE = re.compile(r"Questions?\s+(\d+)(?:\s*(?:[-–—]|to|and)\s*(\d+))?", re.I)
INSTRUCTION_CHARS = 600


def _numbers(name: str) -> list[str]:
    match = FIELD.match(name or "")
    return match.group(1).split("_") if match else []


def _fields(root: Tag) -> list[Tag]:
    return [node for node in root.find_all(["input", "select"]) if _numbers(node.get("name") or "")]


def _instructions(group: Tag) -> str:
    """Text before the first question or field: the title and the task instructions."""
    pieces: list[str] = []
    for node in group.descendants:
        if isinstance(node, Tag) and (node.name in ("input", "select") or "question" in (node.get("class") or [])):
            break
        if isinstance(node, str):
            pieces.append(node)
    return " ".join(" ".join(pieces).split())[:INSTRUCTION_CHARS]


def _title_numbers(text: str) -> list[str]:
    match = TITLE_RANGE.search(text)
    if not match:
        return []
    first, last = int(match.group(1)), int(match.group(2) or match.group(1))
    if "and" in match.group(0).lower():
        return [str(first), str(last)]
    return [str(n) for n in range(first, last + 1)] if 0 <= last - first < 20 else [str(first)]


def classify(instructions: str, fields: list[Tag], fields_in_passage: bool) -> str | None:
    """IELTS question type from the instructions, falling back to the kind of fields."""
    text = instructions.lower()
    values = {str(f.get("value") or "").upper() for f in fields if f.name == "input" and f.get("type") in ("radio", "checkbox")}
    kinds = {"select" if f.name == "select" else "text" if (f.get("type") or "text") == "text" else "choice"
             for f in fields}
    if "YES" in values or re.search(r"\byes\b[^.]*\bnot given\b", text):
        return "ynng"
    if "TRUE" in values or "NOT GIVEN" in values or re.search(r"\btrue\b[^.]*\bnot given\b", text):
        return "tfng"
    if "heading" in text or (fields_in_passage and not fields):
        return "headings"
    if "ending" in text:
        return "sentence_endings"
    if re.search(r"which (paragraph|section)|(paragraph|section)s? contains?", text):
        return "matching_information"
    if "answer the question" in text and "text" in kinds:
        return "short_answer"
    if re.search(r"\bcomplete\b", text) or kinds == {"text"}:
        return "gap_fill"
    if re.search(r"\bmatch\b|\bwith the correct\b|\blist of\b", text) or kinds == {"select"}:
        return "matching_features"
    if re.search(r"choose the correct letter|choose (two|three|four|the correct|the best)", text) or "choice" in kinds:
        return "multiple_choice"
    return None


def _drills_for(test: dict[str, Any]) -> list[dict[str, Any]]:
    drills: list[dict[str, Any]] = []
    answers: dict[str, str] = test["answers"]
    for part in test["parts"]:
        passage_numbers = {n for f in _fields(BeautifulSoup(part["passage_html"], "html.parser")) for n in _numbers(f["name"])}
        soup = BeautifulSoup(part["questions_html"], "html.parser")
        claimed: set[str] = set()
        for group in soup.select(".question-group"):
            fields = _fields(group)
            own = [n for f in fields for n in _numbers(f["name"])]
            instructions = _instructions(group)
            numbers = own or [n for n in _title_numbers(instructions) if n in passage_numbers]
            if not numbers and group.select_one(".rb-list"):
                # Heading lists whose gaps live in the passage and whose title has no range.
                numbers = sorted(passage_numbers - claimed, key=int)
            numbers = sorted({n for n in numbers if n in answers} - claimed, key=int)
            kind = classify(instructions, fields, bool(numbers) and not own)
            if not numbers or kind is None:
                continue
            claimed.update(numbers)
            drills.append({"id": f"{test['id']}.{part['number']}.{numbers[0]}", "kind": kind, "test_id": test["id"],
                           "part": part["number"], "numbers": numbers, "questions_html": str(group)})
    return drills


_cache: tuple[int, tuple[dict[str, Any], ...]] | None = None


def drills() -> tuple[dict[str, Any], ...]:
    """Every drill of the loaded bank, rebuilt only when the bank itself is reloaded."""
    global _cache
    data = reading_bank.bank()
    if _cache is None or _cache[0] != id(data):
        _cache = (id(data), tuple(drill for test in data["tests"] for drill in _drills_for(test)))
    return _cache[1]


def get_drill(drill_id: str) -> dict[str, Any] | None:
    return next((d for d in drills() if d["id"] == drill_id), None)


def kind_counts() -> dict[str, int]:
    counts = {kind: 0 for kind in KINDS}
    for drill in drills():
        counts[drill["kind"]] += 1
    return counts


def _passage_for(part: dict[str, Any], numbers: list[str]) -> str:
    """The passage with only this drill's gaps (heading gaps of other drills are removed)."""
    soup = BeautifulSoup(part["passage_html"], "html.parser")
    for field in _fields(soup):
        if not set(_numbers(field["name"])) <= set(numbers):
            field.decompose()
    return str(soup)


def _sub_test(drill: dict[str, Any]) -> dict[str, Any]:
    """A one-group test that `reading_bank` grades and reviews like a full one."""
    test = reading_bank.get_test(drill["test_id"])
    if test is None:
        raise LookupError(drill["id"])
    part = next(p for p in test["parts"] if p["number"] == drill["part"])
    explanations = test.get("explanations") or {}
    return {
        "test": test, "part": part,
        "parts": [{"number": part["number"], "passage_html": _passage_for(part, drill["numbers"]),
                   "questions_html": drill["questions_html"]}],
        "answers": {n: test["answers"][n] for n in drill["numbers"]},
        "explanations": {n: explanations[n] for n in drill["numbers"] if n in explanations},
    }


def public_drill(drill: dict[str, Any]) -> dict[str, Any]:
    sub = _sub_test(drill)
    test, part = sub["test"], sub["part"]
    return {"id": drill["id"], "kind": drill["kind"], "kind_label": KINDS[drill["kind"]], "test_id": test["id"],
            "test_label": test["label"], "part": part["number"], "title": part["title"], "passage_html": sub["parts"][0]["passage_html"],
            "questions_html": drill["questions_html"], "questions": [int(n) for n in drill["numbers"]],
            "source_name": test["source_name"], "source_url": test["source_url"]}


def grade(drill: dict[str, Any], raw: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    """(clean answers, graded review with explanations) for one drill."""
    sub = _sub_test(drill)
    answers = reading_bank.clean_answers(sub, raw)
    graded = reading_bank.grade(sub, answers)
    return answers, reading_bank.review(sub, {key: graded[key] for key in ("results", "correct", "total")})
