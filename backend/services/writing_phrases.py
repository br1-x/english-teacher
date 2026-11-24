"""Band 7+ phrase upgrades: plain phrases in an essay and stronger academic alternatives.

The AI suggests upgrades for each checked essay (`phrase_upgrades` in the feedback contract);
this curated list is the fallback and also powers live suggestions while the learner types.
Every pair is chosen so that a one-tap replacement keeps the sentence grammatical.
"""
from __future__ import annotations

import re
from typing import Any

MAX_UPGRADES = 10

STATIC_UPGRADES: tuple[tuple[str, str, str], ...] = (
    ("a big problem", "a pressing issue", "Akademik uslubda “big” oʼrniga aniqroq sifat tanlang."),
    ("big problem", "serious concern", "“Serious concern” — IELTS esselarida keng ishlatiladi."),
    ("serious problem", "grave concern", "Kuchliroq va rasmiyroq birikma."),
    ("very important", "crucial", "“Very + oddiy sifat” oʼrniga bitta kuchli sifat."),
    ("important role", "pivotal role", "“Pivotal” — Band 7+ lugʼat."),
    ("very big", "substantial", "Bitta aniq sifat “very big” dan kuchliroq."),
    ("very bad", "detrimental", "“Detrimental” — zararli, akademik uslub."),
    ("very good", "highly beneficial", "Rasmiyroq va aniqroq."),
    ("very difficult", "extremely challenging", "Kuchliroq birikma."),
    ("very easy", "straightforward", "Akademik uslubga mos sifat."),
    ("very necessary", "essential", "“Necessary” kuchaytirilmaydi — “essential” yetarli."),
    ("huge", "immense", "Rasmiyroq sinonim."),
    ("a lot of people", "a significant proportion of people", "“A lot of” — soʼzlashuv uslubi."),
    ("many people think", "it is widely believed", "Shaxssiz tuzilma — akademik uslub."),
    ("some people think", "some argue", "Qisqa va akademik."),
    ("I think", "I would argue that", "Fikrni ishonchliroq ifodalaydi."),
    ("in my opinion", "from my perspective", "Takrorlanadigan iborani almashtiring."),
    ("more and more", "an increasing number of", "Akademik va aniqroq."),
    ("get better", "improve", "Phrasal verb oʼrniga bitta rasmiy feʼl."),
    ("get worse", "deteriorate", "Rasmiy feʼl — Band 7+."),
    ("go up", "rise", "Rasmiy feʼl."),
    ("go down", "decline", "Rasmiy feʼl."),
    ("deal with", "tackle", "Muammolar haqida gapirganda kuchliroq."),
    ("cut down on", "reduce", "Phrasal verb oʼrniga rasmiy feʼl."),
    ("think about", "consider", "Rasmiyroq feʼl."),
    ("find out", "discover", "Rasmiyroq feʼl."),
    ("talk about", "discuss", "“Discuss” dan keyin “about” kerak emas."),
    ("make sure", "ensure", "Bitta rasmiy feʼl."),
    ("try to", "strive to", "Kuchliroq feʼl."),
    ("bad effects", "adverse effects", "Akademik birikma."),
    ("good effects", "positive impacts", "Akademik birikma."),
    ("good for", "beneficial to", "Rasmiyroq."),
    ("bad for", "harmful to", "Rasmiyroq."),
    ("because of", "owing to", "Sabab bogʼlovchisini xilma-xil qiling."),
    ("for example", "for instance", "Takrorlanmasligi uchun sinonim."),
    ("in the end", "ultimately", "Bitta aniq ravish."),
    ("a little bit", "slightly", "Soʼzlashuv iborasi oʼrniga."),
    ("kids", "children", "“Kids” — norasmiy soʼz."),
    ("big cities", "major cities", "Akademik birikma."),
    ("this is because", "this can be attributed to the fact that", "Sababni rasmiyroq bogʼlaydi."),
)


def _occurs(phrase: str, body: str) -> bool:
    return re.search(r"(?<![\w'])" + re.escape(phrase) + r"(?![\w'])", body, flags=re.IGNORECASE) is not None


def static_upgrades(body: str) -> list[dict[str, str]]:
    """Curated upgrades whose plain phrase appears in the text (longer phrases first, no overlaps)."""
    found: list[dict[str, str]] = []
    for plain, better, why in STATIC_UPGRADES:
        if _occurs(plain, body) and not any(plain in item["plain"] for item in found):
            found.append({"plain": plain, "better": better, "why_uz": why})
    return found


def parse_upgrades(value: Any) -> list[dict[str, str]]:
    """Model `phrase_upgrades` -> clean list (the essay check happens in `merge_upgrades`)."""
    upgrades = []
    for item in value if isinstance(value, list) else []:
        if not isinstance(item, dict):
            continue
        plain = " ".join(str(item.get("plain") or "").split())
        better = " ".join(str(item.get("better") or "").split())
        if plain and better and plain.lower() != better.lower() and len(plain) <= 80 and len(better) <= 80:
            upgrades.append({"plain": plain, "better": better, "why_uz": str(item.get("why_uz") or "").strip()})
    return upgrades


def merge_upgrades(ai: list[dict[str, str]], body: str) -> list[dict[str, str]]:
    """AI upgrades that really occur in the essay first, then curated ones, deduplicated."""
    merged: list[dict[str, str]] = []
    seen: set[str] = set()
    for item in [*ai, *static_upgrades(body)]:
        key = item["plain"].lower()
        if key not in seen and _occurs(item["plain"], body):
            seen.add(key)
            merged.append(item)
    return merged[:MAX_UPGRADES]


def catalogue() -> list[dict[str, str]]:
    """The curated list for live suggestions in the editor."""
    return [{"plain": plain, "better": better, "why_uz": why} for plain, better, why in STATIC_UPGRADES]
