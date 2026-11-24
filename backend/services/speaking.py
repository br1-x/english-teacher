"""IELTS Speaking Part 1: question bank, AI band estimate prompt and its validation.

The learner records one answer; `services/stt.py` turns it into a transcript and
the shared LLM client estimates the four Speaking criteria. Pronunciation can only
be approximated from a transcript (plus Whisper's confidence and speech rate), so
it is labelled as approximate everywhere it is shown.
"""

from __future__ import annotations

import logging
import random
from typing import Any

from prompts import load_json_object
from services.writing import _coerce_band, _round_half_up

logger = logging.getLogger(__name__)

# Upload and recording limits. The client stops recording at MAX_RECORD_SECONDS;
# the server allows a little slack for container overhead.
MAX_RECORD_SECONDS = 60
MAX_AUDIO_SECONDS = 75
MIN_AUDIO_SECONDS = 2.0
MAX_UPLOAD_BYTES = 4 * 1024 * 1024
MIN_WORDS = 4
XP_PER_ATTEMPT = 15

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

# Familiar IELTS Part 1 topics. The text is English, as in the exam; titles are Uzbek.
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

QUESTIONS: dict[str, dict[str, str]] = {
    f"{topic['id']}-{index + 1}": {"id": f"{topic['id']}-{index + 1}", "topic": topic["id"],
                                   "topic_title": topic["title"], "question": text}
    for topic in TOPICS for index, text in enumerate(topic["questions"])
}


def topics_payload() -> list[dict[str, Any]]:
    """Topics with their questions for the topic picker (questions are not secret)."""
    return [
        {"id": topic["id"], "title": topic["title"], "emoji": topic["emoji"],
         "questions": [{"id": f"{topic['id']}-{i + 1}", "question": q} for i, q in enumerate(topic["questions"])]}
        for topic in TOPICS
    ]


def pick_question(topic: str | None = None, exclude: str | None = None,
                  rng: random.Random | None = None) -> dict[str, str]:
    """A random question, optionally from one topic, never the one just answered."""
    rng = rng or random.Random()
    pool = [q for q in QUESTIONS.values() if (not topic or q["topic"] == topic) and q["id"] != exclude]
    if not pool:
        pool = [q for q in QUESTIONS.values() if q["id"] != exclude]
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
Uzbek learner. You estimate Part 1 answers against the official IELTS Speaking \
band descriptors. Be honest and specific; do not inflate bands.

You only receive an automatic transcript of the recording, plus the speech rate \
and the speech recogniser's confidence. Pronunciation therefore can only be \
approximated: base it on the recogniser confidence, misrecognised words and \
speech rate, and say in Uzbek that it is approximate.

Write every comment in Uzbek (Latin script). Quote the learner's own words."""


def build_feedback_prompt(*, question: str, transcript: str, signals: dict[str, Any],
                          target_band: float | None) -> tuple[str, str]:
    target = f"\nLearner's target band: {target_band:g}" if target_band else ""
    confidence = signals.get("confidence")
    user = f"""IELTS Speaking Part 1.
Examiner question: {question}

Automatic transcript of the learner's answer:
<<<
{transcript}
>>>

Duration: {signals['duration']} seconds · {signals['words']} words · {signals['words_per_minute']} words per minute
Speech recogniser confidence (0-1): {confidence if confidence is not None else 'unknown'}{target}

A good Part 1 answer is 2-4 sentences (about 20-40 seconds): a direct answer, a reason and an example.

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
  "sample_answer": "a natural Band {_sample_band(target_band):g} answer to the same question, 3-4 sentences, keeping the learner's ideas",
  "useful_phrases": ["short English phrase", "..."]
}}
Rules: bands from 1.0 to 9.0 in half-band steps; overall_band is the average rounded to the
nearest half band (.25 and .75 round up). Give 1-4 corrections copied from the transcript (none
if the answer is already correct). Give 2-4 useful_phrases for this topic."""
    return FEEDBACK_SYSTEM, user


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
    }


def parse_feedback(raw: str) -> dict[str, Any] | None:
    return validate_feedback(load_json_object(raw))
