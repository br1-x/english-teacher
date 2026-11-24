"""IELTS Speaking Parts 1-3: question bank, AI band estimate prompt and its validation.

Part 1 is the short interview, Part 2 the cue-card long turn (1 minute to prepare, up to
2 minutes to speak) and Part 3 the follow-up discussion. The full question bank is imported
into data/speaking/bank.json (scripts/import_speaking_bank.py); without it a small built-in
set is used. The learner records one answer; `services/stt.py` turns it into a transcript and
the shared LLM client estimates the four Speaking criteria. Pronunciation can only
be approximated from a transcript (plus Whisper's confidence and speech rate), so
it is labelled as approximate everywhere it is shown.
"""

from __future__ import annotations

import json
import logging
import random
from functools import lru_cache
from pathlib import Path
from typing import Any

from config import settings
from prompts import load_json_object
from services.writing import _coerce_band, _round_half_up

logger = logging.getLogger(__name__)

# Upload and recording limits. The client stops recording at the part's limit;
# the server allows a little slack for container overhead.
MAX_RECORD_SECONDS = 60
MAX_AUDIO_SECONDS = 75
MIN_AUDIO_SECONDS = 2.0
MAX_UPLOAD_BYTES = 8 * 1024 * 1024
MIN_WORDS = 4
XP_PER_ATTEMPT = 15

# Per-part exam timing: preparation, answer limit, the ideal answer window and XP.
PARTS: dict[int, dict[str, Any]] = {
    1: {"title": "Part 1", "name": "Interview", "prep_seconds": 0, "max_seconds": 60, "ideal": (20, 40), "xp": 15,
        "min_words": 4},
    2: {"title": "Part 2", "name": "Long turn", "prep_seconds": 60, "max_seconds": 120, "ideal": (90, 120), "xp": 25,
        "min_words": 25},
    3: {"title": "Part 3", "name": "Discussion", "prep_seconds": 0, "max_seconds": 90, "ideal": (30, 60), "xp": 20,
        "min_words": 8},
}
AUDIO_SLACK_SECONDS = 15
BANK_PATH = Path(settings.data_dir) / "speaking" / "bank.json"

AUDIO_SUFFIXES: dict[str, str] = {
    "audio/webm": ".webm",
    "video/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/mp4": ".m4a",
    "video/mp4": ".m4a",
    "audio/x-m4a": ".m4a",
    "audio/m4a": ".m4a",
    "audio/aac": ".aac",
    "audio/mpeg": ".mp3",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/wave": ".wav",
    "application/octet-stream": ".webm",
}

CRITERIA: tuple[tuple[str, str, str], ...] = (
    ("fluency_coherence", "Fluency and Coherence", "Ravonlik va izchillik"),
    ("lexical_resource", "Lexical Resource", "Lugʼat boyligi"),
    ("grammatical_range_accuracy", "Grammatical Range and Accuracy", "Grammatika"),
    ("pronunciation", "Pronunciation", "Talaffuz (taxminiy)"),
)
CRITERIA_KEYS: tuple[str, ...] = tuple(key for key, _, _ in CRITERIA)

# Criterion key -> speaking_attempts column.
CRITERIA_COLUMNS: dict[str, str] = {
    "fluency_coherence": "band_fluency",
    "lexical_resource": "band_lexical",
    "grammatical_range_accuracy": "band_grammar",
    "pronunciation": "band_pronunciation",
}

