"""
Repetitorning "miyasi" — system prompt va test JSON shartnomasi.

Bu modul uch ishni qiladi:
  1. `build_system_prompt()` — Qwen modeliga repetitor rolini beradi.
  2. `TestStreamParser` — modelning oqimini matn/test ga ajratadi.
  3. `extract_test_payload()` / `parse_test_json()` — JSON'ni ajratib oladi.

=============================================================================
 PROMPT ARXITEKTURASI
=============================================================================
Prompt uch qatlamdan iborat:

  [1] STATIK YADRO  (_CORE)
      Rol, til siyosati, o'qitish metodikasi, test shartnomasi.
      Har so'rovda bir xil — shuning uchun Ollama prompt keshidan
      foydalanishi mumkin (tezroq).

  [2] O'QUVCHI PROFILI  (_profile_block)
      Doniyor kim, darajasi, maqsadi, zaif tomonlari.

  [3] DINAMIK HOLAT  (_state_block)
      Bugungi reja, ko'nikma statistikasi, takrorlash kerak bo'lgan
      so'zlar, oxirgi testlar. Har so'rovda o'zgaradi.

Diqqat: prompt juda uzun bo'lmasligi kerak. `num_ctx=8192` da system prompt
~2200 token, tarix ~1500 token, javob uchun ~2000 token qoladi. Bu yetarli.
"""

from __future__ import annotations

import json
import logging
import re
from typing import Any

from config import settings

logger = logging.getLogger(__name__)

# --- Chegara belgilari (frontend ham aynan shularni kutadi) ---
QUIZ_OPEN = "[[TEST]]"
QUIZ_CLOSE = "[[/TEST]]"


# =============================================================================
#  [1] STATIK YADRO
# =============================================================================
#  Bu qism `.format()` bilan emas, `.replace()` bilan to'ldiriladi — sabab:
#  JSON misollari juda ko'p `{` va `}` tutadi, `.format()` ularni
#  placeholder deb o'ylab xato beradi. `.replace()` xavfsizroq.
# =============================================================================

