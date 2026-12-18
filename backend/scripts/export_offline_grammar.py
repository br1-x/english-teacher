"""Export offline grammar lesson teaching content for the web/APK bundle.

Usage (from the repository root, before the APK build):
    python3 backend/scripts/export_offline_grammar.py [--out DIR]

Reads backend/curriculum/grammar_lessons/<topic_id>.json and writes
web/public/offline/grammar/<topic_id>.json plus index.json ([{id, level, title, order}]).

Answer keys never leave the server. Output is built from an allowlist of
teaching fields only: questions, drills, discovery, guided, production and
every `answer`, `alternatives`, `correction`, `wrong_index` are dropped. A
final recursive scrub removes forbidden keys even if they appear later.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
SOURCE_DIR = BACKEND_DIR / "curriculum" / "grammar_lessons"
DEFAULT_OUT = REPO_ROOT / "web" / "public" / "offline" / "grammar"

LEVEL_RANK = {"A1": 0, "A2": 1, "B1": 2, "B2": 3, "C1": 4}

# Keys that reveal an answer or a drill. Removed at every depth.
FORBIDDEN = {
    "answer", "answers", "accepted", "alternatives", "correction", "wrong_index",
    "drills", "questions", "discovery", "guided", "production", "solution", "model_answer",
}

TEACHING_TEXT_KEYS = ("objective_uz", "formula", "usage_uz", "explanation_uz", "ielts_tip_uz")
TEACHING_LIST_KEYS = ("usage_cases_uz", "signal_words")
FORM_KEYS = ("label_uz", "pattern", "example")
EXAMPLE_KEYS = ("en", "uz", "note_uz")
MISTAKE_KEYS = ("wrong", "right", "why_uz")


def _pick(src: dict, keys: tuple[str, ...]) -> dict:
    return {k: src[k] for k in keys if isinstance(src.get(k), str) and src[k].strip()}


def _rows(items, keys: tuple[str, ...]) -> list[dict]:
    rows = []
    for item in items or []:
        if isinstance(item, dict):
            row = _pick(item, keys)
            if row:
                rows.append(row)
    return rows


def _strings(items) -> list[str]:
    return [s.strip() for s in items or [] if isinstance(s, str) and s.strip()]


def build_lesson(topic_id: str, raw: dict) -> dict:
    """Allowlist projection of one curriculum file (no exercises, no answer keys)."""
    teaching = raw.get("teaching") or {}
    compare = teaching.get("compare") or {}
    lesson = {
        "id": topic_id,
        "level": topic_id.split("-", 1)[0].upper(),
        "title": str(raw.get("title", "")).strip(),
        "material": str(raw.get("material", "")).strip(),
        "examples": _strings(raw.get("examples")),
        "teaching": {
            **_pick(teaching, TEACHING_TEXT_KEYS),
            "forms": _rows(teaching.get("forms"), FORM_KEYS),
            "usage_cases_uz": _strings(teaching.get("usage_cases_uz")),
            "signal_words": _strings(teaching.get("signal_words")),
            "examples": _rows(teaching.get("examples"), EXAMPLE_KEYS),
            "mistakes": _rows(teaching.get("mistakes"), MISTAKE_KEYS),
        },
    }
    if isinstance(compare, dict) and compare:
        compare_block = {
            **_pick(compare, ("topic", "explanation_uz")),
            "examples": _rows(compare.get("examples"), ("en", "uz")),
        }
        if compare_block.get("topic") or compare_block.get("explanation_uz"):
            lesson["teaching"]["compare"] = compare_block
    return _scrub(lesson)


def _scrub(value):
    """Recursively drops forbidden keys and empty values."""
    if isinstance(value, dict):
        cleaned = {k: _scrub(v) for k, v in value.items() if k not in FORBIDDEN}
        return {k: v for k, v in cleaned.items() if v not in (None, "", [], {})}
    if isinstance(value, list):
        return [v for v in (_scrub(x) for x in value) if v not in (None, "", [], {})]
    return value


def _syllabus_order() -> dict[str, int]:
    """Topic order from services.grammar_course when importable; empty otherwise."""
    sys.path.insert(0, str(BACKEND_DIR))
    try:
        from services.grammar_course import TOPICS  # noqa: WPS433
    except Exception:  # fastapi or settings missing: fall back to file order
        return {}
    finally:
        sys.path.pop(0)
    return {t["id"]: t["order"] for t in TOPICS}


def export(out_dir: Path = DEFAULT_OUT, source_dir: Path = SOURCE_DIR) -> list[dict]:
    files = sorted(source_dir.glob("*.json"))
    if not files:
        raise SystemExit(f"No grammar lesson files found in {source_dir}")

    syllabus = _syllabus_order()
    lessons = []
    for path in files:
        topic_id = path.stem
        raw = json.loads(path.read_text(encoding="utf-8"))
        lessons.append(build_lesson(topic_id, raw))

    lessons.sort(key=lambda l: (
        LEVEL_RANK.get(l["level"], 99), syllabus.get(l["id"], 10_000), l["id"],
    ))

    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.json"):
        old.unlink()

    index = []
    for position, lesson in enumerate(lessons, start=1):
        (out_dir / f"{lesson['id']}.json").write_text(
            json.dumps(lesson, ensure_ascii=False, separators=(",", ":")), encoding="utf-8",
        )
        index.append({"id": lesson["id"], "level": lesson["level"],
                      "title": lesson["title"], "order": position})
    (out_dir / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8",
    )
    return index


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="output directory")
    args = parser.parse_args()
    index = export(args.out)
    print(f"Exported {len(index)} grammar topics to {args.out}")


if __name__ == "__main__":
    main()
