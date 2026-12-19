"""Export curated shadowing sentence sets for the guest web bundle.

Usage (from the repository root):
    python3 backend/scripts/export_offline_shadowing.py [--out DIR]

Reads the curated SETS in backend/services/shadowing.py and writes
web/public/offline/shadowing/<set_id>.json plus index.json ([{id, level, title, emoji, order, count}]).

Only public sample sentences are exported. Learner recordings, scores, custom AI-written sets
and anything else from the database never reach this bundle.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
DEFAULT_OUT = REPO_ROOT / "web" / "public" / "offline" / "shadowing"

LEVEL_RANK = {"A1": 0, "A2": 1, "B1": 2, "B2": 3, "C1": 4}


def _load_sets() -> tuple[dict, ...]:
    sys.path.insert(0, str(BACKEND_DIR))
    try:
        from services.shadowing import SETS  # noqa: WPS433
    finally:
        sys.path.pop(0)
    return SETS


def build_set(raw: dict) -> dict:
    """Allowlist projection of one curated set."""
    return {
        "id": str(raw["id"]),
        "level": str(raw["level"]),
        "title": str(raw["title"]).strip(),
        "emoji": str(raw.get("emoji", "")),
        "sentences": [str(sentence).strip() for sentence in raw["sentences"] if str(sentence).strip()],
    }


def export(out_dir: Path = DEFAULT_OUT) -> list[dict]:
    sets = [build_set(raw) for raw in _load_sets()]
    if not sets:
        raise SystemExit("No shadowing sets found in services/shadowing.py")
    sets.sort(key=lambda s: (LEVEL_RANK.get(s["level"], 99), s["id"]))

    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.json"):
        old.unlink()

    index = []
    for position, item in enumerate(sets, start=1):
        (out_dir / f"{item['id']}.json").write_text(
            json.dumps(item, ensure_ascii=False, separators=(",", ":")), encoding="utf-8",
        )
        index.append({"id": item["id"], "level": item["level"], "title": item["title"],
                      "emoji": item["emoji"], "order": position, "count": len(item["sentences"])})
    (out_dir / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8",
    )
    return index


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="output directory")
    args = parser.parse_args()
    index = export(args.out)
    print(f"Exported {len(index)} shadowing sets to {args.out}")


if __name__ == "__main__":
    main()
