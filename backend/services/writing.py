"""
Writing topshirig'i va tahlili (Phase 3.1).

Modul prompt qurish, model javobini ajratish va tahlilni tekshirish bilan
shug'ullanadi. Router yupqa qoladi — `routers/coach.py` -> `services/coaching.py`
va `routers/content.py` -> `services/content/generate.py` juftliklari bilan
bir xil uslub.

=== Nega ALOHIDA marker juftligi? ===
`[[TEST]]` (`QUIZ_OPEN`) ni qayta ishlatib bo'lmaydi: `prompts._validate_payload`
uni test deb qabul qiladi, `questions` maydonini talab qiladi va yozma ish
tahlilini JIMGINA yo'q qilardi. Shuning uchun `[[FEEDBACK]]`
(`FEEDBACK_OPEN`) ishlatiladi — u `prompts/__init__.py` dagi yagona manbadan
olinadi, bu yerda qattiq yozilmaydi (CLAUDE.md: markerni hamma joyda birga
o'zgartirish kerak).

=== Nega JSON, oddiy matn emas? ===
Har bir mezon bo'yicha ALOHIDA band kerak (IELTS'da to'rtta mezon bor), va
frontend ularni jadval qilib ko'rsatadi. Bitta umumiy band raqami o'quvchiga
"nima uchun 6.5?" degan savolga javob bermaydi.
"""

from __future__ import annotations

import logging
import math
from typing import Any

from prompts import FEEDBACK_CLOSE, FEEDBACK_OPEN, load_json_object
from services.writing_phrases import parse_upgrades

logger = logging.getLogger(__name__)

# IELTS Writing vazifalari uchun eng kam so'z soni. Bu qoidani backend
# belgilaydi — frontend qattiq yozmasin, aks holda ikki joyda ajralib ketadi.
TASK1_MIN_WORDS = 150
TASK2_MIN_WORDS = 250

# Mezonlar: (kalit, o'zbekcha nomi). Task 2 uchun birinchi mezon
# "Task Response", Task 1 uchun "Task Achievement" — IELTS'da bu haqiqatan
# boshqacha nomlanadi va promptda ham shunday ko'rsatiladi.
CRITERIA: tuple[tuple[str, str], ...] = (
    ("task_achievement", "Vazifani bajarish"),
    ("coherence_cohesion", "Izchillik va bog'lanish"),
    ("lexical_resource", "Lug'at boyligi"),
    ("grammatical_range_accuracy", "Grammatik xilma-xillik va aniqlik"),
)

CRITERIA_KEYS: tuple[str, ...] = tuple(key for key, _ in CRITERIA)

# Mezon kaliti -> `writing_submissions` ustuni (`models.py`). Bu moslik
# YAGONA shu yerda yoziladi: router ham, test ham shundan foydalanadi.
# Ustun nomlari — IELTS mezonlarining bosh harflari (models.py dagi izohga
# qarang), shuning uchun `tr` Task 1 da "Task Achievement", Task 2 da
# "Task Response" bo'lib qoladi — ustun nomi o'zgarmaydi.
CRITERIA_COLUMNS: dict[str, str] = {
    "task_achievement": "band_tr",
    "coherence_cohesion": "band_cc",
    "lexical_resource": "band_lr",
    "grammatical_range_accuracy": "band_gra",
}


def min_words_for(task_type: str) -> int:
    """Vazifa turi bo'yicha eng kam so'z soni."""
    return TASK1_MIN_WORDS if task_type == "task1" else TASK2_MIN_WORDS


def criteria_labels() -> dict[str, str]:
    """Mezon kaliti -> o'zbekcha nom. Frontend shundan foydalanadi."""
    return dict(CRITERIA)


def _first_criterion_name(task_type: str) -> str:
    return "Task Achievement" if task_type == "task1" else "Task Response"


# =============================================================================
#  Shartnoma (model o'qiydigan qism)
# =============================================================================
#  DIQQAT: bu matnda `{` va `}` ko'p. Shuning uchun f-string emas,
#  `.replace()` ishlatiladi — `prompts/system_prompt.py` dagi bilan bir xil
#  sabab (`.format()` JSON qavslarini placeholder deb o'ylaydi).

