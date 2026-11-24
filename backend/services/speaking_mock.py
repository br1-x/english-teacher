"""Full IELTS Speaking mock: Part 1 interview, Part 2 cue card and an adaptive Part 3 discussion.

The plan is built from the shared question bank (`services/speaking.bank`). Each answer is
transcribed when it arrives; two Part 3 questions are rewritten by the AI as follow-ups to
what the learner has just said (the bank question stays as the fallback). One AI call at the
end grades the whole test on the four Speaking criteria and gives a tip per answer.
"""
from __future__ import annotations

import random
from typing import Any

from prompts import load_json_object
from services import speaking
from services.pronunciation import normalize

PART1_COUNTS = (3, 2)  # questions from the first and the second Part 1 topic
PART3_QUESTIONS = 4
ADAPTIVE_PART3 = (1, 3)  # Part 3 positions the AI rewrites as follow-ups
STALE_HOURS = 3
XP_MOCK = 60
MIN_GRADED_WORDS = 40

INTRO_PART1 = ("Good morning. My name is Selfi and I will be your examiner today. In this first part, "
               "I'd like to ask you some questions about yourself.")
INTRO_PART1_NEXT = "Now let's move on to a different topic."
INTRO_PART2 = ("Now I'm going to give you a topic, and I'd like you to talk about it for one to two minutes. "
               "Before you talk, you'll have one minute to think about what you're going to say. "
               "You can make some notes if you wish. Here is your topic.")
INTRO_PART3 = ("We've been talking about {topic}. I'd like to discuss with you one or two more general "
               "questions related to this.")
CLOSING = "Thank you. That is the end of the speaking test."

GENERIC_PART3 = (
    "How do you think this will change in the future?",
    "Do you think people in other countries see this differently? Why?",
    "What are the advantages and disadvantages of this for society?",
    "Why do you think some people disagree with this view?",
)


def _item(index: int, part: int, question: dict[str, Any], topic_title: str, intro: str = "",
          adaptive: bool = False) -> dict[str, Any]:
    return {"index": index, "part": part, "question_id": question["id"], "question": question["question"],
            "points": list(question.get("points") or []), "topic_title": topic_title, "intro": intro,
            "adaptive": adaptive}


def _prefer_current(topics: list[dict[str, Any]], rng: random.Random) -> list[dict[str, Any]]:
    current = [t for t in topics if t.get("current")]
    pool = current if len(current) >= 2 and rng.random() < 0.7 else topics
    return rng.sample(pool, len(pool))


def build_plan(rng: random.Random | None = None) -> list[dict[str, Any]]:
    """The examiner's script: 5 Part 1 questions on two topics, one cue card and four Part 3 questions."""
    rng = rng or random.Random()
    bank = speaking.bank()
    plan: list[dict[str, Any]] = []

    part1 = [t for t in _prefer_current(bank[1], rng) if len(t["questions"]) >= 2][:2]
    for number, (topic, count) in enumerate(zip(part1, PART1_COUNTS)):
        for position, question in enumerate(topic["questions"][:count]):
            intro = (INTRO_PART1 if number == 0 else INTRO_PART1_NEXT) if position == 0 else ""
            plan.append(_item(len(plan), 1, question, topic["title"], intro))

    part3_topics = {t["id"]: t for t in bank[3]}
    cards = [(t, q) for t in _prefer_current(bank[2], rng) for q in t["questions"]]
    linked = [(t, q) for t, q in cards if q.get("part3_topic") in part3_topics]
    topic, card = (linked or cards)[0]
    plan.append(_item(len(plan), 2, card, topic["title"], INTRO_PART2))

    discussion = part3_topics.get(card.get("part3_topic") or "") or rng.choice(bank[3])
    questions = list(discussion["questions"][:PART3_QUESTIONS])
    for fallback in GENERIC_PART3[len(questions):PART3_QUESTIONS]:
        questions.append({"id": f"{discussion['id']}-generic", "question": fallback})
    cue = card["question"].removeprefix("Describe ").rstrip(".")
    for position, question in enumerate(questions):
        intro = INTRO_PART3.format(topic=cue) if position == 0 else ""
        plan.append(_item(len(plan), 3, question, discussion["title"], intro, adaptive=position in ADAPTIVE_PART3))
    return plan


# ---------------------------------------------------------------------------
#  Adaptive Part 3 follow-up
# ---------------------------------------------------------------------------

FOLLOW_UP_SYSTEM = ("You are a friendly but professional IELTS Speaking examiner running Part 3, the "
                    "two-way discussion. You ask one question at a time, in natural spoken English.")


def build_follow_up_prompt(*, cue_card: str, question: str, answer: str, fallback: str) -> tuple[str, str]:
    user = f"""Part 2 cue card: {cue_card}
Your previous Part 3 question: {question}
The candidate's answer (automatic transcript): {answer or "(no answer)"}
Your next planned question: {fallback}

Ask the next Part 3 question. It must follow up on something the candidate actually said,
moving to a more general or abstract level (society, comparison, causes, the future).
If the answer gives you nothing to build on, use the planned question.
At most 25 words, one question only.
Return ONLY JSON: {{"question": "..."}}"""
    return FOLLOW_UP_SYSTEM, user


