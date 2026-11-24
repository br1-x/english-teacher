"""Picture description speaking: describe a bundled illustration for about 30 seconds.

The pictures are the ones the picture game ships under web/public/vocab-images. Each one has
a written description of what it shows (the language model cannot see images) and the useful
words a strong description would use. Matching those words happens locally, so the learner
always gets a result; the AI adds comments and suggestions when it is reachable.
"""
from __future__ import annotations

import re
from typing import Any

from prompts import load_json_object
from services.pronunciation import normalize

MAX_SECONDS = 45
IDEAL_SECONDS = 30
MIN_WORDS = 5
XP_PER_PICTURE = 10

PICTURES: tuple[dict[str, Any], ...] = (
    {"id": "park", "title": "Bogʼda dam olish",
     "scene": "A sunny park with tall trees, a winding path and a fountain. A woman sits on a wooden bench "
              "reading a book, a boy runs after a football, a woman relaxes on a picnic blanket and a man "
              "sits on the grass. There are flower bushes everywhere.",
     "words": ("bench", "fountain", "path", "picnic blanket", "flowers", "trees", "relax", "reading",
               "running", "football", "grass", "peaceful")},
    {"id": "library", "title": "Kutubxona",
     "scene": "A library with tall bookshelves full of colourful books. A librarian at the desk hands a book "
              "to a girl, a boy takes a book from a shelf and two children read at a table.",
     "words": ("bookshelves", "librarian", "borrow", "desk", "reading", "shelf", "quiet", "students",
               "table", "pick", "novel", "hand")},
    {"id": "restaurant", "title": "Restoranda",
     "scene": "The front of a restaurant with a striped awning, big windows and plants in pots. Below, a man "
              "and a woman eat at a round table: he has a steak with vegetables, she has a salad, with water "
              "and orange juice.",
     "words": ("restaurant", "awning", "steak", "salad", "vegetables", "juice", "couple", "enjoy",
               "delicious", "table", "meal", "dining")},
    {"id": "festival", "title": "Bayram",
     "scene": "A family celebrating a birthday: parents and two children in party hats cheer around a "
              "chocolate cake with candles. There are balloons, flags, confetti, fireworks and wrapped presents.",
     "words": ("birthday", "celebrate", "party hats", "balloons", "candles", "cake", "presents", "confetti",
               "cheerful", "fireworks", "decorations", "excited")},
    {"id": "school", "title": "Maktab",
     "scene": "A school building with a red roof and a flag. In front, a teacher stands by a blackboard and "
              "explains something to four pupils sitting at desks; one girl raises her hand.",
     "words": ("teacher", "pupils", "blackboard", "desks", "explain", "raise", "hand", "lesson",
               "classroom", "building", "attention", "question")},
    {"id": "farmer", "title": "Fermer",
     "scene": "A smiling farmer in a straw hat and overalls stands with arms folded in front of a red barn "
              "and a silo. Next to him are a cow and a hen, and on the other side rows of corn, tomatoes "
              "and cabbages.",
     "words": ("farmer", "barn", "straw hat", "cow", "hen", "crops", "corn", "tomatoes", "cabbages",
               "field", "countryside", "harvest")},
    {"id": "factory", "title": "Zavod",
     "scene": "A modern factory with two chimneys. Inside, robotic arms move boxes along a conveyor belt. "
              "Outside, a forklift carries a pallet of boxes and a lorry is being loaded.",
     "words": ("factory", "robots", "conveyor belt", "machines", "boxes", "forklift", "lorry", "loaded",
               "production", "automated", "warehouse", "chimneys")},
    {"id": "chef", "title": "Oshxona",
     "scene": "A head chef in a white uniform and tall hat stands with arms folded in a busy professional "
              "kitchen. Behind him cooks chop vegetables, stir a pot on the stove and prepare salads.",
     "words": ("chef", "kitchen", "cooks", "chopping", "vegetables", "stove", "pot", "uniform",
               "busy", "prepare", "ingredients", "plates")},
    {"id": "pollution", "title": "Ifloslanish",
     "scene": "A sad Earth in the middle of three scenes: factory chimneys pushing out dark smoke, a pipe "
              "pouring black waste into the sea with plastic bottles floating and a dead fish, and oil "
              "leaking from a barrel onto dry land with rubbish bags and a dead tree.",
     "words": ("pollution", "smoke", "chimneys", "waste", "plastic", "ocean", "oil", "rubbish",
               "environment", "harmful", "damage", "dead")},
    {"id": "recycling", "title": "Qayta ishlash",
     "scene": "The recycling cycle: a green bin full of bottles and cans, a recycling lorry, a recycling "
              "plant where bottles move on a belt and become plastic pellets, and new products such as a "
              "chair, a plant pot and a box.",
     "words": ("recycling", "bin", "bottles", "cans", "lorry", "collected", "plant", "process",
               "pellets", "products", "cycle", "reuse")},
    {"id": "office", "title": "Ofis",
     "scene": "A two-floor office. Upstairs a man works on a laptop by a window and a woman uses a desktop "
              "computer. Downstairs two colleagues discuss something at a desk and a man carries a box "
              "past filing cabinets and folders.",
     "words": ("office", "colleagues", "laptop", "computer", "meeting", "discuss", "folders", "carry",
               "filing cabinet", "desk", "staff", "plants")},
    {"id": "market", "title": "Uy savdosi",
     "scene": "Two people exchanging a house: a man and a woman face each other with a house between them, "
              "money and coins above and a set of house keys below, with arrows showing the exchange.",
     "words": ("buy", "sell", "house", "keys", "money", "coins", "property", "deal", "exchange",
               "agreement", "price", "owner")},
    {"id": "city", "title": "Shahar",
     "scene": "A huge, busy city crossing at night, full of people walking in every direction under tall "
              "buildings covered in bright advertising screens and neon signs.",
     "words": ("crowded", "crossing", "pedestrians", "skyscrapers", "advertisements", "lights", "night",
               "busy", "screens", "signs", "street", "rush")},
    {"id": "hotel", "title": "Mehmonxona",
     "scene": "A cosy old inn: upstairs a bedroom with two beds, a lamp and a wardrobe; downstairs a "
              "barman serves a customer at the bar and three friends laugh at a table by a fireplace.",
     "words": ("inn", "bedroom", "beds", "wardrobe", "fireplace", "cosy", "guests", "bar", "friends",
               "traditional", "wooden", "warm")},
)

