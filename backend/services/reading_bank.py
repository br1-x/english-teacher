"""Imported IELTS Reading practice tests (data/reading/bank.json, scripts/import_reading_bank.py).

The bank holds sanitized passage/question HTML, the answer key and per-question explanations.
Answer keys and explanations never reach the client before the learner submits; grading uses
`crud.check_answer`, the backend source of truth.
"""
from __future__ import annotations

import json
import logging
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

from config import settings
from crud import check_answer
from services.mock import READING_BANDS, band_for

logger = logging.getLogger(__name__)

BANK_PATH = Path(settings.data_dir) / "reading" / "bank.json"
TFNG = {"TRUE", "FALSE", "NOT GIVEN", "YES", "NO"}
XP = {"passage": 20, "full": 60}
MAX_ANSWER_LENGTH = 80


@lru_cache(maxsize=1)
def bank() -> dict[str, Any]:
    try:
        data = json.loads(BANK_PATH.read_text(encoding="utf-8"))
        tests = [t for t in data.get("tests") or [] if t.get("parts") and t.get("answers")]
    except FileNotFoundError:
        return {"source": None, "tests": []}
    except (OSError, ValueError, TypeError, AttributeError):
        logger.exception("Reading banki oʼqilmadi: %s", BANK_PATH)
        return {"source": None, "tests": []}
    return {"source": data.get("source"), "tests": tests}


def reload_bank() -> None:
    bank.cache_clear()


def get_test(test_id: str) -> dict[str, Any] | None:
    return next((t for t in bank()["tests"] if t["id"] == test_id), None)


def summary(test: dict[str, Any]) -> dict[str, Any]:
    return {"id": test["id"], "kind": test["kind"], "label": test["label"], "title": test["title"],
            "minutes": test["minutes"], "question_count": test["question_count"],
            "source_name": test["source_name"], "source_url": test["source_url"]}


def public_test(test: dict[str, Any]) -> dict[str, Any]:
    """The test without its answer key or explanations."""
    return {**summary(test), "parts": [
        {"number": p["number"], "title": p["title"], "passage_html": p["passage_html"],
         "questions_html": p["questions_html"], "questions": p["questions"]} for p in test["parts"]]}


def groups(test: dict[str, Any]) -> list[list[str]]:
    """Questions sharing one tick list ('q11_12_13'): each correct letter scores one mark."""
    found: list[list[str]] = []
    for part in test["parts"]:
        for name in re.findall(r'name="q(\d+(?:_\d+)+)"', part["passage_html"] + part["questions_html"]):
            numbers = name.split("_")
            if numbers not in found:
                found.append(numbers)
    return found


def _clean(value: Any) -> str:
    return " ".join(str(value or "").split())[:MAX_ANSWER_LENGTH]


def clean_answers(test: dict[str, Any], raw: dict[str, Any]) -> dict[str, Any]:
    """Only known question keys; group keys ('11_12_13') hold a list of letters."""
    known = set(test["answers"])
    group_keys = {"_".join(g) for g in groups(test)}
    answers: dict[str, Any] = {}
    for key, value in (raw or {}).items():
        key = str(key)
        if key in group_keys and isinstance(value, list):
            answers[key] = sorted({_clean(v).upper() for v in value if _clean(v)})[:len(key.split("_"))]
        elif key in known and not isinstance(value, (list, dict)):
            text = _clean(value)
            if text:
                answers[key] = text
    return answers


def grade(test: dict[str, Any], answers: dict[str, Any]) -> dict[str, Any]:
    key: dict[str, str] = test["answers"]
    results: dict[str, dict[str, Any]] = {}
    grouped: set[str] = set()
    for numbers in groups(test):
        grouped.update(numbers)
        expected = [key[n] for n in numbers if n in key]
        chosen = list(answers.get("_".join(numbers)) or [])
        hits = [letter for letter in chosen if any(check_answer("multiple_choice", letter, e) for e in expected)]
        misses = [letter for letter in chosen if letter not in hits]
        remaining = [e for e in expected if not any(check_answer("multiple_choice", h, e) for h in hits)]
        # Correct letters fill the group's questions first, then the wrong picks.
        for number in numbers:
            if number not in key:
                continue
            if hits:
                letter = hits.pop(0)
                results[number] = {"given": letter, "correct": True,
                                   "expected": next(e for e in expected if check_answer("multiple_choice", letter, e))}
            else:
                results[number] = {"given": misses.pop(0) if misses else None, "correct": False,
                                   "expected": remaining.pop(0) if remaining else key[number]}
    for number, expected in key.items():
        if number in grouped:
            continue
        given = answers.get(number)
        kind = "true_false_not_given" if expected.upper() in TFNG else "fill_blank"
        results[number] = {"given": given, "correct": bool(given) and check_answer(kind, given, expected),
                           "expected": expected}
    ordered = dict(sorted(results.items(), key=lambda item: int(item[0])))
    correct = sum(1 for r in ordered.values() if r["correct"])
    total = len(ordered)
    raw40 = round(correct * 40 / total) if total else 0
    return {"results": ordered, "correct": correct, "total": total, "raw40": raw40,
            "band": band_for(raw40, READING_BANDS) if total else None}


def review(test: dict[str, Any], graded: dict[str, Any]) -> dict[str, Any]:
    explanations = test.get("explanations") or {}
    return {**graded, "results": {n: {**r, **{"explanation": explanations.get(n)}} for n, r in graded["results"].items()}}
