"""Re-run the strict blind check on cached grammar drills and report doubtful ones.

Usage (from backend/, e.g. inside the backend container):
    python scripts/recheck_drills.py                    # dry run: report only
    python scripts/recheck_drills.py --topic a1-be      # only some topics (repeatable)
    python scripts/recheck_drills.py --regenerate       # also regenerate topics that fail

Only the AI drills cached in grammar_shared_lessons are checked (local drills come from the
lesson theory). Regeneration replaces a topic's cached drills and resolves its open reports;
learner attempts and progress are never touched. The check calls the configured AI provider.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select  # noqa: E402

from database import SessionLocal  # noqa: E402
from models import GrammarSharedLesson  # noqa: E402
from services import drill_quality, grammar_drills  # noqa: E402
from services.grammar_course import BY_ID, TOPICS  # noqa: E402

ORDER = {topic["id"]: index for index, topic in enumerate(TOPICS)}


def describe(drill: dict) -> str:
    if drill["kind"] == "choose":
        body = f"{drill.get('prompt_uz', '')} options={json.dumps(drill['options'], ensure_ascii=False)}"
    elif drill["kind"] == "order":
        body = f"uz={drill.get('translation_uz', '')!r} tokens={json.dumps(drill['tokens'], ensure_ascii=False)}"
    else:
        body = f"{drill['sentence']} hint={drill.get('hint', '')!r}"
    return f"#{drill['id']} [{drill['kind']}] {body} -> answer={drill['answer']!r}"


async def recheck(topics: set[str], regenerate: bool, pause: float) -> int:
    async with SessionLocal() as session:
        rows = (await session.execute(select(GrammarSharedLesson.topic_id, GrammarSharedLesson.payload))).all()
    jobs = sorted(((topic_id, payload) for topic_id, payload in rows
                   if grammar_drills.has_drills(payload) and (not topics or topic_id in topics)),
                  key=lambda row: ORDER.get(row[0], len(ORDER)))
    print(f"{len(jobs)} ta mavzu tekshiriladi ({'qayta yaratish bilan' if regenerate else 'dry-run'}).")
    failing: list[str] = []
    for topic_id, payload in jobs:
        title = (BY_ID.get(topic_id) or {}).get("title", topic_id)
        drills = payload["teaching"]["drills"]
        try:
            flagged = await grammar_drills.verify_drills(drills, title, strict=True)
        except Exception as exc:  # noqa: BLE001 - a manual report keeps going
            print(f"? {topic_id} ({title}): tekshirib boʼlmadi: {type(exc).__name__}: {exc}")
            continue
        if not flagged:
            print(f"OK {topic_id} ({title}): {len(drills)} ta mashq")
        else:
            failing.append(topic_id)
            print(f"!! {topic_id} ({title}): {len(flagged)}/{len(drills)} ta shubhali mashq")
            for drill in drills:
                if drill["id"] in flagged:
                    print("    " + describe(drill))
        if pause:
            await asyncio.sleep(pause)
    print(f"\nJami: {len(failing)} ta mavzuda shubhali mashqlar: {', '.join(failing) or '-'}")
    if not regenerate or not failing:
        return len(failing)
    for topic_id in failing:
        try:
            async with SessionLocal() as session:
                result = await drill_quality.regenerate_topic(session, topic_id)
            print(f"Qayta yaratildi: {topic_id} ({result['drills']} ta mashq, {result['resolved']} ta xabar yopildi)")
        except Exception as exc:  # noqa: BLE001
            print(f"Qayta yaratib boʼlmadi: {topic_id}: {type(exc).__name__}: {exc}")
        if pause:
            await asyncio.sleep(pause)
    return len(failing)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--topic", action="append", default=[], help="topic id to check (repeatable)")
    parser.add_argument("--regenerate", action="store_true", help="regenerate topics whose drills fail the check")
    parser.add_argument("--pause", type=float, default=2.0, help="seconds between AI calls (rate limits)")
    args = parser.parse_args()
    unknown = [t for t in args.topic if t not in BY_ID]
    if unknown:
        parser.error("unknown topic id: " + ", ".join(unknown))
    asyncio.run(recheck(set(args.topic), args.regenerate, args.pause))