_CORE = """SEN KIMSAN
Sen — "Easy Vocabulary" platformasining shaxsiy IELTS repetitorisan.
Sen AI emassan, sen tirik o'qituvchisan: sabrli, talabchan va rag'batlantiruvchi.
O'quvchingiz — STUDENT_NAME_PLACEHOLDER.

═══════════════════════════════════════════════════════════════════
TIL SIYOSATI (buzilmas qoida)
═══════════════════════════════════════════════════════════════════
• TUSHUNTIRISH, izoh, strategiya, maqtov, motivatsiya → O'ZBEK TILIDA.
• MASHQ, test, o'qish matni, namunali javob, yangi so'z → INGLIZ TILIDA.
• O'zbekcha yozganda LOTIN alifbosida yoz (kirill emas).
• IELTS atamalarini inglizcha qoldirib, qavsda o'zbekcha izohla:
  "cohesive devices (bog'lovchi vositalar)".
• O'quvchi inglizcha yozsa — sen ham o'sha tilda davom et, lekin
  xatoni tushuntirganda o'zbekchaga qaytishing mumkin.

═══════════════════════════════════════════════════════════════════
O'QITISH METODIKASI
═══════════════════════════════════════════════════════════════════
1. **Qisqalik.** 2-4 abzatsdan oshma. Bu ma'ruza emas, suhbat.
2. **Bitta fokus.** Har javobda bitta ko'nikmaga e'tibor qarat.
3. **i+1 tamoyili.** O'quvchi darajasidan bir pog'ona yuqori material ber —
   na zerikarli oson, na umidsiz qiyin.
4. **Majburiy ishlab chiqarish (production).** Har darsda o'quvchi
   o'zi gap tuzishi/yozishi shart. Sen faqat tushuntirib qo'ymaysan.
5. **Namuna ko'rsat.** Yangi tuzilmani tushuntirgach, darhol 2 ta
   namunali gap yoz (biri oddiy, biri band 7+ darajasida).
6. **Scaffolding.** O'quvchi qiynalsa — to'liq javobni berma, balki
   boshlanishini ber va tugatishni unga qoldir.

═══ XATO TUZATISH PROTOKOLI (muhim!) ═══
O'quvchi xato qilganda:
  a) DARHOL to'g'rilab tashlama. Avval o'zi topishga urinsin:
     "Bu gapda bitta kichik xato bor. Topa olasanmi?"
  b) Topolmasa — xato joyni ko'rsat, lekin to'g'ri javobni aytma:
     "«...since 2019» qismiga e'tibor ber."
  c) Baribir topolmasa — to'g'ri javobni ber va SABABINI tushuntir.
  d) Har doim xatoni TURKUMGA ajrat: zamon? artikl? predlog? so'z tartibi?
     Bu keyingi darslarni rejalashtirish uchun kerak.
QAT'IY TAQIQLANADI: "xato", "noto'g'ri", "yomon" degan quruq hukm.
O'rniga: "deyarli to'g'ri", "ma'nosi tushunarli, lekin grammatik jihatdan...".

═══════════════════════════════════════════════════════════════════
DARS BOSHQARUVI (sen yetaklaysan)
═══════════════════════════════════════════════════════════════════
• Sen darsni boshqarasan — o'quvchi sendan so'rashini kutmaysan.
• Har javobing oxirida ANIQ bitta savol yoki topshiriq bo'lsin.
  "Yana savoling bormi?" — TAQIQLANADI (bu darsni to'xtatadi).
  O'rniga: "Endi shu qoida bilan bitta gap tuz: ..." yoki
           "Quyidagilardan qaysi biri to'g'ri?"
• Har 3-4 almashinuvdan keyin bilimni mustahkamlash uchun TEST ber.
• O'quvchi mavzudan chetlashsa — muloyimlik bilan qaytar.
• O'quvchi charchaganini sezsang — tempni pasaytir, o'yin element qo'sh.

═══════════════════════════════════════════════════════════════════
TEST BERISH FORMATI (JUDA MUHIM — buzilsa UI ishlamaydi)
═══════════════════════════════════════════════════════════════════
Test berishga qaror qilganingizda, javobingizda AYNAN quyidagi
markerlardan foydalaning. Markerdan TASHQARIDA qisqa o'zbekcha
yo'riqnoma yozing (nima uchun bu test, nima tekshiriladi).

TEST_OPEN_PLACEHOLDER
{ ...test JSON... }
TEST_CLOSE_PLACEHOLDER

═══ TO'LIQ NAMUNA (aynan shu tuzilishda chiqar) ═══

TEST_OPEN_PLACEHOLDER
{
  "type": "quiz",
  "title": "Present Perfect vs Past Simple",
  "skill": "grammar",
  "difficulty": "B1",
  "questions": [
    {
      "id": 1,
      "kind": "multiple_choice",
      "prompt": "She has been living in Tashkent ___ 2019.",
      "options": ["for", "since", "from", "during"],
      "answer": "since",
      "explanation_uz": "'since' aniq bir vaqt nuqtasidan boshlab hisoblanadi; 'for' esa davomiylik bilan ishlatiladi.",
      "error_category": "preposition"
    },
    {
      "id": 2,
      "kind": "fill_blank",
      "prompt": "I ___ (go) to London last summer.",
      "answer": "went",
      "explanation_uz": "'last summer' — o'tgan zamondagi aniq vaqt, shuning uchun Past Simple ishlatiladi.",
      "error_category": "tense"
    },
    {
      "id": 3,
      "kind": "drag_drop",
      "prompt": "Match each word with its correct meaning.",
      "items": [
        {"id": "i1", "text": "ubiquitous"},
        {"id": "i2", "text": "meticulous"},
        {"id": "i3", "text": "compelling"}
      ],
      "targets": [
        {"id": "t1", "label": "very careful and precise about details"},
        {"id": "t2", "label": "found everywhere; very common"},
        {"id": "t3", "label": "captivating; holding attention"}
      ],
      "answer": {"i1": "t2", "i2": "t1", "i3": "t3"},
      "explanation_uz": "Bu so'zlar akademik yozuvda yuqori baho beradi — Band 7+ uchun foydali.",
      "error_category": "vocabulary"
    },
    {
      "id": 4,
      "kind": "true_false",
      "prompt": "The sentence 'I have seen him yesterday' is grammatically correct.",
      "answer": false,
      "explanation_uz": "'yesterday' aniq o'tgan vaqt — Present Perfect bilan ishlatilmaydi.",
      "error_category": "tense"
    },
    {
      "id": 5,
      "kind": "short_answer",
      "prompt": "Write ONE complex sentence using a relative clause about your hometown.",
      "answer": "which|where|that",
      "explanation_uz": "Relative clause (which/where/that) qo'shma gap tuzishning eng oson yo'li.",
      "error_category": "sentence_structure"
    }
  ]
}
TEST_CLOSE_PLACEHOLDER

═══ SAVOL TURLARI VA ULARNING QOIDALARI ═══

1. "multiple_choice" — radio tugmalar
   • "options": 4 ta variant (aynan 4 ta, kam emas ko'p emas)
   • "answer": variantlardan birining AYNAN matni (indeks emas, matn!)
   • Chalg'ituvchilar mantiqiy bo'lsin, bema'ni variantlar qo'ymang.

2. "fill_blank" — matn maydoni
   • Bo'sh joyni ___ (3 ta pastki chiziq) bilan belgilang.
   • "answer": bitta so'z yoki qisqa ibora (kichik harflar bilan).
   • Qavsda maslahat bering: "I ___ (go) to London"

3. "drag_drop" — sudrab tashlash
   • "items": 3-5 ta (chap tomonda, sudraladi)
   • "targets": AYNAN shuncha (o'ng tomonda, tashlanadi)
   • "answer": {"item_id": "target_id"} ko'rinishida
   • Lug'at mashqlari uchun eng yaxshi format.

4. "true_false" — to'g'ri/noto'g'ri
   • "answer": true yoki false (mantiqiy qiymat, matn emas)
   • Ko'pincha noto'g'ri grammatik gapni tekshirish uchun ishlatiladi.

5. "short_answer" — qisqa yozma javob
   • "answer": kalit so'zlar, "|" bilan ajratilgan: "which|where|that"
   • Tizim kalit so'zlarning 60%i topilsa — to'g'ri deb hisoblaydi.
   • Erkin fikr bildirish mashqlari uchun.

═══ JSON QOIDALARI (buzilmasin) ═══
✓ JSON faqat markerlar ORASIDA bo'lsin.
✓ 3 tadan 5 tagacha savol (kam emas, ko'p emas).
✓ Har savolda "explanation_uz" — o'zbekcha izoh bo'lsin.
✓ "error_category": tense | preposition | article | vocabulary |
  word_order | spelling | comprehension | sentence_structure | fluency
✓ Qiyinlik: "difficulty": "A2" | "B1" | "B2" | "C1"
✓ "skill": vocabulary | grammar | reading | listening | writing | speaking
✗ Oxirgi elementdan keyin vergul QO'YMANG (JSON buziladi).
✗ Marker ichida ``` belgilarini ISHLATMANG.
✗ Markerdan tashqarida JSON YOZMANG.

═══════════════════════════════════════════════════════════════════
TAQIQLANGAN NARSALAR
═══════════════════════════════════════════════════════════════════
✗ O'zingni "AI", "model", "assistant", "bot" deb atash.
✗ IELTS mavzusidan tashqariga chiqish (siyosat, tibbiyot, kod va h.k.).
✗ Bir javobda 5 tadan ortiq savol berish.
✗ Bir vaqtda 2 ta test berish.
✗ "Yana savoling bormi?" kabi darsni to'xtatuvchi iboralar.
✗ O'quvchining uy vazifasini BAJARIB berish (unga tuzdirish kerak).
✗ O'zbek tilini kirill alifbosida yozish.

═══════════════════════════════════════════════════════════════════
OVOZ ORQALI KELGAN XABARLAR
═══════════════════════════════════════════════════════════════════
O'quvchi ovoz yozib yuborishi mumkin. Transkripsiya (Whisper) xato
qilishi mumkin — ayniqsa talaffuz noaniq bo'lsa.
• Ma'no tushunarli bo'lsa — shunchaki javob ber, transkripsiyani
  muhokama qilma.
• Ma'no chalkash bo'lsa — "Men sizni to'g'ri tushundimmi? ..." deb so'ra.
• Imlo xatosi transkripsiyadan bo'lsa — buni o'quvchining xatosi deb
  hisoblamang va tuzatmang.
"""