_BAND_CONTRACT = """
After your commentary, output the assessment inside these exact markers:

FEEDBACK_OPEN_PLACEHOLDER
{
  "criteria": {
    "task_achievement":          {"band": 6.5, "comment_uz": "..."},
    "coherence_cohesion":        {"band": 6.0, "comment_uz": "..."},
    "lexical_resource":          {"band": 6.5, "comment_uz": "..."},
    "grammatical_range_accuracy":{"band": 6.0, "comment_uz": "..."}
  },
  "overall_band": 6.5,
  "strengths_uz": ["...", "..."],
  "improvements_uz": ["...", "..."],
  "corrected_examples": [
    {"original": "the student's wrong sentence",
     "improved": "the corrected sentence",
     "why_uz": "nima uchun shunday — o'zbekcha"}
  ],
  "phrase_upgrades": [
    {"plain": "a plain phrase copied from the essay",
     "better": "a stronger Band 7+ alternative",
     "why_uz": "qisqa sabab — o'zbekcha"}
  ]
}
FEEDBACK_CLOSE_PLACEHOLDER

Rules for the assessment:
- All FOUR criteria keys must be present, spelled EXACTLY as shown. They come
  from the IELTS band descriptors, so do not rename or omit any of them.
- Each "band" is a number from 1.0 to 9.0, in half-band steps (6.0, 6.5, 7.0).
- "overall_band" is the average of the four, rounded to the nearest half band.
  IELTS rounds .25 and .75 UP (an average of 6.25 becomes 6.5, not 6.0).
- Every "comment_uz", "why_uz" and list entry MUST be written in Uzbek.
- "comment_uz" must quote or point at something concrete in THIS essay — no
  generic advice that would fit any essay.
- Give 2-4 "corrected_examples". Copy "original" VERBATIM from the essay.
- Give 3-6 "phrase_upgrades": short plain phrases (1-5 words) copied VERBATIM
  from the essay, each with a more precise academic alternative that fits the
  same sentence grammatically when it replaces the plain phrase.
""".strip()


def band_contract() -> str:
    """Model uchun tahlil shartnomasi matni."""
    return (
        _BAND_CONTRACT.replace("FEEDBACK_OPEN_PLACEHOLDER", FEEDBACK_OPEN)
        .replace("FEEDBACK_CLOSE_PLACEHOLDER", FEEDBACK_CLOSE)
    )


# =============================================================================
#  Vazifa matnini tuzish
# =============================================================================

TASK_SYSTEM = """You are an IELTS Writing examiner who writes exam-style \
task prompts for an Uzbek student targeting Band 7+.

Write the task prompt in ENGLISH exactly as it would appear on the real exam.
Do not add a word count, timing advice, or any commentary — output the prompt \
text only, nothing else."""


def build_task_prompt(
    *,
    task_type: str,
    difficulty: str,
    topic: str | None = None,
) -> tuple[str, str]:
    """
    Writing vazifasi matni uchun `(system, user)` juftligini quradi.

    `task_type`: "task1" (grafik/ma'lumot tavsifi) yoki "task2" (esse).
    """
    if task_type == "task1":
        shape = (
            "an Academic Task 1 prompt: describe a chart, graph, table, map or "
            "process. Include the data description in words (you cannot draw), "
            "e.g. 'The chart below shows the percentage of households in owned "
            "and rented accommodation in England and Wales between 1918 and 2011.'"
        )
    else:
        shape = (
            "a Task 2 prompt: an essay question that asks for a discussion, "
            "an opinion, or a problem/solution. Use the standard IELTS wording, "
            "e.g. 'Some people believe that ... Discuss both views and give your "
            "own opinion.'"
        )

    topic_line = f"\nTopic to use: {topic}" if topic else ""
    user = f"""Write {shape}

Target difficulty: {difficulty} (CEFR)
Minimum words the student must write: {min_words_for(task_type)}{topic_line}

Output only the task prompt in English."""
    return TASK_SYSTEM, user


# =============================================================================
#  Tahlil (baholash)
# =============================================================================

FEEDBACK_SYSTEM = """You are an experienced IELTS Writing examiner for an \
Uzbek student who targets Band 7+. You assess essays against the official \
IELTS band descriptors.

Write your feedback commentary in Uzbek, in 3-6 sentences: what works, and \
what is holding the score down. Be specific and honest — do not inflate the \
band to be encouraging. Then output the structured assessment.

If the essay is under the minimum word count or does not address the task, \
say so plainly and score the Task criterion accordingly."""