# Built-in Part 1 topics (used when no imported bank exists). The text is English, as in the exam; titles are Uzbek.
TOPICS: tuple[dict[str, Any], ...] = (
    {"id": "home", "title": "Uy-joy", "emoji": "🏠", "questions": (
        "Do you live in a house or an apartment?",
        "What is your favourite room in your home? Why?",
        "Would you like to move to a different home in the future?",
        "What would you change about the place where you live?",
    )},
    {"id": "work", "title": "Ish yoki oʼqish", "emoji": "📚", "questions": (
        "Do you work or are you a student?",
        "Why did you choose your subject or job?",
        "What do you enjoy most about your studies or work?",
        "Would you like to change your job or subject in the future?",
    )},
    {"id": "hometown", "title": "Tugʼilgan shahar", "emoji": "🏙️", "questions": (
        "Where is your hometown?",
        "What do you like most about your hometown?",
        "Has your hometown changed much since you were a child?",
        "Would you recommend your hometown to tourists? Why?",
    )},
    {"id": "food", "title": "Taomlar", "emoji": "🍎", "questions": (
        "What kind of food do you like to eat?",
        "Do you prefer eating at home or in restaurants?",
        "Can you cook? What can you make?",
        "Is there any food you did not like as a child but enjoy now?",
    )},
    {"id": "free-time", "title": "Boʼsh vaqt", "emoji": "🎨", "questions": (
        "What do you usually do in your free time?",
        "Do you prefer spending free time alone or with friends?",
        "Is there a new hobby you would like to try?",
        "How much free time do you have on weekdays?",
    )},
    {"id": "technology", "title": "Texnologiya", "emoji": "📱", "questions": (
        "How often do you use your phone every day?",
        "What apps do you use the most?",
        "Do you think people spend too much time online?",
        "What piece of technology could you not live without?",
    )},
    {"id": "weather", "title": "Ob-havo", "emoji": "☀️", "questions": (
        "What is the weather like in your country?",
        "What is your favourite season? Why?",
        "Does the weather affect your mood?",
        "Do you prefer hot or cold weather?",
    )},
    {"id": "music", "title": "Musiqa", "emoji": "🎵", "questions": (
        "What kind of music do you like?",
        "When do you usually listen to music?",
        "Did you learn to play a musical instrument as a child?",
        "Is music important in your culture?",
    )},
    {"id": "travel", "title": "Sayohat", "emoji": "✈️", "questions": (
        "Do you like travelling?",
        "What is the most interesting place you have visited?",
        "Do you prefer travelling alone or with other people?",
        "Where would you like to travel in the future?",
    )},
    {"id": "friends", "title": "Doʼstlar", "emoji": "🤝", "questions": (
        "How often do you meet your friends?",
        "What do you usually do together with your friends?",
        "Is it easy for you to make new friends?",
        "Are your friends similar to you or different?",
    )},
    {"id": "sport", "title": "Sport", "emoji": "⚽", "questions": (
        "Do you do any sport or exercise?",
        "What sports are popular in your country?",
        "Did you play sports at school?",
        "Do you prefer watching sport or playing it?",
    )},
    {"id": "reading", "title": "Kitob oʼqish", "emoji": "📖", "questions": (
        "Do you enjoy reading books?",
        "What kind of books do you like to read?",
        "Do you prefer paper books or e-books?",
        "Did you read a lot when you were a child?",
    )},
)

# Built-in Part 2 cue cards and Part 3 discussions, linked like the real exam.
BUILTIN_PART2: tuple[dict[str, Any], ...] = (
    {"id": "p2-b-place", "title": "A place you like to visit", "emoji": "📍", "part3": "p3-b-places",
     "question": "Describe a place in your city that you like to visit",
     "points": ("where it is", "how often you go there", "what you do there", "and explain why you like it")},
    {"id": "p2-b-person", "title": "A person who helped you", "emoji": "🧑", "part3": "p3-b-helping",
     "question": "Describe a person who has helped you a lot",
     "points": ("who this person is", "how you know this person", "how they helped you",
                "and explain how you felt about it")},
    {"id": "p2-b-skill", "title": "A skill you want to learn", "emoji": "🎯", "part3": "p3-b-skills",
     "question": "Describe a skill you would like to learn in the future",
     "points": ("what the skill is", "why you want to learn it", "how you would learn it",
                "and explain how it would help you")},
)
BUILTIN_PART3: tuple[dict[str, Any], ...] = (
    {"id": "p3-b-places", "title": "Public places", "emoji": "🏙️", "questions": (
        "Why do people like to visit parks and public places?",
        "How have public places in cities changed in recent years?",
        "Should the government spend more money on public spaces?",
    )},
    {"id": "p3-b-helping", "title": "Helping others", "emoji": "🤲", "questions": (
        "Why do some people enjoy helping others?",
        "Do you think people help each other less than in the past?",
        "Should schools teach children to help their community?",
    )},
    {"id": "p3-b-skills", "title": "Skills and learning", "emoji": "🧠", "questions": (
        "What skills are most important for young people today?",
        "Is it better to learn a skill from a teacher or online?",
        "Why do adults find it harder to learn new skills than children?",
    )},
)


