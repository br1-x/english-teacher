"""Export the offline grammar handbook (theory only) for the web/APK bundle.

Usage (from backend/, e.g. inside the backend container):
    python scripts/export_grammar_handbook.py --db /app/data/tutor.db > handbook.json

Answer keys never leave the server: questions, options, answers and their
explanations are dropped, and every nested value is scrubbed again.
"""
from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from services.grammar_course import TOPICS  # noqa: E402

STUB = "Qoida tez orada qoʼshiladi."
# Keys that carry exercises or their keys, at any depth.
FORBIDDEN = {
    "answer", "answers", "accepted", "accepted_answers", "options", "question", "questions",
    "discovery", "guided", "production", "explanation_uz", "hint_uz", "solution", "correct",
    "rubric", "check", "expected", "model_answer", "id", "kind",
}
SIGNAL_KEYS = ("signal_words", "markers", "time_markers", "signal_words_en")
COMPARE_KEYS = ("compare_with", "compare", "contrast", "compare_uz")
IELTS_KEYS = ("ielts_tip_uz", "ielts_tip", "ielts_uz", "ielts_use_uz")
NOTE_TITLES = {"forms": "Shakllar", "usage_cases_uz": "Qachon ishlatiladi: holatlar", "usage_cases": "Qachon ishlatiladi: holatlar"}
KNOWN = {"objective_uz", "formula", "formulas", "usage_uz", "examples", "mistakes", "rule_uz",
         *SIGNAL_KEYS, *COMPARE_KEYS, *IELTS_KEYS, "teaching_version"}


def scrub(value):
    """Drops forbidden keys recursively; returns None for empty results."""
    if isinstance(value, dict):
        cleaned = {k: scrub(v) for k, v in value.items() if k not in FORBIDDEN}
        cleaned = {k: v for k, v in cleaned.items() if v not in (None, "", [], {})}
        return cleaned or None
    if isinstance(value, list):
        cleaned = [scrub(v) for v in value]
        return [v for v in cleaned if v not in (None, "", [], {})] or None
    if isinstance(value, str):
        return value.strip() or None
    if isinstance(value, (int, float, bool)):
        return value
    return None


def text(value) -> str:
    if isinstance(value, str):
        return value.strip()
    if isinstance(value, list):
        return "\n".join(text(v) for v in value if text(v))
    if isinstance(value, dict):
        return " — ".join(text(v) for v in value.values() if text(v))
    return ""


def first(source: dict, keys) -> object:
    return next((source[k] for k in keys if source.get(k) not in (None, "", [], {})), None)


def examples(payload: dict, teaching: dict) -> list[dict]:
    rich = teaching.get("examples")
    if isinstance(rich, list) and rich:
        out = []
        for item in rich:
            if isinstance(item, dict) and text(item.get("en")):
                out.append({k: v for k, v in {"en": text(item.get("en")), "uz": text(item.get("uz")),
                                              "note": text(item.get("note_uz") or item.get("note"))}.items() if v})
            elif isinstance(item, str) and item.strip():
                out.append(split_example(item))
        if out:
            return out
    return [split_example(item) for item in payload.get("examples") or [] if isinstance(item, str) and item.strip()]


def split_example(line: str) -> dict:
    en, _, uz = line.partition(" — ")
    return {k: v for k, v in {"en": en.strip(), "uz": uz.strip()}.items() if v}


def mistakes(teaching: dict) -> list[dict]:
    out = []
    for item in teaching.get("mistakes") or []:
        if isinstance(item, dict) and text(item.get("wrong")) and text(item.get("right")):
            out.append({k: v for k, v in {"wrong": text(item["wrong"]), "right": text(item["right"]),
                                          "why": text(item.get("why_uz") or item.get("why"))}.items() if v})
    return out


def compare(value) -> dict | None:
    if isinstance(value, str) and value.strip():
        return {"text": value.strip()}
    if isinstance(value, dict):
        title = text(value.get("with") or value.get("topic") or value.get("title"))
        body = text(value.get("difference_uz") or value.get("explanation_uz") or value.get("uz") or value.get("text"))
        rest = scrub({k: v for k, v in value.items() if k not in {"with", "topic", "title", "difference_uz", "explanation_uz", "uz", "text"}})
        result = {k: v for k, v in {"with": title, "text": body or text(rest)}.items() if v}
        return result or None
    if isinstance(value, list):
        parts = [compare(v) for v in value]
        parts = [p for p in parts if p]
        return {"text": "\n".join(" — ".join(p.values()) for p in parts)} if parts else None
    return None


def entry(topic: dict, payload: dict | None) -> dict:
    base = {"id": topic["id"], "level": topic["level"], "title": topic["title"], "order": topic["order"]}
    if not payload:
        return {**base, "available": False, "rule": STUB}
    teaching = payload.get("teaching") if isinstance(payload.get("teaching"), dict) else {}
    signals = scrub(first(teaching, SIGNAL_KEYS))
    extra = []
    for key, value in teaching.items():
        if key in KNOWN or key in FORBIDDEN:
            continue
        cleaned = scrub(value)
        body = text(cleaned) if cleaned is not None else ""
        if body:
            title = NOTE_TITLES.get(key) or key.removesuffix("_uz").replace("_", " ").capitalize()
            extra.append({"title": title, "text": body})
    result = {
        **base,
        "available": True,
        "objective": text(teaching.get("objective_uz")),
        "rule": text(teaching.get("rule_uz")) or text(payload.get("material")) or STUB,
        "formula": text(first(teaching, ("formula", "formulas"))),
        "usage": text(teaching.get("usage_uz")),
        "examples": examples(payload, teaching),
        "mistakes": mistakes(teaching),
        "signals": [text(s) for s in signals if text(s)] if isinstance(signals, list) else
                   ([s.strip() for s in signals.split(",") if s.strip()] if isinstance(signals, str) else []),
        "compare": compare(first(teaching, COMPARE_KEYS)),
        "ielts": text(scrub(first(teaching, IELTS_KEYS))),
        "notes": extra,
    }
    return {k: v for k, v in result.items() if v not in (None, "", [], {}) or k in ("available",)}


def build(db_path: str) -> dict:
    connection = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    try:
        rows = dict(connection.execute("SELECT topic_id, payload FROM grammar_shared_lessons").fetchall())
    finally:
        connection.close()
    lessons = {}
    for topic_id, raw in rows.items():
        try:
            lessons[topic_id] = json.loads(raw) if isinstance(raw, str) else raw
        except (TypeError, ValueError):
            continue
    topics = [entry(topic, lessons.get(topic["id"])) for topic in sorted(TOPICS, key=lambda t: t["order"])]
    return {"version": 1, "topics": topics}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", required=True, help="SQLite file with grammar_shared_lessons (opened read-only)")
    parser.add_argument("--out", default="-", help="Output path, '-' for stdout")
    args = parser.parse_args()
    data = json.dumps(build(args.db), ensure_ascii=False, separators=(",", ":"))
    if args.out == "-":
        sys.stdout.write(data)
    else:
        Path(args.out).write_text(data, encoding="utf-8")
    real = sum(t["available"] for t in json.loads(data)["topics"])
    print(f"handbook: {real} lessons, {len(TOPICS) - real} stubs", file=sys.stderr)


if __name__ == "__main__":
    main()
