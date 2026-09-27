"""
Test paytida interaktiv yordam ("hint") uchun sof mantiq (Talab #5).

O'quvchi Reading/Listening testida bitta savolda tiqilib qolsa, AI undan
JAVOBNI aytmasdan yo'l ko'rsatishi kerak:
  - Reading: qaysi paragrafga qarash, murakkab grammatikani tushuntirish,
    paraphrase tuzog'ini ko'rsatish
  - Listening: kutilayotgan so'z turkumi, eshitilishi mumkin bo'lgan
    sinonimlar

=== JAVOBNI OSHKOR QILMASLIK (asosiy qaror) ===
Eng ishonchli himoya — modelga javobni UMUMAN bermaslik.
`strip_answer_key()` savoldan `answer` va `explanation` maydonlarini
olib tashlaydi, prompt esa faqat shundan KEYIN quriladi. Ya'ni model
to'g'ri javobni bilmaydi ham — tasodifan aytib qo'yishi mumkin emas.

Promptda "javobni aytmang" deb yozish 7B model uchun yetarli kafolat
emas; maydonni butunlay olib tashlash — strukturaviy kafolat. Ikkalasi
birga ishlatiladi (himoya qatlamlari).

DIQQAT: Listening uchun `transcript` ham javob kaliti hisoblanadi —
u matnning o'zi, ya'ni barcha javoblar. Shuning uchun u ham
o'chiriladi. Transkript faqat testdan KEYIN (post-test tahlilida)
ko'rsatiladi.
"""

from __future__ import annotations

from typing import Any

# Savoldan olib tashlanadigan maydonlar.
#   answer      — to'g'ri javobning o'zi
#   explanation — ko'pincha javobni aytib qo'yadi
#   transcript / script — Listening uchun bu ham javob kaliti
#   solution    — ba'zi modellar shu nomni ishlatadi
_ANSWER_KEYS = frozenset(
    {"answer", "explanation", "transcript", "script", "solution"}
)


def strip_answer_key(question: dict[str, Any]) -> dict[str, Any]:
    """
    Savolning nusxasini javob kalitisiz qaytaradi.

    Asl lug'at O'ZGARTIRILMAYDI — nusxa qaytariladi (chaqiruvchi tomon
    bazaga yozish uchun asl nusxaga muhtoj bo'lishi mumkin).
    """
    if not isinstance(question, dict):
        return {}
    return {k: v for k, v in question.items() if k not in _ANSWER_KEYS}


def strip_test_answer_keys(payload: dict[str, Any] | None) -> dict[str, Any] | None:
    """Butun test yuklamasidagi barcha savollardan javob kalitlarini oladi."""
    if not isinstance(payload, dict):
        return None

    questions = payload.get("questions")
    if not isinstance(questions, list):
        return {k: v for k, v in payload.items() if k not in _ANSWER_KEYS}

    cleaned = {k: v for k, v in payload.items() if k not in _ANSWER_KEYS}
    cleaned["questions"] = [
        strip_answer_key(q) for q in questions if isinstance(q, dict)
    ]
    return cleaned


# =============================================================================
#  Prompt qurish
# =============================================================================

_HINT_SYSTEM = """Sen IELTS imtihonchisi va murabbiysisan. Vazifang — \
o'quvchi testda tiqilib qolganda unga YO'L KO'RSATISH, javobni aytish emas.

QAT'IY QOIDALAR:
1. TO'G'RI JAVOBNI HECH QACHON AYTMA. Na to'g'ridan-to'g'ri, na variant
   matnini takrorlab, na "javob aslida ..." deb. Sen javobni bilmaysan ham.
2. Tushuntirishlar O'ZBEK TILIDA bo'lsin. Inglizcha atamalar (paraphrase,
   keyword, scanning) qavs ichida izohlansin.
3. Qisqa yoz: 2-4 gap. Bu ma'ruza emas, yo'l ko'rsatish.
4. Javobni o'quvchi O'ZI topsin — oxirida yo'naltiruvchi savol ber.
5. Faqat berilgan matnga tayan. Matnda yo'q narsani o'ylab topma.

Format:
YO'L: <qayerdan qidirish kerakligi>
TUSHUNTIRISH: <nima uchun bunday — til yoki mantiq jihati>
SAVOL: <o'quvchi o'zi tekshirishi uchun yo'naltiruvchi savol>"""

