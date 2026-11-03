"""
Reading / Listening mashqi generatsiyasi — Phase 2.5 / 2.7.

Modul prompt qurish, model javobini ajratish va Listening audiosini
saqlash bilan shug'ullanadi. Router yupqa qoladi — `routers/coach.py`
-> `services/coaching.py` juftligi bilan bir xil uslub.

=== Nega promptda `[[TEST]]` shartnomasi QAYTA yozilgan? ===
Markerlar (`QUIZ_OPEN` / `QUIZ_CLOSE`) `prompts/__init__.py` dan olinadi —
ya'ni yagona manba saqlanadi. CLAUDE.md ogohlantirishi: markerni uch joyda
birga o'zgartirish kerak, shuning uchun bu yerda qattiq yozilmaydi.

=== 2.6 — `true_false_not_given` va `matching_headings` ===
`_validate_payload` bu ikki turni MAJBURIY tuzilish bilan qabul qiladi
(matching_headings -> `items` + `targets` + lug'at `answer`). Model
tuzilishni tushirmay qo'ysa, savol jimgina tashlab yuboriladi va o'quvchi
kam savol ko'radi. Shuning uchun tuzilish promptda AYNAN ko'rsatilgan.
"""

from __future__ import annotations

import hashlib
import logging
from pathlib import Path

from config import settings
from prompts import QUIZ_CLOSE, QUIZ_OPEN

logger = logging.getLogger(__name__)


# =============================================================================
#  Test shartnomasi (model o'qiydigan qism)
# =============================================================================

_QUIZ_CONTRACT = f"""
Output the questions inside these exact markers:

{QUIZ_OPEN}
{{"type": "quiz", "title": "...", "skill": "reading", "difficulty": "B1",
  "questions": [ ... ]}}
{QUIZ_CLOSE}

Allowed `kind` values and the EXACT required shape of each:

1. "multiple_choice" — needs "options" (2+ strings) and "answer" (the option text):
   {{"id": 1, "kind": "multiple_choice", "prompt": "She has lived here ___ 2019.",
     "options": ["for", "since", "from"], "answer": "since",
     "explanation_uz": "'since' — aniq vaqt nuqtasidan boshlab."}}

2. "true_false_not_given" — "answer" is "True", "False" or "Not Given":
   {{"id": 2, "kind": "true_false_not_given",
     "prompt": "The author believes the scheme failed.",
     "answer": "Not Given", "explanation_uz": "Matnda bu haqda gap yo'q."}}

3. "matching_headings" — MUST have "items", "targets" AND a dict "answer"
   (paragraph -> heading). Omitting any of the three makes the question
   unusable, so always include all three:
   {{"id": 3, "kind": "matching_headings",
     "prompt": "Match each paragraph with the correct heading.",
     "items": ["Paragraph A", "Paragraph B"],
     "targets": ["i. Urban growth", "ii. Decline of bees", "iii. Farming"],
     "answer": {{"Paragraph A": "i. Urban growth", "Paragraph B": "ii. Decline of bees"}},
     "explanation_uz": "A paragraf shahar o'sishi haqida."}}

4. "fill_blank" — "answer" is the missing word(s).
5. "short_answer" — "answer" is a list of key words, or a short string.

Every question MUST have a non-empty "answer" and an "explanation_uz"
in Uzbek. Do not translate the question prompts — keep them in English.
""".strip()


def quiz_contract() -> str:
    """Model uchun test shartnomasi matni."""
    return _QUIZ_CONTRACT


# =============================================================================
#  Reading (2.5)
# =============================================================================

READING_SYSTEM = """You are an IELTS Reading tutor for an Uzbek student who \
targets Band 7+. You write exam-style comprehension questions about the \
passage you are given.

Write your short commentary in Uzbek, in 2-4 sentences: what the passage is \
about, and one strategy tip for this question type. Then output the questions.

Question order must follow the passage order. Vary the question kinds — use \
at least one "true_false_not_given" and, when the passage has clear \
paragraph structure, at least one "matching_headings" question."""


def build_reading_prompt(
    *,
    title: str,
    passage: str,
    difficulty: str,
    num_questions: int,
) -> tuple[str, str]:
    """
    Reading mashqi uchun `(system, user)` juftligini quradi.

    Matn to'liq beriladi — qisqartirilmaydi. Sabab: savol matnning
    istalgan joyidan chiqishi mumkin, va `num_ctx=8192` ichida
    odatiy IELTS matni (~700-900 so'z) bemalol sig'adi.
    """
    user = f"""Passage title: {title or "(noma'lum)"}
Target difficulty: {difficulty} (CEFR)
Number of questions: {num_questions}

--- BEGIN PASSAGE ---
{passage}
--- END PASSAGE ---

Write {num_questions} IELTS Reading questions about this passage.

{_QUIZ_CONTRACT}"""
    return READING_SYSTEM, user