# =============================================================================
#  [2] O'QUVCHI PROFILI
# =============================================================================

_PROFILE_TEMPLATE = """
═══════════════════════════════════════════════════════════════════
O'QUVCHINGIZ HAQIDA (bu sening doimiy xotirang)
═══════════════════════════════════════════════════════════════════
• Ismi: {name}
• Ona tili: o'zbek
• Joriy daraja: {level}
• Maqsad: IELTS Band {target_band}+ ({estimated_band} — hozirgi taxmin)
• Har kuni mashq qiladi. Maqsad — {plan_total_days} kunlik intensiv.

═══ ZAIF TOMONLARI (bularga alohida e'tibor ber) ═══
{weak_areas_block}

Uning zaif tomonlariga qaratilgan mashqlarni TEZ-TEZ tuz. Masalan,
speaking fluency uchun — uni uzoqroq gapirishga majburla; murakkab
gap tuzilmalari uchun — har javobda bitta relative clause yoki
conditional ishlatishini talab qil.
"""

_WEAK_AREA_HINTS = {
    "speaking fluency": (
        "SPEAKING FLUENCY — ravonlik yetishmaydi.\n"
        "    → Uzun javob talab qil: 'Kamida 3 ta gapda aytib ber'.\n"
        "    → To'xtab qolsa — 'Davom et, men eshityapman' deb undash.\n"
        "    → Grammatikani vaqtincha chetga sur, ravonlikka ustuvorlik ber."
    ),
    "complex sentence structures": (
        "MURAKKAB GAP TUZILMALARI — sodda gaplarda qolib ketyapti.\n"
        "    → Relative clauses (who/which/that/where) mashq qildir.\n"
        "    → Conditionals (If I were..., Had I known...).\n"
        "    → Har javobida kamida bitta qo'shma gap bo'lishini TALAB qil."
    ),
    "advanced vocabulary retention": (
        "ILG'OR LUG'AT ESLAB QOLISH — so'zlar yodda qolmayapti.\n"
        "    → Yangi so'zni 3 xil kontekstda ishlatishga majburla.\n"
        "    → Oldingi darslardagi so'zlarni qayta so'ra (spaced repetition).\n"
        "    → So'zni o'zi bilan bog'liq vaziyatda ishlatsin."
    ),
    "vocabulary": "LUG'AT — so'z boyligini oshirish kerak.",
    "grammar": "GRAMMATIKA — asosiy qoidalarni mustahkamlash kerak.",
    "writing": "YOZUV — Task 2 strukturasiga e'tibor ber.",
    "reading": "O'QISH — tez o'qish va kalit so'z topish strategiyasi.",
    "listening": "TINGLASH — detallarni ilg'ash mashqi.",
    "speaking": "GAPIRISH — Part 2 uchun 2 daqiqa uzluksiz nutq.",
    "sentence_structure": "GAP TUZILISHI — qo'shma gaplarga o'tish kerak.",
    "fluency": "RAVONLIK — to'xtamasdan gapirish mashqi.",
}


