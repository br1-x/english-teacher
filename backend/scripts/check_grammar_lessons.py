"""Checks hand-written grammar lessons in backend/curriculum/grammar_lessons/<topic_id>.json.

Run from backend/:  python scripts/check_grammar_lessons.py [topic_id ...]
Exit code 0 means every given file (or every file present) passes.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))

from services.grammar_course import BY_ID, TOPICS  # noqa: E402
from services.grammar_curated import build_payload  # noqa: E402
from services.grammar_drills import validate_drills  # noqa: E402

DATA_DIR = BACKEND / "curriculum" / "grammar_lessons"
IELTS_TIP_LEVELS = ("B1", "B2", "C1")


def _nonempty(value) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _check_question(q, where: str, errors: list[str], options_count: int = 4) -> None:
    if not isinstance(q, dict):
        errors.append(f"{where}: must be an object")
        return
    if not _nonempty(q.get("prompt")):
        errors.append(f"{where}: prompt is empty")
    opts = q.get("options")
    if not isinstance(opts, list) or len(opts) != options_count or not all(_nonempty(o) for o in opts):
        errors.append(f"{where}: needs exactly {options_count} non-empty options")
    elif q.get("answer") not in opts:
        errors.append(f"{where}: answer must be exactly one of the options")
    elif len(set(opts)) != len(opts):
        errors.append(f"{where}: options must be distinct")
    if not _nonempty(q.get("explanation_uz")):
        errors.append(f"{where}: explanation_uz is empty")


def check_payload(topic_id: str, data: dict) -> list[str]:
    errors: list[str] = []
    topic = BY_ID[topic_id]
    level = topic["level"]
    if not _nonempty(data.get("title")):
        errors.append("title is empty")
    if not _nonempty(data.get("material")):
        errors.append("material is empty")
    examples = data.get("examples")
    if not isinstance(examples, list) or len(examples) != 3:
        errors.append("examples must have exactly 3 items")

    t = data.get("teaching")
    if not isinstance(t, dict):
        return errors + ["teaching object is missing"]
    for key in ("objective_uz", "formula", "usage_uz", "explanation_uz"):
        if not _nonempty(t.get(key)):
            errors.append(f"teaching.{key} is empty")
    if len([p for p in (t.get("explanation_uz") or "").split("\n\n") if p.strip()]) < 3:
        errors.append("teaching.explanation_uz needs at least 3 paragraphs separated by a blank line")
    forms = t.get("forms") or []
    if len(forms) < 3 or not all(_nonempty(f.get("label_uz")) and _nonempty(f.get("pattern")) and _nonempty(f.get("example")) for f in forms if isinstance(f, dict)):
        errors.append("teaching.forms needs at least 3 complete rows (label_uz, pattern, example)")
    cases = t.get("usage_cases_uz") or []
    if not 3 <= len(cases) <= 5:
        errors.append("teaching.usage_cases_uz needs 3-5 items")
    ex = t.get("examples") or []
    if len(ex) != 6 or not all(_nonempty(e.get("en")) and _nonempty(e.get("uz")) and _nonempty(e.get("note_uz")) for e in ex if isinstance(e, dict)):
        errors.append("teaching.examples needs exactly 6 complete items (en, uz, note_uz)")
    mistakes = t.get("mistakes") or []
    if not 3 <= len(mistakes) <= 4 or not all(_nonempty(m.get("wrong")) and _nonempty(m.get("right")) and _nonempty(m.get("why_uz")) for m in mistakes if isinstance(m, dict)):
        errors.append("teaching.mistakes needs 3-4 complete items (wrong, right, why_uz)")
    compare = t.get("compare") or {}
    if not _nonempty(compare.get("topic")) or not _nonempty(compare.get("explanation_uz")) or len(compare.get("examples") or []) != 2:
        errors.append("teaching.compare needs topic, explanation_uz and exactly 2 examples")
    if level in IELTS_TIP_LEVELS and not _nonempty(t.get("ielts_tip_uz")):
        errors.append("teaching.ielts_tip_uz is required at this level")

    disc = t.get("discovery") or {}
    if not _nonempty(disc.get("context_uz")) or len(disc.get("examples") or []) != 2:
        errors.append("teaching.discovery needs context_uz and exactly 2 examples")
    _check_question(disc.get("question"), "teaching.discovery.question", errors, options_count=3)

    guided = t.get("guided") or []
    if len(guided) != 2:
        errors.append("teaching.guided needs exactly 2 questions")
    for i, g in enumerate(guided):
        _check_question(g, f"teaching.guided[{i}]", errors)
        if isinstance(g, dict) and not _nonempty(g.get("hint_uz")):
            errors.append(f"teaching.guided[{i}].hint_uz is empty")

    prod = t.get("production") or {}
    if not _nonempty(prod.get("prompt_uz")) or not _nonempty(prod.get("context_uz")):
        errors.append("teaching.production needs prompt_uz and context_uz")

    questions = data.get("questions") or []
    if len(questions) != 5:
        errors.append("questions needs exactly 5 items")
    for i, q in enumerate(questions):
        _check_question(q, f"questions[{i}]", errors)
    prompts = [q.get("prompt") for q in questions if isinstance(q, dict)]
    if len(set(prompts)) != len(prompts):
        errors.append("questions must have different prompts")

    raw_drills = data.get("drills")
    try:
        drills = validate_drills(raw_drills, seed=topic_id)
        kinds = {d["kind"] for d in drills}
        if not {"choose", "order", "gap"} <= kinds:
            errors.append("drills must include choose, order and gap kinds")
    except Exception as exc:  # validator messages are already Uzbek/English descriptions
        errors.append(f"drills invalid: {exc}")
    return errors


def main(argv: list[str]) -> int:
    known = {t["id"] for t in TOPICS}
    if argv:
        wanted = argv
    else:
        wanted = sorted(p.stem for p in DATA_DIR.glob("*.json")) if DATA_DIR.exists() else []
    if not wanted:
        print("no lesson files found in", DATA_DIR)
        return 1
    failed = 0
    for topic_id in wanted:
        path = DATA_DIR / f"{topic_id}.json"
        if topic_id not in known:
            print(f"FAIL {topic_id}: not a syllabus topic id")
            failed += 1
            continue
        if not path.exists():
            print(f"FAIL {topic_id}: file missing ({path.name})")
            failed += 1
            continue
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            print(f"FAIL {topic_id}: invalid JSON: {exc}")
            failed += 1
            continue
        errors = check_payload(topic_id, data)
        if not errors:
            try:
                build_payload(topic_id, data)  # the exact validation the server applies at seeding
            except ValueError as exc:
                errors.append(f"server validation: {exc}")
        if errors:
            failed += 1
            print(f"FAIL {topic_id}:")
            for err in errors:
                print("   -", err)
        else:
            print(f"ok   {topic_id}")
    print(f"\n{len(wanted) - failed}/{len(wanted)} passed")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