def _builtin_parts() -> dict[int, list[dict[str, Any]]]:
    part1 = [{"id": t["id"], "title": t["title"], "emoji": t["emoji"], "season": "", "current": False, "in_use": True,
              "questions": [{"id": f"{t['id']}-{i + 1}", "question": q} for i, q in enumerate(t["questions"])]}
             for t in TOPICS]
    part2 = [{"id": t["id"], "title": t["title"], "emoji": t["emoji"], "season": "", "current": False, "in_use": True,
              "questions": [{"id": f"{t['id']}-1", "question": t["question"], "points": list(t["points"]),
                             "part3_topic": t["part3"]}]}
             for t in BUILTIN_PART2]
    part3 = [{"id": t["id"], "title": t["title"], "emoji": t["emoji"], "season": "", "current": False, "in_use": True,
              "questions": [{"id": f"{t['id']}-{i + 1}", "question": q} for i, q in enumerate(t["questions"])]}
             for t in BUILTIN_PART3]
    return {1: part1, 2: part2, 3: part3}


def _read_bank(path: Path) -> dict[int, list[dict[str, Any]]] | None:
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        parts = {int(key): [t for t in value if t.get("questions")] for key, value in raw["parts"].items()}
    except FileNotFoundError:
        return None
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        logger.exception("Speaking savollar banki oʼqilmadi: %s", path)
        return None
    return parts if all(parts.get(part) for part in PARTS) else None


@lru_cache(maxsize=1)
def bank() -> dict[int, list[dict[str, Any]]]:
    """Topics per part: the imported bank (current season first) or the built-in set."""
    builtin = _builtin_parts()
    imported = _read_bank(BANK_PATH)
    if imported is None:
        return builtin
    for topics in imported.values():
        topics.sort(key=lambda t: (not t.get("current"), not t.get("in_use", True)))
    return imported


@lru_cache(maxsize=1)
def questions() -> dict[str, dict[str, Any]]:
    """Question id -> question. Built-in ids stay valid so older attempts and retries resolve."""
    index: dict[str, dict[str, Any]] = {}
    for parts in (_builtin_parts(), bank()):
        for part, topics in parts.items():
            for topic in topics:
                for item in topic["questions"]:
                    index[item["id"]] = {
                        "id": item["id"], "part": part, "topic": topic["id"], "topic_title": topic["title"],
                        "question": item["question"], "also": list(item.get("also") or []),
                        "points": list(item.get("points") or []), "part3_topic": item.get("part3_topic"),
                    }
    return index


def reload_bank() -> None:
    bank.cache_clear()
    questions.cache_clear()


def part_rules(part: int) -> dict[str, Any]:
    rules = PARTS[part]
    return {"part": part, "title": rules["title"], "name": rules["name"], "prep_seconds": rules["prep_seconds"],
            "max_seconds": rules["max_seconds"], "ideal": list(rules["ideal"])}


def topics_payload(part: int = 1) -> list[dict[str, Any]]:
    """Topics with their questions for the topic picker (questions are not secret)."""
    return [{"id": t["id"], "title": t["title"], "emoji": t.get("emoji") or "🗣️", "season": t.get("season") or "",
             "current": bool(t.get("current")), "in_use": t.get("in_use", True), "part": part,
             "questions": [{"id": q["id"], "question": q["question"]} for q in t["questions"]]}
            for t in bank()[part]]