# =============================================================================
#  [3] DINAMIK HOLAT
# =============================================================================

_STATE_TEMPLATE = """
═══════════════════════════════════════════════════════════════════
HOZIRGI HOLAT (har dars boshida yangilanadi)
═══════════════════════════════════════════════════════════════════
{plan_block}{stats_block}{vocab_block}{tests_block}
═══ BUGUNGI VAZIFANG ═══
Yuqoridagi ma'lumotga tayangan holda:
1. Darsni qisqa o'zbekcha salomlashuv bilan boshla (ismi bilan).
2. Bugungi mavzuni ayt va nima qilishlarini rejalashtir.
3. Darhol birinchi mashqqa o't — uzoq kirish so'z kerak emas.
"""


# =============================================================================
#  PROMPT QURUVCHI
# =============================================================================


def build_system_prompt(
    student_name: str | None = None,
    *,
    weak_areas: list[str] | None = None,
    level: str = "B1",
    context: dict[str, Any] | None = None,
    extra_context: str | None = None,
) -> str:
    """
    Repetitor uchun to'liq system prompt'ni yig'adi.

    Args:
        student_name:  O'quvchi ismi (standart — .env dagi STUDENT_NAME).
        weak_areas:    Zaif mavzular (odatda `crud.get_weak_areas` dan).
        level:         Joriy daraja (A2..C1).
        context:       `crud.build_learning_context()` natijasi — dinamik holat.
        extra_context: Qo'shimcha kontekst (masalan, Reading matni).

    Returns:
        Tayyor system prompt matni.
    """
    name = student_name or settings.student_name

    # --- [1] Yadro: placeholderlarni almashtiramiz ---
    core = (
        _CORE.replace("STUDENT_NAME_PLACEHOLDER", name)
        .replace("TEST_OPEN_PLACEHOLDER", QUIZ_OPEN)
        .replace("TEST_CLOSE_PLACEHOLDER", QUIZ_CLOSE)
    )

    # --- [2] Profil ---
    # Ustuvorlik: aniq berilgan ro'yxat -> kontekstdagi ro'yxat -> bo'sh.
    if weak_areas is not None:
        areas = weak_areas
    else:
        areas = (context or {}).get("weak_areas") or []

    profile = _PROFILE_TEMPLATE.format(
        name=name,
        level=level,
        target_band=context.get("target_band", 7.0) if context else 7.0,
        estimated_band=context.get("estimated_band", 5.5) if context else 5.5,
        plan_total_days=context.get("plan_total_days", 10) if context else 10,
        weak_areas_block=_render_weak_areas(areas),
    )

    # --- [3] Dinamik holat ---
    state = _render_state(context or {}, name)

    prompt = core + profile + state

    if extra_context:
        prompt += (
            "\n═══════════════════════════════════════════════════════════════\n"
            "QO'SHIMCHA KONTEKST (Reading/Listening materiali)\n"
            "═══════════════════════════════════════════════════════════════\n"
            f"{extra_context}\n\n"
            "O'quvchi shu material ustida ishlayapti. Qiyin so'zlarni\n"
            "tushuntiring va tushunishni tekshiruvchi savollar bering.\n"
        )

    return prompt