PICTURE_INDEX = {picture["id"]: picture for picture in PICTURES}


def _pattern(phrase: str) -> re.Pattern[str]:
    """Phrase regex accepting simple inflections of its last word (s/es/ed/ing, e- and y-endings)."""
    *head, last = phrase.lower().split()
    if last.endswith("e"):
        tail = re.escape(last[:-1]) + r"(?:e|es|ed|ing)"
    elif last.endswith("y") and len(last) > 3:
        tail = re.escape(last[:-1]) + r"(?:y|ies|ied|ying)"
    elif last.endswith("s") and len(last) > 3:
        tail = re.escape(last[:-1]) + r"s?"
    else:
        tail = re.escape(last) + r"(?:s|es|ed|ing|" + re.escape(last[-1]) + r"ing|" + re.escape(last[-1]) + r"ed)?"
    return re.compile(r"\b" + r"\s+".join([*map(re.escape, head), tail]) + r"\b")


def match_words(picture: dict[str, Any], transcript: str) -> dict[str, list[str]]:
    """Which of the picture's useful words the learner said."""
    heard = " ".join(normalize(token) for token in transcript.split())
    used = [word for word in picture["words"] if _pattern(word).search(heard)]
    return {"used": used, "missed": [word for word in picture["words"] if word not in used]}


def public(picture: dict[str, Any]) -> dict[str, Any]:
    """Card data shown before the attempt (the useful words come only with the result)."""
    return {"id": picture["id"], "title": picture["title"], "image": f"/vocab-images/{picture['id']}.jpg"}


FEEDBACK_SYSTEM = """You are a friendly IELTS Speaking teacher for an Uzbek learner. The learner \
described a picture aloud for about 30 seconds. You cannot see the picture: you get a written \
description of it. Judge the vocabulary and accuracy of the description. Write comments in Uzbek \
(Latin script); English words and examples stay in English."""


def build_feedback_prompt(picture: dict[str, Any], transcript: str, used: list[str], missed: list[str]) -> tuple[str, str]:
    user = f"""Picture: {picture['scene']}
Useful words for this picture: {", ".join(picture['words'])}
Useful words the learner used: {", ".join(used) or "none"}

Automatic transcript of the learner's description:
<<<
{transcript}
>>>

Return ONLY a JSON object:
{{
  "feedback_uz": "2-3 sentences: what was described well and what was missing",
  "good_words": ["other strong words or phrases the learner used, verbatim"],
  "suggestions": [{{"word": "a useful word they did not use", "example": "a sentence about this picture using it"}}],
  "model_answer": "a natural Band 7 description of this picture, 4-5 sentences"
}}
Give 3-5 suggestions, preferring these unused words: {", ".join(missed[:8]) or "any precise words"}."""
    return FEEDBACK_SYSTEM, user


def parse_feedback(raw: str) -> dict[str, Any] | None:
    data = load_json_object(raw)
    if not isinstance(data, dict) or not str(data.get("feedback_uz") or "").strip():
        return None
    suggestions = []
    for item in data.get("suggestions") or []:
        if isinstance(item, dict) and str(item.get("word") or "").strip():
            suggestions.append({"word": str(item["word"]).strip(), "example": str(item.get("example") or "").strip()})
    good = data.get("good_words")
    return {
        "feedback_uz": str(data["feedback_uz"]).strip(),
        "good_words": [str(w).strip() for w in good if str(w).strip()][:6] if isinstance(good, list) else [],
        "suggestions": suggestions[:5],
        "model_answer": str(data.get("model_answer") or "").strip(),
    }