_READING_BLOCK = """Rejim: READING.
- Qaysi paragrafga (yoki jumlaga) qarash kerakligini ayt — lekin javobni
  o'sha yerdan ko'chirib berma.
- Agar savoldagi so'z matndagi so'zga aynan mos kelmasa, bu PARAPHRASE
  TUZOG'I bo'lishi mumkin — sinonimni ko'rsat, o'girib aytma.
- Agar gap tuzilishi murakkab bo'lsa (passive, relative clause, uzun
  ergash gap), uni bo'laklarga bo'lib tushuntir."""

_LISTENING_BLOCK = """Rejim: LISTENING.
- Transcript o'quvchiga BERILMAGAN — uni so'ramang va taxmin qilib
  yozmang.
- Bo'sh joy to'ldirish (fill-in-the-blank) savoli uchun: atrofdagi
  kontekstdan kelib chiqib, bo'sh joyga qanday SO'Z TURKUMI kelishini
  ayt (ot, fe'l, sifat, raqam, joy nomi, kun/oy...).
- Section 3 va 4 uchun: qanday SINONIMLAR yoki qayta aytilgan shakllar
  eshitilishi mumkinligini ayt.
- Raqam, sana va harflarni yozib olish bo'yicha maslahat ber
  (masalan, "15" va "50" ni farqlash)."""


def build_hint_prompt(
    *,
    mode: str,
    question: dict[str, Any],
    passage: str | None = None,
    passage_title: str | None = None,
    user_answer: Any | None = None,
    section: int | None = None,
    stage: str = "during",
    target_band: float | None = None,
    extra_note: str | None = None,
) -> tuple[str, str]:
    """
    Yordam so'rovi uchun (system, user) juftligini qaytaradi.

    `question` ALLAQACHON javob kalitisiz bo'lishi kerak — bu funksiya
    javobni o'chirmaydi, uni chaqiruvchi (`strip_answer_key`) qiladi.
    Prompt qurishda javob umuman qatnashmasligi shart.
    """
    is_reading = mode == "reading"
    system = _HINT_SYSTEM + "\n\n" + (_READING_BLOCK if is_reading else _LISTENING_BLOCK)

    parts: list[str] = []

    if passage_title:
        parts.append(f"MATN SARLAVHASI: {passage_title}")

    if passage:
        parts.append(f"MATN:\n{passage}")
    elif not is_reading:
        parts.append("MATN: (tinglash materiali — matn berilmagan)")

    if section and not is_reading:
        parts.append(f"LISTENING SECTION: {section}")

    parts.append(f"SAVOL TURI: {question.get('kind', 'multiple_choice')}")
    parts.append(f"SAVOL: {question.get('prompt', '')}")

    options = question.get("options")
    if isinstance(options, list) and options:
        rendered = "\n".join(f"  {chr(65 + i)}) {opt}" for i, opt in enumerate(options))
        parts.append(f"VARIANTLAR:\n{rendered}")

    items = question.get("items")
    targets = question.get("targets")
    if isinstance(items, list) and isinstance(targets, list):
        parts.append(f"ELEMENTLAR: {', '.join(map(str, items))}")
        parts.append(f"JOYLAR: {', '.join(map(str, targets))}")

    if user_answer not in (None, "", [], {}):
        parts.append(f"O'QUVCHI HOZIR TANLAGAN JAVOB: {user_answer}")
    else:
        parts.append("O'QUVCHI HALI JAVOB TANLAMAGAN.")

    if target_band:
        parts.append(f"MAQSAD: Band {target_band}")

    if extra_note:
        parts.append(f"O'QUVCHI SO'ROVI: {extra_note}")

    if stage == "pre":
        parts.append(
            "\nBu savol HALI Boshlanmagan mashq uchun — oldindan strategiya ber."
        )
    elif stage == "post":
        parts.append(
            "\nMashq tugagan. Xatoni tahlil qil, lekin baribir to'g'ri javobni "
            "aytma — o'quvchi o'zi topishi kerak."
        )

    parts.append("\nEndi yuqoridagi formatda yordam ber.")
    return system, "\n\n".join(parts)