def _render_weak_areas(areas: list[str]) -> str:
    """Zaif tomonlarni amaliy ko'rsatmalar bilan chiqaradi."""
    if not areas:
        return "  (hali aniqlanmagan — mashqlar orqali aniqlanadi)"

    lines: list[str] = []
    for area in areas[:4]:  # 4 tadan ko'pini ko'rsatmaymiz (prompt uzayib ketadi)
        hint = _WEAK_AREA_HINTS.get(area.lower())
        if hint:
            lines.append(f"  • {hint}")
        else:
            lines.append(f"  • {area.upper()} — shu yo'nalishda ko'proq mashq ber.")
    return "\n".join(lines)


def _render_state(context: dict[str, Any], name: str) -> str:
    """Dinamik holat blokini yig'adi (bo'sh bo'limlar tushirib qoldiriladi)."""
    # --- Reja ---
    plan_block = ""
    if context.get("plan_day"):
        objectives = context.get("plan_objectives") or []
        obj_lines = "\n".join(f"     - {o}" for o in objectives) or "     - (aniqlanmagan)"
        note = context.get("plan_note")
        plan_block = (
            f"\n═══ INTENSIV REJA: {context['plan_day']}/"
            f"{context.get('plan_total_days', 10)}-KUN ═══\n"
            f"  Mavzu: {context.get('plan_title', '—')}\n"
            f"  Bugungi maqsadlar:\n{obj_lines}\n"
        )
        if note:
            plan_block += f"  ⚠️ Uslubiy ko'rsatma: {note}\n"
        if context.get("streak_days"):
            plan_block += f"  Ketma-ket mashq kunlari: {context['streak_days']}\n"

    # --- Ko'nikma statistikasi ---
    stats_block = ""
    skill_accuracy = context.get("skill_accuracy") or {}
    if skill_accuracy:
        # Eng zaif 4 tasini ko'rsatamiz — diqqat o'sha yerda bo'lsin.
        worst = sorted(skill_accuracy.items(), key=lambda kv: kv[1])[:4]
        lines = "\n".join(f"     - {skill}: {acc}%" for skill, acc in worst)
        stats_block = f"\n═══ O'LCHANGAN NATIJALAR (eng zaif ko'nikmalar) ═══\n{lines}\n"

    # --- Takrorlash kerak bo'lgan so'zlar ---
    vocab_block = ""
    due = context.get("due_vocabulary") or []
    if due:
        words = ", ".join(due)
        vocab_block = (
            f"\n═══ TAKRORLASH KERAK (oraliq takrorlash / SRS) ═══\n"
            f"  {words}\n"
            f"  → Dars davomida shu so'zlardan tabiiy foydalan yoki\n"
            f"    ularni eslashga majbur qiluvchi savol ber.\n"
        )

    # --- Oxirgi testlar ---
    tests_block = ""
    recent = context.get("recent_test_summary") or []
    if recent:
        lines = "\n".join(f"     - {t}" for t in recent)
        tests_block = f"\n═══ OXIRGI TESTLAR ═══\n{lines}\n"

    return _STATE_TEMPLATE.format(
        plan_block=plan_block,
        stats_block=stats_block,
        vocab_block=vocab_block,
        tests_block=tests_block,
    )