def pick_question(topic: str | None = None, exclude: str | None = None,
                  rng: random.Random | None = None, part: int = 1) -> dict[str, Any]:
    """A random question of one part, optionally from one topic, never the one just answered."""
    rng = rng or random.Random()
    live = {q["id"] for t in bank()[part] for q in t["questions"]}
    every = [q for q in questions().values() if q["id"] in live]
    pool = [q for q in every if (not topic or q["topic"] == topic) and q["id"] != exclude]
    if not pool:
        pool = [q for q in every if q["id"] != exclude] or every
    if not topic:
        # A random pick prefers this season's topics, like the real exam.
        current = {t["id"] for t in bank()[part] if t.get("current")}
        fresh = [q for q in pool if q["topic"] in current]
        pool = fresh if fresh and rng.random() < 0.7 else pool
    return dict(rng.choice(pool))

def criteria_labels() -> dict[str, str]:
    return {key: label for key, _, label in CRITERIA}


def speech_signals(transcript: str, duration: float, segments: list[dict[str, Any]]) -> dict[str, Any]:
    """Measurable delivery hints for the prompt: speech rate and Whisper confidence."""
    words = len(transcript.split())
    minutes = max(duration, 1.0) / 60
    confidences = [float(s.get("confidence") or 0) for s in segments if s.get("text")]
    confidence = round(sum(confidences) / len(confidences), 2) if confidences else None
    return {"words": words, "duration": round(duration, 1), "words_per_minute": round(words / minutes),
            "confidence": confidence}


FEEDBACK_SYSTEM = """You are an experienced IELTS Speaking examiner for an \
Uzbek learner. You estimate answers to one part of the Speaking test against the \
official IELTS Speaking band descriptors. Be honest and specific; do not inflate bands.

You only receive an automatic transcript of the recording, plus the speech rate \
and the speech recogniser's confidence. Pronunciation therefore can only be \
approximated: base it on the recogniser confidence, misrecognised words and \
speech rate, and say in Uzbek that it is approximate.

Write every comment in Uzbek (Latin script). Quote the learner's own words."""

PART_GUIDE: dict[int, str] = {
    1: "A good Part 1 answer is 2-4 sentences (about 20-40 seconds): a direct answer, a reason and an example.",
    2: ("This is the Part 2 long turn: the learner had 1 minute to prepare and should speak for 1-2 minutes "
        "(ideally 1.5-2 minutes), covering every point on the cue card as one organised story with an "
        "introduction, details and a closing reflection. Speaking under 1 minute limits Fluency and Coherence."),
    3: ("This is Part 3, the two-way discussion: a strong answer is 4-6 sentences (about 30-60 seconds) that "
        "gives an opinion, explains reasons, compares or speculates, and supports it with a general example."),
}
SAMPLE_LENGTH: dict[int, str] = {1: "3-4 sentences", 2: "about 200-250 words, covering every cue-card point",
                                 3: "5-6 sentences"}


def build_feedback_prompt(*, question: str, transcript: str, signals: dict[str, Any],
                          target_band: float | None, part: int = 1,
                          points: list[str] | None = None,
                          unclear: list[str] | None = None) -> tuple[str, str]:
    target = f"\nLearner's target band: {target_band:g}" if target_band else ""
    confidence = signals.get("confidence")
    card = ""
    if part == 2 and points:
        card = "\nCue card points (You should say):\n" + "\n".join(f"- {point}" for point in points)
    user = f"""IELTS Speaking Part {part}.
Examiner question: {question}{card}

Automatic transcript of the learner's answer:
<<<
{transcript}
>>>

Duration: {signals['duration']} seconds · {signals['words']} words · {signals['words_per_minute']} words per minute
Speech recogniser confidence (0-1): {confidence if confidence is not None else 'unknown'}{target}{unclear_line(unclear)}

{PART_GUIDE[part]}

Return ONLY a JSON object:
{{
  "criteria": {{
    "fluency_coherence":          {{"band": 6.0, "comment_uz": "..."}},
    "lexical_resource":           {{"band": 6.0, "comment_uz": "..."}},
    "grammatical_range_accuracy": {{"band": 6.0, "comment_uz": "..."}},
    "pronunciation":              {{"band": 6.0, "comment_uz": "taxminiy: ..."}}
  }},
  "overall_band": 6.0,
  "summary_uz": "2-3 sentences: what worked and the main thing to improve",
  "corrections": [{{"original": "learner's words, verbatim", "improved": "corrected phrase", "why_uz": "..."}}],
  "sample_answer": "a natural Band {_sample_band(target_band):g} answer to the same question, {SAMPLE_LENGTH[part]}, keeping the learner's ideas",
  "useful_phrases": ["short English phrase", "..."]{TIPS_FIELD if unclear else ""}
}}
Rules: bands from 1.0 to 9.0 in half-band steps; overall_band is the average rounded to the
nearest half band (.25 and .75 round up). Give 1-4 corrections copied from the transcript (none
if the answer is already correct). Give 2-4 useful_phrases for this topic."""
    return FEEDBACK_SYSTEM, user