# =============================================================================
#  Listening (2.7)
# =============================================================================

LISTENING_SYSTEM = """You are an IELTS Listening tutor for an Uzbek student \
who targets Band 7+. You write the transcript of a listening passage and the \
comprehension questions about it.

Rules for the transcript:
- Write ONLY the spoken words, as a native speaker would say them. No stage
  directions, no speaker labels other than "Speaker 1:" / "Speaker 2:" when a
  conversation is needed, no headings, no markdown.
- The transcript is read aloud by text-to-speech, so it must be pronounceable
  as-is: spell out numbers and abbreviations the way they should be spoken.
- Length: about 300-450 words.

Write the transcript first as plain text, then the questions."""


def build_listening_prompt(
    *,
    topic: str,
    section: int,
    difficulty: str,
    num_questions: int,
) -> tuple[str, str]:
    """Listening mashqi uchun `(system, user)` juftligini quradi."""
    user = f"""Topic: {topic}
IELTS Listening Section: {section} of 4
Target difficulty: {difficulty} (CEFR)
Number of questions: {num_questions}

Write the transcript of a Section {section} listening passage on this topic,
then write {num_questions} questions about it.

{_QUIZ_CONTRACT}"""
    return LISTENING_SYSTEM, user


def build_listening_questions_prompt(
    *,
    script: str,
    section: int,
    difficulty: str,
    num_questions: int,
) -> tuple[str, str]:
    """
    Tayyor skript bo'lganda faqat savollar uchun prompt.

    IELTS Extremes materiallaridan foydalanganda skript allaqachon
    tayyor, shuning uchun model faqat savollar tuzadi.
    """
    user = f"""You have the following IELTS Listening Section {section} transcript:

---
{script[:2000]}
---

Write {num_questions} IELTS-style questions based on this transcript.
Target difficulty: {difficulty} (CEFR)

{_QUIZ_CONTRACT}"""
    return LISTENING_SYSTEM, user


# =============================================================================
#  Listening audiosi (2.7)
# =============================================================================
#  `tts.synthesize()` MP3 baytlarini qaytaradi (yo'l emas), shuning uchun
#  uni diskka o'zimiz yozamiz va keyin `FileResponse` orqali beramiz.


def listening_audio_dir() -> Path:
    """Listening MP3 fayllari saqlanadigan papka."""
    return settings.media_dir / "listening"


def save_listening_audio(audio: bytes) -> str:
    """
    MP3 ni diskka yozadi va fayl nomini qaytaradi.

    Nom — kontentning hash'i. Shunday qilib bir xil skript ikki marta
    sintez qilinsa ham diskda bitta fayl qoladi (tabiiy kesh).
    """
    digest = hashlib.sha256(audio).hexdigest()[:32]
    name = f"{digest}.mp3"

    target = listening_audio_dir() / name
    if target.is_file() and target.stat().st_size > 0:
        return name

    directory = listening_audio_dir()
    directory.mkdir(parents=True, exist_ok=True)
    # Atomar yozish: yarim yozilgan MP3 hech qachon berilmaydi.
    tmp = target.with_suffix(".mp3.tmp")
    tmp.write_bytes(audio)
    tmp.replace(target)
    return name


def resolve_listening_audio(name: str) -> Path | None:
    """
    Fayl nomini xavfsiz yo'lga aylantiradi.

    `../` bilan papkadan chiqib ketishga urinish rad etiladi — `main.py`
    dagi SPA mount'i bilan bir xil himoya.
    """
    # Faqat oddiy fayl nomi qabul qilinadi: "abc123.mp3".
    if not name or "/" in name or "\\" in name or name.startswith("."):
        return None

    root = listening_audio_dir().resolve()
    candidate = (root / name).resolve()
    if not candidate.is_relative_to(root):
        return None
    if not candidate.is_file():
        return None
    return candidate


def extract_script_and_test(raw: str) -> tuple[str, dict | None]:
    """
    Model javobini skript va testga ajratadi.

    `extract_test_payload` markerlar orasidagi JSON'ni oladi va qolgan
    matnni qaytaradi — skript aynan o'sha qolgan matn. Ya'ni model
    skriptni markerlardan OLDIN yozishi kerak (prompt shuni talab qiladi).
    """
    from prompts import extract_test_payload

    prose, test = extract_test_payload(raw)
    return prose.strip(), test