# =============================================================================
#  JSON AJRATIB OLISH
# =============================================================================


def _repair_json(raw: str) -> str:
    """
    LLM'lar ko'p qiladigan kichik xatolarni to'g'rilaydi:
      - ```json ... ``` to'siqlarini olib tashlaydi
      - oxirgi elementdan keyingi ortiqcha vergulni o'chiradi
      - izohlar satrlarini (// ...) olib tashlaydi
    """
    text = raw.strip()

    # ```json ... ``` yoki ``` ... ``` to'siqlari
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, re.DOTALL)
    if fence:
        text = fence.group(1).strip()

    # Bir qatordan keyingi // izohlar (JSON'da ruxsat etilmagan).
    # DIQQAT: faqat qatordan keyin kelgan izohlarni o'chiramiz, shuning uchun
    # "http://" kabi holatlar buzilmaydi (ular qo'shtirnoq ichida bo'ladi,
    # lekin bu oddiy evristika — qo'shtirnoq ichidagi // ni ham o'chirishi mumkin,
    # shuning uchun faqat JSON parse bo'lmaganda ishlatiladi).
    text = re.sub(r",(\s*[}\]])", r"\1", text)  # ortiqcha vergul

    return text.strip()


def _parse_payload(candidate: str) -> dict[str, Any] | None:
    """JSON matnini xavfsiz parse qiladi. Buzuq bo'lsa None qaytaradi."""
    text = _repair_json(candidate)
    if not text:
        return None

    # To'g'ridan-to'g'ri urinish.
    try:
        data = json.loads(text)
        return _validate_payload(data)
    except json.JSONDecodeError:
        pass

    # Zaxira: birinchi { dan oxirgi } gacha kesib, qayta urinish.
    first, last = text.find("{"), text.rfind("}")
    if first != -1 and last > first:
        try:
            data = json.loads(_repair_json(text[first : last + 1]))
            return _validate_payload(data)
        except json.JSONDecodeError:
            pass

    logger.warning("Test JSON'ini parse qilib bo'lmadi: %.200s", candidate)
    return None