TIPS_FIELD = """,
  "pronunciation_tips": [{"word": "one of the unclear words", "ipa": "/British IPA/", "tip_uz": "how to say it, in Uzbek"}]"""


def unclear_line(unclear: list[str] | None) -> str:
    """Prompt line naming the words the recogniser heard least clearly (pronunciation hints)."""
    if not unclear:
        return ""
    return ("\nWords the recogniser heard least clearly (possible pronunciation problems): "
            + ", ".join(unclear) + "\nGive a pronunciation tip for each of these words.")


def pronunciation_tips(value: Any) -> list[dict[str, str]]:
    tips = []
    for item in value if isinstance(value, list) else []:
        if isinstance(item, dict) and str(item.get("word") or "").strip():
            tips.append({"word": str(item["word"]).strip(), "ipa": str(item.get("ipa") or "").strip()[:60],
                         "tip_uz": str(item.get("tip_uz") or "").strip()[:300]})
    return tips[:8]


def _sample_band(target_band: float | None) -> float:
    return max(6.5, min(8.0, float(target_band or 7.0)))


def _strings(value: Any, limit: int) -> list[str]:
    if isinstance(value, str):
        value = [value]
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()][:limit]


def validate_feedback(data: Any) -> dict[str, Any] | None:
    """Model JSON -> clean feedback; None when any criterion band is missing or invalid."""
    if not isinstance(data, dict) or not isinstance(data.get("criteria"), dict):
        return None
    criteria: dict[str, dict[str, Any]] = {}
    for key in CRITERIA_KEYS:
        entry = data["criteria"].get(key)
        band = _coerce_band(entry.get("band")) if isinstance(entry, dict) else None
        if band is None:
            logger.warning("Speaking tahlilida `%s` bandi yaroqsiz.", key)
            return None
        criteria[key] = {"band": band, "comment_uz": str(entry.get("comment_uz") or "").strip()}
    overall = _round_half_up(sum(c["band"] for c in criteria.values()) / len(criteria))
    corrections = []
    for item in data.get("corrections") or []:
        if not isinstance(item, dict):
            continue
        original, improved = str(item.get("original") or "").strip(), str(item.get("improved") or "").strip()
        if original and improved and original != improved:
            corrections.append({"original": original, "improved": improved, "why_uz": str(item.get("why_uz") or "").strip()})
    return {
        "criteria": criteria,
        "criteria_labels": criteria_labels(),
        # Recomputed: the model's own average is often off by half a band.
        "overall_band": overall,
        "summary_uz": str(data.get("summary_uz") or "").strip(),
        "corrections": corrections[:4],
        "sample_answer": str(data.get("sample_answer") or "").strip(),
        "useful_phrases": _strings(data.get("useful_phrases"), 4),
        "pronunciation_tips": pronunciation_tips(data.get("pronunciation_tips")),
    }


def parse_feedback(raw: str) -> dict[str, Any] | None:
    return validate_feedback(load_json_object(raw))
