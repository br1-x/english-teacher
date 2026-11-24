"""Build data/speaking/bank.json from exported IELTS Speaking question lists (parts 1, 2 and 3).

Only the examiner questions, cue cards, topic names and season labels are kept; sample answers,
ideas and vocabulary notes in the source files are dropped. The bank is downloaded content, so it
lives in the data directory and is never committed.

    python backend/scripts/import_speaking_bank.py part1.json part2.json part3.json [-o data/speaking/bank.json]
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sys
from pathlib import Path

CURRENT_SEASON = "September 2026 - April 2027"
SEASON = re.compile(r"\((?:Predicted\s*&\s*Reported:\s*)?([^)]*)\)\s*(may not be in use)?", re.I)
PART3_LINK = re.compile(r"part\s*3\s*(?:for this cue card is|-|:)\s*['‘’\"]?([^'‘’\"]+)['‘’\"]?", re.I)
EMOJI = (
    ("work", "💼"), ("stud", "📚"), ("school", "🏫"), ("teacher", "👩‍🏫"), ("hometown", "🏙️"), ("cit", "🏙️"),
    ("home", "🏠"), ("accommodation", "🏠"), ("building", "🏛️"), ("market", "🛍️"), ("shop", "🛍️"),
    ("travel", "✈️"), ("holiday", "🏖️"), ("collect", "🧸"), ("computer", "💻"), ("website", "🌐"),
    ("internet", "🌐"), ("social media", "📱"), ("phone", "📱"), ("technolog", "📱"), ("shoe", "👟"),
    ("cloth", "👕"), ("recycl", "♻️"), ("environment", "🌍"), ("polite", "🙏"), ("name", "🏷️"), ("bored", "🥱"),
    ("dream", "🌙"), ("ambition", "🎯"), ("mirror", "🪞"), ("music", "🎵"), ("sing", "🎤"), ("tid", "🧹"),
    ("watch", "⌚"), ("car", "🚗"), ("transport", "🚌"), ("park", "🌳"), ("plant", "🌱"), ("science", "🔬"),
    ("space", "🚀"), ("star", "⭐"), ("headphone", "🎧"), ("art", "🎨"), ("joke", "😂"), ("morning", "🌅"),
    ("evening", "🌆"), ("history", "📜"), ("film", "🎬"), ("movie", "🎬"), ("sport", "⚽"), ("crowd", "👥"),
    ("memory", "🧠"), ("spare", "🎲"), ("free time", "🎲"), ("hobby", "🎲"), ("animal", "🐾"), ("pet", "🐾"),
    ("day", "📅"), ("food", "🍎"), ("cook", "🍳"), ("key", "🔑"), ("read", "📖"), ("book", "📖"), ("gift", "🎁"),
    ("typ", "⌨️"), ("walk", "🚶"), ("view", "🏞️"), ("scenery", "🏞️"), ("child", "🧒"), ("life", "🌱"),
    ("routine", "⏰"), ("friend", "🤝"), ("people", "👥"), ("person", "🧑"), ("help", "🤲"), ("rule", "⚖️"),
    ("law", "⚖️"), ("plan", "🗓️"), ("decision", "🤔"), ("team", "🤝"), ("leader", "🧭"), ("business", "📈"),
    ("success", "🏆"), ("compet", "🏆"), ("event", "🎉"), ("place", "📍"), ("visit", "🧳"), ("news", "📰"),
    ("advert", "📣"), ("weather", "☀️"), ("water", "💧"), ("money", "💰"), ("health", "🩺"), ("family", "👨‍👩‍👧"),
)


NOTE = re.compile(r"\s*\((?:added on [^)]*|frequently asked)\)", re.I)


def clean(text: str) -> str:
    return " ".join(NOTE.sub("", html.unescape(str(text))).replace("’", "'").split())


def digest(part: int, source_id: str) -> str:
    return f"p{part}-" + hashlib.sha1(f"{part}:{source_id}".encode()).hexdigest()[:8]


def emoji_for(title: str) -> str:
    lower = title.lower()
    return next((emoji for key, emoji in EMOJI if key in lower), "🗣️")


def split_name(name: str) -> tuple[str, str, bool]:
    """'Shoes (September 2026 - April 2027)' -> ('Shoes', 'September 2026 - April 2027', in_use)."""
    name = clean(name)
    match = SEASON.search(name)
    season = clean(match.group(1)) if match else ""
    in_use = not (match and match.group(2)) and "may not be in use" not in name.lower()
    title = clean(SEASON.sub("", name).replace("may not be in use", "")) or name
    return title, season, in_use


def topic_meta(part: int, topic: dict) -> dict | None:
    name = clean(topic.get("name") or "")
    if not name or name.upper().startswith("INSTRUCTIONS"):
        return None
    title, season, in_use = split_name(name)
    always = "always in use" in season.lower()
    return {"id": digest(part, str(topic.get("id") or name)), "title": title, "emoji": emoji_for(title),
            "season": "Doimiy" if always else season, "current": always or season == CURRENT_SEASON,
            "in_use": in_use}


def question_topics(part: int, topics: list[dict]) -> list[dict]:
    out = []
    for topic in topics:
        meta = topic_meta(part, topic)
        if meta is None:
            continue
        questions = []
        for item in topic.get("questions") or []:
            texts = [clean(text) for text in item.get("text") or [] if clean(text)]
            if texts:
                questions.append({"id": f"{meta['id']}-{len(questions) + 1}", "question": texts[0], "also": texts[1:4]})
        if questions:
            out.append({**meta, "questions": questions})
    return out


def cue_cards(topics: list[dict], part3: list[dict]) -> list[dict]:
    by_title = {t["title"].lower(): t["id"] for t in part3}

    def link(label: str) -> str | None:
        label = label.lower().strip(" .")
        for title, topic_id in by_title.items():
            if title == label or title.startswith(label) or label.startswith(title.split(",")[0]):
                return topic_id
        return None

    out = []
    for topic in topics:
        meta = topic_meta(2, topic)
        lines = [clean(line) for line in topic.get("card") or [] if clean(line)]
        if meta is None or not lines or not lines[0].lower().startswith("describe"):
            continue
        part3_id, points = None, []
        for line in lines[1:]:
            found = PART3_LINK.search(line)
            if found:
                part3_id = link(found.group(1))
            elif not line.lower().startswith("you should say"):
                points.append(line)
        out.append({**meta, "questions": [{"id": f"{meta['id']}-1", "question": lines[0], "points": points[:5],
                                           "part3_topic": part3_id}]})
    return out


def build(part1: dict, part2: dict, part3: dict) -> dict:
    p3 = question_topics(3, part3["topics"])
    return {"version": 1, "current_season": CURRENT_SEASON,
            "parts": {"1": question_topics(1, part1["topics"]), "2": cue_cards(part2["topics"], p3), "3": p3}}


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("part1"), parser.add_argument("part2"), parser.add_argument("part3")
    parser.add_argument("-o", "--out", default="data/speaking/bank.json")
    args = parser.parse_args(argv)
    sources = [json.loads(Path(path).read_text(encoding="utf-8")) for path in (args.part1, args.part2, args.part3)]
    bank = build(*sources)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(bank, ensure_ascii=False, indent=1), encoding="utf-8")
    counts = {part: (len(topics), sum(len(t["questions"]) for t in topics)) for part, topics in bank["parts"].items()}
    linked = sum(1 for t in bank["parts"]["2"] if t["questions"][0]["part3_topic"])
    print(f"wrote {out}: " + ", ".join(f"Part {p}: {n} topics / {q} questions" for p, (n, q) in counts.items())
          + f"; {linked} cue cards linked to Part 3")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