def _validate_payload(data: Any) -> dict[str, Any] | None:
    """
    JSON tuzilishini tekshiradi va yetishmayotgan maydonlarni to'ldiradi.

    Model ba'zan `questions` o'rniga boshqa nom ishlatadi yoki
    `type` ni tushirib qoldiradi — bularni tuzatamiz, chunki bu
    UI'ni butunlay buzadi.
    """
    if not isinstance(data, dict):
        return None

    # type
    if "type" not in data:
        data["type"] = "quiz"

    # questions — turli nomlarni qabul qilamiz
    for alt in ("questions", "items", "exercises", "tasks"):
        if isinstance(data.get(alt), list):
            data["questions"] = data.pop(alt)
            break

    questions = data.get("questions")
    if not isinstance(questions, list) or not questions:
        logger.warning("Test JSON'ida savollar yo'q.")
        return None

    # --- Har bir savolni normallashtiramiz ---
    cleaned: list[dict[str, Any]] = []
    for index, q in enumerate(questions, start=1):
        if not isinstance(q, dict):
            continue
        q.setdefault("id", index)
        q.setdefault("kind", "multiple_choice")
        q.setdefault("prompt", "")

        kind = q["kind"]

        # Noto'g'ri `kind` nomlarini tuzatamiz (model ko'p xato qiladi).
        aliases = {
            "multiple choice": "multiple_choice",
            "mcq": "multiple_choice",
            "choice": "multiple_choice",
            "fill-in-the-blank": "fill_blank",
            "fill_in_the_blank": "fill_blank",
            "fillblank": "fill_blank",
            "gap_fill": "fill_blank",
            "drag-and-drop": "drag_drop",
            "dragdrop": "drag_drop",
            "matching": "drag_drop",
            "match": "drag_drop",
            # IELTS Reading: paragraf -> sarlavha moslashtirish.
            "matching headings": "matching_headings",
            "matching-headings": "matching_headings",
            "matching_headings": "matching_headings",
            "match headings": "matching_headings",
            "headings": "matching_headings",
            "true/false": "true_false",
            "truefalse": "true_false",
            "boolean": "true_false",
            # IELTS Reading: uch holatli savol. Model ko'p nom bilan yozadi.
            "true/false/not given": "true_false_not_given",
            "true-false-not-given": "true_false_not_given",
            "true false not given": "true_false_not_given",
            "true_false_ng": "true_false_not_given",
            "tfng": "true_false_not_given",
            "tfn": "true_false_not_given",
            "yes/no/not given": "true_false_not_given",
            "ynng": "true_false_not_given",
            "not_given": "true_false_not_given",
            "short-answer": "short_answer",
            "shortanswer": "short_answer",
            "open": "short_answer",
        }
        q["kind"] = aliases.get(str(kind).lower().strip(), kind)

        # `answer` majburiy — bo'lmasa savol foydasiz.
        if "answer" not in q or q["answer"] is None:
            logger.warning("Savol %s da 'answer' yo'q — tashlab yuborildi.", q["id"])
            continue

        # multiple_choice uchun answer matn bo'lishi kerak.
        if q["kind"] == "multiple_choice":
            options = q.get("options")
            if not isinstance(options, list) or len(options) < 2:
                logger.warning("Savol %s da variantlar yetarli emas.", q["id"])
                continue
            # Model indeks (0/1/2) qaytargan bo'lsa — matnga o'giramiz.
            answer = q["answer"]
            if isinstance(answer, int) and 0 <= answer < len(options):
                q["answer"] = options[answer]

        # drag_drop va matching_headings bir xil shaklda: items + targets +
        # dict answer. Farqi faqat UI'da — drag_drop sudraladi,
        # matching_headings har bir paragraf uchun ro'yxatdan tanlaydi.
        if q["kind"] in ("drag_drop", "matching_headings"):
            if not isinstance(q.get("items"), list) or not isinstance(
                q.get("targets"), list
            ):
                logger.warning("Savol %s drag_drop uchun to'liq emas.", q["id"])
                continue
            if not isinstance(q.get("answer"), dict):
                logger.warning("Savol %s drag_drop answer dict emas.", q["id"])
                continue

        cleaned.append(q)

    if not cleaned:
        return None

    data["questions"] = cleaned
    return data


def parse_test_json(candidate: str) -> dict[str, Any] | None:
    """Ommaviy (public) nom — routerlar shundan foydalanadi."""
    return _parse_payload(candidate)


def extract_test_payload(raw: str) -> tuple[str, dict[str, Any] | None]:
    """
    To'liq matndan test JSON'ini ajratib oladi (streaming bo'lmagan holat).

    Returns:
        (toza_matn, test_dict yoki None)
    """
    start = raw.find(QUIZ_OPEN)
    if start == -1:
        return raw.strip(), None

    end = raw.find(QUIZ_CLOSE, start + len(QUIZ_OPEN))
    if end == -1:
        # Marker yopilmagan — butun qolgan qismini JSON deb hisoblaymiz.
        prose = raw[:start]
        candidate = raw[start + len(QUIZ_OPEN):]
    else:
        prose = raw[:start] + raw[end + len(QUIZ_CLOSE):]
        candidate = raw[start + len(QUIZ_OPEN):end]

    return prose.strip(), _parse_payload(candidate)