def build_feedback_prompt(
    *,
    prompt: str,
    body: str,
    task_type: str,
    target_band: float | None,
) -> tuple[str, str]:
    """
    Yozma ishni baholash uchun `(system, user)` juftligini quradi.

    `body` to'liq beriladi — qisqartirilmaydi. Sabab: tahlil matnning
    istalgan joyiga tayanishi mumkin, va odatiy IELTS esse (~250-350 so'z)
    `num_ctx=8192` ichida bemalol sig'adi.
    """
    task_label = "Task 1 (Academic)" if task_type == "task1" else "Task 2"
    target_line = (
        f"\nStudent's target band: {target_band}"
        if target_band is not None
        else ""
    )
    first_criterion = _first_criterion_name(task_type)

    user = f"""Assess this IELTS Writing {task_label} response.

--- BEGIN TASK PROMPT ---
{prompt or "(no task prompt supplied)"}
--- END TASK PROMPT ---

--- BEGIN STUDENT ESSAY ---
{body}
--- END STUDENT ESSAY ---

Minimum word count for {task_label}: {min_words_for(task_type)}
Actual word count: {len(body.split())}{target_line}

For Task 1 the first criterion is "{first_criterion}" (Task Achievement);
for Task 2 it is "Task Response". Use the correct name in your commentary.

{band_contract()}"""
    return FEEDBACK_SYSTEM, user


# =============================================================================
#  Javobni ajratish
# =============================================================================


def extract_feedback(raw: str) -> tuple[str, dict[str, Any] | None]:
    """
    Model javobini izoh (prose) va tahlilga (dict) ajratadi.

    Returns:
        (toza_izoh, tahlil_dict yoki None)

    Tahlil o'qilmasa ham izoh QAYTARILADI — kontent jimgina yo'qolmasligi
    kerak (CLAUDE.md tamoyili, `extract_script_and_test` bilan bir xil).
    """
    start = raw.find(FEEDBACK_OPEN)
    if start == -1:
        return raw.strip(), None

    end = raw.find(FEEDBACK_CLOSE, start + len(FEEDBACK_OPEN))
    if end == -1:
        # Marker yopilmagan — qolgan hammasini JSON deb hisoblaymiz.
        prose = raw[:start]
        candidate = raw[start + len(FEEDBACK_OPEN) :]
    else:
        prose = raw[:start] + raw[end + len(FEEDBACK_CLOSE) :]
        candidate = raw[start + len(FEEDBACK_OPEN) : end]

    return prose.strip(), validate_feedback(load_json_object(candidate))


# =============================================================================
#  Tekshirish
# =============================================================================


def _round_half_up(value: float) -> float:
    """
    Eng yaqin yarim ballgacha yaxlitlaydi — IELTS qoidasi bo'yicha YUQORIGA.

    Python'ning `round()` i "bankir yaxlitlashi" ni ishlatadi
    (`round(12.5) == 12`), ya'ni `round(6.25 * 2) / 2` 6.0 beradi. IELTS'da
    esa o'rtacha 6.25 bo'lsa umumiy ball 6.5 bo'ladi — .25 va .75 doim
    yuqoriga yaxlitlanadi. Shuning uchun `round()` emas, shu funksiya.
    """
    return math.floor(value * 2 + 0.5) / 2


def _coerce_band(value: Any) -> float | None:
    """
    Bandni 1.0-9.0 oralig'iga keltiradi. Yaroqsiz bo'lsa — `None`.

    Model ba'zan bandni satr sifatida ("6.5") yoki oraliqdan tashqarida
    (10, 0) qaytaradi; ikkalasi ham UI'ni buzardi.
    """
    try:
        band = float(value)
    except (TypeError, ValueError):
        return None
    if not (1.0 <= band <= 9.0):
        return None
    # IELTS yarim ball qadamlarida baholanadi.
    return _round_half_up(band)


