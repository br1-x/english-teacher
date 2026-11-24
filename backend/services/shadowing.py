"""Shadowing: listen to a native sentence (TTS), say it back, compare word by word.

Sentence sets are written for this app, grouped by CEFR level and topic. Numbers are spelled
out and contractions kept rare so the speech recogniser's transcript compares fairly.
"""
from __future__ import annotations

from functools import lru_cache
from typing import Any

MAX_SECONDS = 25
PASS_ACCURACY = 70
XP_PER_SENTENCE = 3

# Text-to-speech rates the learner can pick (edge-tts prosody rate).
SPEEDS = ({"id": "slow", "label": "Sekin", "rate": "-30%"},
          {"id": "steady", "label": "Oʼrtacha", "rate": "-15%"},
          {"id": "natural", "label": "Tabiiy", "rate": "+0%"})

SETS: tuple[dict[str, Any], ...] = (
    {"id": "a2-daily", "level": "A2", "title": "Kundalik hayot", "emoji": "☀️", "sentences": (
        "I usually get up early and have breakfast with my family.",
        "My sister works in a small shop near our house.",
        "We often go to the park on Sunday afternoons.",
        "I would like a cup of tea with some lemon, please.",
        "The bus was late again this morning.",
        "Could you tell me the way to the station?",
    )},
    {"id": "a2-food", "level": "A2", "title": "Taomlar", "emoji": "🍲", "sentences": (
        "My favourite meal is rice with meat and carrots.",
        "We have dinner together every evening at home.",
        "I do not eat much sugar because it is bad for my teeth.",
        "This soup is hot, so please be careful.",
        "On holidays my grandmother cooks for the whole family.",
        "Fresh fruit is cheap in the market in summer.",
    )},
    {"id": "b1-study", "level": "B1", "title": "Oʼqish va ish", "emoji": "📚", "sentences": (
        "I chose this subject because I have always been interested in science.",
        "The most difficult part of my course is writing long reports.",
        "If I had more free time, I would learn another language.",
        "My teacher encouraged me to take part in the competition.",
        "Working in a team helps me to share ideas and solve problems faster.",
        "I am planning to apply for a scholarship next year.",
    )},
    {"id": "b1-travel", "level": "B1", "title": "Sayohat", "emoji": "✈️", "sentences": (
        "Last summer we travelled to the mountains for a week.",
        "The view from the top of the hill was absolutely beautiful.",
        "I prefer travelling by train because I can relax and read.",
        "We got lost on the first day, but a local family helped us.",
        "Before a trip I always check the weather and book a hotel.",
        "Visiting new places teaches you a lot about other cultures.",
    )},
    {"id": "b2-tech", "level": "B2", "title": "Texnologiya", "emoji": "💻", "sentences": (
        "Smartphones have completely changed the way people communicate.",
        "Many experts believe that artificial intelligence will create new kinds of jobs.",
        "Spending too much time online can have a negative effect on sleep.",
        "Online courses give people in remote areas access to good education.",
        "Companies should be more careful about how they collect personal data.",
        "Although technology saves time, it can also make us less patient.",
    )},
    {"id": "b2-environment", "level": "B2", "title": "Atrof-muhit", "emoji": "🌍", "sentences": (
        "Air pollution has become a serious problem in many large cities.",
        "Governments could encourage people to use public transport instead of cars.",
        "Recycling plastic is important, but reducing waste is even better.",
        "Rising temperatures are affecting farmers and the food they grow.",
        "Planting trees in cities makes the air cleaner and the streets cooler.",
        "Individuals can make a difference by changing their daily habits.",
    )},
    {"id": "c1-society", "level": "C1", "title": "Jamiyat", "emoji": "🏛️", "sentences": (
        "It could be argued that education is the most effective way to reduce inequality.",
        "Urbanisation has brought undeniable benefits, yet it has also weakened traditional communities.",
        "Public health campaigns are far more effective when they target young people.",
        "There is a growing tendency for people to delay starting a family.",
        "Investing in public libraries is a relatively inexpensive way to support lifelong learning.",
        "Whether this trend is positive largely depends on how governments respond to it.",
    )},
    {"id": "c1-ielts", "level": "C1", "title": "IELTS iboralar", "emoji": "🎯", "sentences": (
        "That is a difficult question, but I would say the answer depends on the situation.",
        "From my point of view, the advantages clearly outweigh the disadvantages.",
        "Something that particularly stands out in my memory is my first day at university.",
        "I have never really thought about it before, but it is an interesting idea.",
        "On the one hand it saves money, while on the other hand it takes more time.",
        "Looking back, I realise that experience taught me to be more independent.",
    )},
)


@lru_cache(maxsize=1)
def sentence_index() -> dict[str, str]:
    """`set-id:index` -> sentence."""
    return {f"{s['id']}:{i}": text for s in SETS for i, text in enumerate(s["sentences"])}


def sets_payload(best: dict[str, float]) -> list[dict[str, Any]]:
    """Sets with sentences and the learner's best accuracy per sentence (None before the first try)."""
    return [{"id": s["id"], "level": s["level"], "title": s["title"], "emoji": s["emoji"],
             "sentences": [{"index": i, "text": text, "best": best.get(f"{s['id']}:{i}")}
                           for i, text in enumerate(s["sentences"])]}
            for s in SETS]