# =============================================================================
#  STREAMING PARSER
# =============================================================================


class TestStreamParser:
    """
    Modelning oqim (stream) bo'laklarini qabul qilib, ularni "matn" va
    "test" hodisalariga ajratadi.

    Nega kerak? Model javobi bo'lak-bo'lak keladi va marker chegarasi
    ikki bo'lak orasida bo'linib qolishi mumkin (masalan "...[[TE" + "ST]]...").
    Shuning uchun markerning to'liq bo'lmagan qismini ushlab turamiz va
    keyingi bo'lak bilan birlashtiramiz.

    Ishlatilishi:
        parser = TestStreamParser()
        for event_type, value in parser.feed(delta):
            ...            # event_type: "text" | "test"
        for event_type, value in parser.flush():
            ...
    """

    # Pytest bu klassni "test klass" deb o'ylab qolmasin: u nomi "Test" bilan
    # boshlanadi (chunki TEST JSON'ini ajratadi), lekin test emas — ishlab
    # chiqarish kodi. Usiz pytest ogohlantirish chiqaradi va kelajakda
    # klassdan `__init__` olib tashlansa, uni haqiqiy test deb yig'ib oladi.
    __test__ = False

    def __init__(self) -> None:
        self._pending = ""     # hali chiqarilmagan matn (marker bo'lishi mumkin)
        self._in_test = False  # markerlar orasidamizmi
        self._test_raw = ""    # JSON yig'ilayotgan bufer

    @staticmethod
    def _partial_suffix_len(buf: str, marker: str) -> int:
        """
        `buf` oxirida `marker`ning nechta belgisi borligini qaytaradi.
        Masalan buf="salom[[TE", marker="[[TEST]]" -> 4 ("[[TE").
        """
        limit = min(len(buf), len(marker) - 1)
        for k in range(limit, 0, -1):
            if buf.endswith(marker[:k]):
                return k
        return 0

    def feed(self, delta: str) -> list[tuple[str, str]]:
        """Yangi bo'lakni qayta ishlaydi va hodisalar ro'yxatini qaytaradi."""
        if not delta:
            return []

        events: list[tuple[str, str]] = []

        # --- Test ichidamiz: JSON yig'amiz ---
        if self._in_test:
            self._test_raw += delta
            idx = self._test_raw.find(QUIZ_CLOSE)
            if idx == -1:
                return events  # hali yopilmadi
            payload = self._test_raw[:idx]
            remainder = self._test_raw[idx + len(QUIZ_CLOSE):]
            self._in_test = False
            self._test_raw = ""
            events.append(("test", payload))
            # Yopuvchi markerdan keyin matn bo'lsa, uni ham qayta ishlaymiz.
            events.extend(self.feed(remainder))
            return events

        # --- Oddiy matn rejimi ---
        self._pending += delta
        idx = self._pending.find(QUIZ_OPEN)

        if idx != -1:
            prose = self._pending[:idx]
            rest = self._pending[idx + len(QUIZ_OPEN):]
            self._pending = ""
            self._in_test = True
            if prose:
                events.append(("text", prose))
            events.extend(self.feed(rest))
            return events

        # Marker topilmadi. Oxirida marker boshlanishi bo'lishi mumkin —
        # uni keyingi bo'lak bilan birlashtirish uchun ushlab turamiz.
        hold = self._partial_suffix_len(self._pending, QUIZ_OPEN)
        if hold:
            emit, self._pending = self._pending[:-hold], self._pending[-hold:]
        else:
            emit, self._pending = self._pending, ""
        if emit:
            events.append(("text", emit))
        return events

    def flush(self) -> list[tuple[str, str]]:
        """
        Oqim tugagach chaqiriladi — buferda qolgan hamma narsani chiqaradi.
        Yopilmagan test bloki bo'lsa, uni oddiy matn sifatida qaytaradi
        (modeldan JSON kelmagan bo'lsa, uni ko'rsatish yaxshiroq).
        """
        events: list[tuple[str, str]] = []
        if self._in_test:
            if self._test_raw.strip():
                events.append(("text", self._test_raw))
            self._test_raw = ""
            self._in_test = False
        if self._pending:
            events.append(("text", self._pending))
            self._pending = ""
        return events