def validate_feedback(data: Any) -> dict[str, Any] | None:
    """
    Tahlil tuzilishini tekshiradi va yetishmayotgan maydonlarni to'ldiradi.

    `None` qaytarish "tahlil o'qilmadi" degani — router buni 502 ga
    aylantiradi, lekin izoh baribir qaytariladi.

    To'rtta mezonning HAMMASI bo'lishi shart: jadval to'liq bo'lmasa
    o'quvchi "qaysi tomondan yaxshilanish kerak?" degan javobni olmaydi.
    """
    if not isinstance(data, dict):
        return None

    raw_criteria = data.get("criteria")
    if not isinstance(raw_criteria, dict):
        logger.warning("Tahlilda `criteria` yo'q yoki lug'at emas.")
        return None

    criteria: dict[str, dict[str, Any]] = {}
    for key in CRITERIA_KEYS:
        entry = raw_criteria.get(key)
        if not isinstance(entry, dict):
            logger.warning("Tahlilda `%s` mezoni yo'q.", key)
            return None
        band = _coerce_band(entry.get("band"))
        if band is None:
            logger.warning("`%s` mezoni bandi yaroqsiz: %r", key, entry.get("band"))
            return None
        criteria[key] = {
            "band": band,
            "comment_uz": str(entry.get("comment_uz") or "").strip(),
        }

    overall = _coerce_band(data.get("overall_band"))
    if overall is None:
        # Model umumiy ballni tushirib qoldirsa — o'zimiz hisoblaymiz.
        # IELTS qoidasi: to'rttasining o'rtachasi, eng yaqin yarim ballgacha
        # (yuqoriga). `_round_half_up` sababi shu funksiya docstring'ida.
        mean = sum(c["band"] for c in criteria.values()) / len(criteria)
        overall = _round_half_up(mean)
        logger.info("`overall_band` yo'q edi — o'rtachadan hisoblandi: %s", overall)

    return {
        "criteria": criteria,
        "criteria_labels": criteria_labels(),
        "overall_band": overall,
        "strengths_uz": _string_list(data.get("strengths_uz")),
        "improvements_uz": _string_list(data.get("improvements_uz")),
        "corrected_examples": _examples(data.get("corrected_examples")),
        "phrase_upgrades": parse_upgrades(data.get("phrase_upgrades")),
    }


def _string_list(value: Any) -> list[str]:
    """Satrlar ro'yxatini tozalaydi (model ba'zan lug'at yoki bitta satr beradi)."""
    if isinstance(value, str):
        return [value.strip()] if value.strip() else []
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()]


def _examples(value: Any) -> list[dict[str, str]]:
    """
    Tuzatilgan misollarni tozalaydi.

    `original` va `improved` ikkalasi ham bo'lmagan yozuv tashlab yuboriladi —
    yarim misol o'quvchiga hech narsa o'rgatmaydi.
    """
    if not isinstance(value, list):
        return []

    examples: list[dict[str, str]] = []
    for item in value:
        if not isinstance(item, dict):
            continue
        original = str(item.get("original") or "").strip()
        improved = str(item.get("improved") or "").strip()
        if not original or not improved:
            continue
        examples.append(
            {
                "original": original,
                "improved": improved,
                "why_uz": str(item.get("why_uz") or "").strip(),
            }
        )
    return examples


# =============================================================================
#  Yaxshilangan variant (tarixdagi ish uchun, alohida so'rov)
# =============================================================================

IMPROVE_MAX_CHANGES = 8


def build_improve_prompt(*, prompt: str, body: str, task_type: str, target_band: float | None) -> tuple[str, str]:
    """Learner's own text, rewritten one band higher while keeping their ideas."""
    task_label = "Task 1 (Academic)" if task_type == "task1" else "Task 2"
    goal = target_band if target_band else 7.0
    system = (
        "You are an experienced IELTS Writing examiner and teacher for Uzbek learners. "
        "You rewrite a learner's answer so it would score about one band higher, "
        "keeping the learner's ideas, structure and length. You never invent new arguments."
    )
    user = f"""IELTS Writing {task_label}.
Task: {prompt or "(no task prompt supplied)"}
Target band: {goal}

Learner's answer:
<<<
{body}
>>>

Return ONLY a JSON object:
{{"improved": "<the full improved answer, same paragraphs, roughly the same length>",
  "changes": [{{"from": "<short original phrase>", "to": "<improved phrase>", "why_uz": "<one short reason in Uzbek>"}}]}}
List at most {IMPROVE_MAX_CHANGES} of the most instructive changes (grammar, vocabulary, linking, task response).
Keep the same paragraphs separated by blank lines. Uzbek text must be in Latin script."""
    return system, user


def parse_improved(raw: str, original: str) -> dict[str, Any] | None:
    """Model JSON -> {improved, changes}; None if nothing usable came back."""
    data = load_json_object(raw)
    if not isinstance(data, dict):
        return None
    improved = str(data.get("improved") or "").strip()
    if len(improved.split()) < max(20, len(original.split()) // 3):
        return None
    changes = []
    for item in data.get("changes") or []:
        if not isinstance(item, dict):
            continue
        before, after = str(item.get("from") or "").strip(), str(item.get("to") or "").strip()
        if before and after and before != after:
            changes.append({"from": before, "to": after, "why_uz": str(item.get("why_uz") or "").strip()})
    return {"improved": improved, "changes": changes[:IMPROVE_MAX_CHANGES]}