def parse_follow_up(raw: str) -> str | None:
    data = load_json_object(raw)
    question = " ".join(str(data.get("question") or "").split()) if isinstance(data, dict) else ""
    if not question.endswith("?") or not 4 <= len(question.split()) <= 35:
        return None
    return question


# ---------------------------------------------------------------------------
#  Final grading
# ---------------------------------------------------------------------------

GRADE_SYSTEM = speaking.FEEDBACK_SYSTEM.replace(
    "You estimate answers to one part of the Speaking test",
    "You grade a complete Speaking test (Parts 1, 2 and 3)",
)


def build_grade_prompt(plan: list[dict[str, Any]], answers: list[dict[str, Any]],
                       target_band: float | None) -> tuple[str, str]:
    lines: list[str] = []
    part = 0
    for item, answer in zip(plan, answers):
        if item["part"] != part:
            part = item["part"]
            lines.append(f"\n== Part {part} ({speaking.PARTS[part]['name']}) ==")
        question = item["question"]
        if item["points"]:
            question += " (You should say: " + "; ".join(item["points"]) + ")"
        lines.append(f"Q{item['index'] + 1}: {question}")
        if answer.get("skipped"):
            lines.append(f"A{item['index'] + 1}: (no answer)")
            continue
        signals = answer.get("signals") or {}
        lines.append(f"A{item['index'] + 1} ({signals.get('duration', 0)} s, {signals.get('words_per_minute', 0)} wpm, "
                     f"recogniser confidence {signals.get('confidence') or 'unknown'}): {answer['transcript']}")
    unclear = unclear_words(answers)
    target = f"\nLearner's target band: {target_band:g}" if target_band else ""
    user = f"""Complete IELTS Speaking test, automatic transcripts of the learner's answers:
{chr(10).join(lines)}
{target}{speaking.unclear_line(unclear)}

Grade the whole test like an examiner: Part 2 shows the ability to speak at length, Part 3 the
ability to discuss abstract ideas. Unanswered questions lower Fluency and Coherence.

Return ONLY a JSON object:
{{
  "criteria": {{
    "fluency_coherence":          {{"band": 6.0, "comment_uz": "..."}},
    "lexical_resource":           {{"band": 6.0, "comment_uz": "..."}},
    "grammatical_range_accuracy": {{"band": 6.0, "comment_uz": "..."}},
    "pronunciation":              {{"band": 6.0, "comment_uz": "taxminiy: ..."}}
  }},
  "overall_band": 6.0,
  "summary_uz": "3-4 sentences: overall impression and the two most important things to improve",
  "answers": [{{"q": 1, "tip_uz": "one concrete tip for this answer", "better": "one improved sentence the learner could have said"}}]{speaking.TIPS_FIELD if unclear else ""}
}}
Rules: bands from 1.0 to 9.0 in half-band steps; quote the learner's words in comments; give one
"answers" entry for every answered question (q is the question number)."""
    return GRADE_SYSTEM, user


def unclear_words(answers: list[dict[str, Any]]) -> list[str]:
    """The least clearly heard words across the whole test (at most 8, most frequent first)."""
    counts: dict[str, int] = {}
    for answer in answers:
        for word in (answer.get("pronunciation") or {}).get("unclear") or []:
            counts[word] = counts.get(word, 0) + 1
    return sorted(counts, key=lambda word: -counts[word])[:8]


def parse_grade(raw: str, plan: list[dict[str, Any]], answers: list[dict[str, Any]]) -> dict[str, Any] | None:
    data = load_json_object(raw)
    base = speaking.validate_feedback(data)
    if base is None or not isinstance(data, dict):
        return None
    answered = {item["index"] for item, answer in zip(plan, answers) if not answer.get("skipped")}
    tips: dict[int, dict[str, str]] = {}
    for entry in data.get("answers") or []:
        if not isinstance(entry, dict):
            continue
        try:
            index = int(entry.get("q")) - 1
        except (TypeError, ValueError):
            continue
        tip = str(entry.get("tip_uz") or "").strip()
        if index in answered and tip:
            tips[index] = {"tip_uz": tip, "better": str(entry.get("better") or "").strip()}
    unclear = unclear_words(answers)
    tips_by_word = {normalize(t["word"]): {"ipa": t["ipa"], "tip_uz": t["tip_uz"]} for t in base["pronunciation_tips"]}
    return {
        "criteria": base["criteria"],
        "criteria_labels": base["criteria_labels"],
        "overall_band": base["overall_band"],
        "summary_uz": base["summary_uz"],
        "answers": [{"index": index, **tip} for index, tip in sorted(tips.items())],
        "pronunciation": {"unclear": unclear, "tips": {w: tips_by_word[w] for w in unclear if w in tips_by_word}},
        "signals": overall_signals(answers),
    }


def overall_signals(answers: list[dict[str, Any]]) -> dict[str, Any]:
    spoken = [a for a in answers if not a.get("skipped")]
    words = sum(len(a["transcript"].split()) for a in spoken)
    seconds = sum(float(a.get("duration") or 0) for a in spoken)
    confidences = [a["signals"]["confidence"] for a in spoken if (a.get("signals") or {}).get("confidence") is not None]
    return {"answered": len(spoken), "skipped": len(answers) - len(spoken), "words": words,
            "duration": round(seconds), "words_per_minute": round(words / max(seconds, 1) * 60),
            "confidence": round(sum(confidences) / len(confidences), 2) if confidences else None}
