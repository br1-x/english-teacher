"""
Reja quruvchi — imtihon sanasigacha bo'lgan kunlarni bosqichlarga bo'ladi.

Bu modul SOF: baza, tarmoq va vaqtga bog'liq emas. Sabab —
`services/diagnostic.py` bilan bir xil: reja shakli — bu matematika, va
uni test qilish uchun Docker ham, Ollama ham kerak bo'lmasligi kerak.
Saqlash (`study_plan` jadvali) `crud.regenerate_study_plan` ning ishi.

=============================================================================
 NEGA BOSQICHLAR?
=============================================================================
Ilgari reja — 10 ta qo'lda yozilgan kun edi va u imtihon sanasini
bilmasdi. Endi o'quvchi sanani kiritadi, va reja SHU SANAGA QADAR
cho'ziladi. Lekin 60 kun davomida bir xil "poydevor" mavzusini
takrorlash ma'nosiz: uzoq muddatda tayyorgarlik SIFAT o'zgaradi.

Shuning uchun reja to'rt bosqichga bo'linadi va ularning nisbati
o'zgarmas (PHASE_WEIGHTS), kunlar soni esa imtihongacha qolgan vaqtga
qarab o'zgaradi:

    foundation  → skills → mock → final
    (30%)         (40%)   (20%)  (10%)

=============================================================================
 QISQA MUDDAT — ATAYLAB BOSHQA XULQ
=============================================================================
Imtihonga 2 kun qolganda "12 zamonni bir tizim sifatida ko'rish"
mashqi foydasiz: u o'zlashtirilmaydi va faqat vahima qo'shadi. Shuning
uchun muddat bosqichlar sonidan kam bo'lsa, OXIRGI bosqichlar olinadi
(final, mock) — o'quvchi "imtihon rejimi"da bo'ladi. Bu shunchaki
qisqartirish emas, boshqa reja.
"""

from __future__ import annotations

import dataclasses
import datetime as dt
from typing import Any

# =============================================================================
#  Bosqichlar
# =============================================================================

PHASES: tuple[str, ...] = ("foundation", "skills", "mock", "final")

# Nisbatlar yig'indisi 1.0 bo'lishi shart.
PHASE_WEIGHTS: dict[str, float] = {
    "foundation": 0.30,
    "skills": 0.40,
    "mock": 0.20,
    "final": 0.10,
}

# UI va prompt uchun o'zbekcha nomlar.
PHASE_LABELS: dict[str, str] = {
    "foundation": "Poydevor",
    "skills": "Ko'nikmalar",
    "mock": "Sinov imtihonlari",
    "final": "Yakuniy takrorlash",
}

# Muddat chegaralari. `MIN` — ertaga imtihon (bitta kunlik reja ham
# reja). `MAX` — ikki yil: undan uzoq sana kiritilsa, bu deyarli har
# doim xato (yil kiritilmagan bo'lishi mumkin).
MIN_HORIZON_DAYS = 1
MAX_HORIZON_DAYS = 730

# Shu kungacha har KUNGA bitta qator yoziladi.
MAX_DAILY_DAYS = 45
# Muddat uzun bo'lsa, oxirgi shuncha kun baribir KUNLIK bo'lib qoladi —
# imtihon yaqinlashganda kunlik aniqlik kerak.
TAIL_DAILY_DAYS = 14
# Uzoq qism shuncha kunlik bloklarga yig'iladi.
WEEK_SPAN_DAYS = 7


# =============================================================================
#  Mavzular (kontent)
# =============================================================================
#  DIQQAT: matn o'zbekcha va qo'lda yozilgan — bu o'quv dasturi, uni
#  qayta yozish emas, imtihon sanasiga moslab KENGAYTIRISH kerak.
#  Dastlabki 10 kun `foundation` va `skills` ga bo'linadi, `mock` va
#  `final` esa Phase 4 da qo'shildi (ular imtihon sanasisiz ma'nosiz
#  edi — shuning uchun ilgari yo'q edi).

_TEMPLATE: list[dict[str, Any]] = [
    {
        "day_number": 1,
        "title": "Poydevor: zamonlar tizimi",
        "focus_skills": ["grammar", "sentence_structure"],
        "objectives": [
            "12 zamonni bir tizim sifatida ko'rish",
            "Present Simple vs Continuous farqini avtomatlashtirish",
            "Har bir zamonda 5 tadan gap tuzish",
        ],
        "ai_note": "Speaking'ga majburla: har javobda kamida bitta to'liq gap bo'lsin.",
    },
    {
        "day_number": 2,
        "title": "Poydevor: gap tuzilishi",
        "focus_skills": ["sentence_structure", "grammar"],
        "objectives": [
            "Sodda gapdan qo'shma gapga o'tish (and/but/because)",
            "Subject + Verb + Object tartibini mustahkamlash",
            "5 xil uzunlikdagi gaplar yozish",
        ],
        "ai_note": "Doniyor qisqa gaplarga moyil — uni uzaytirishga undash.",
    },
    {
        "day_number": 3,
        "title": "Poydevor: core lug'at",
        "focus_skills": ["vocabulary"],
        "objectives": [
            "Academic Word List'dan 20 ta so'z",
            "So'zlarni kontekstda ishlatish",
            "Synonymlar bilan almashtirish mashqi",
        ],
        "ai_note": "Yangi so'zlarni albatta vocabulary bankiga qo'shish.",
    },
    {
        "day_number": 4,
        "title": "Murakkab tuzilmalar: relative clauses",
        "focus_skills": ["sentence_structure", "grammar"],
        "objectives": [
            "who / which / that / whose ni to'g'ri qo'llash",
            "Defining vs non-defining farqi",
            "Har javobda bitta relative clause ishlatish",
        ],
        "ai_note": "Bu Doniyorning asosiy zaif tomoni — ko'p mashq qildirish.",
    },
    {
        "day_number": 5,
        "title": "Murakkab tuzilmalar: conditionals",
        "focus_skills": ["sentence_structure", "grammar"],
        "objectives": [
            "0/1/2/3-type conditionals",
            "Mixed conditionals asoslari",
            "Speaking'da 'If I were...' ni erkin ishlatish",
        ],
        "ai_note": "Band 7+ uchun conditional — majburiy element.",
    },
    {
        "day_number": 6,
        "title": "Murakkab tuzilmalar: passive & inversion",
        "focus_skills": ["sentence_structure", "writing"],
        "objectives": [
            "Passive voice'ni academic yozuvda qo'llash",
            "Inversion (Not only... but also)",
            "Cleft sentences (It is ... that ...)",
        ],
        "ai_note": "Bu tuzilmalar Writing Task 2'da ball ko'taradi.",
    },
    {
        "day_number": 7,
        "title": "Ilg'or lug'at: collocations",
        "focus_skills": ["vocabulary", "writing"],
        "objectives": [
            "30 ta academic collocation",
            "So'z birikmalarini tabiiy ishlatish",
            "Lug'atni takrorlash (SRS)",
        ],
        "ai_note": "Vocabulary bankidagi muddati kelgan so'zlarni takrorlash.",
    },
    {
        "day_number": 8,
        "title": "Ilg'or lug'at: paraphrasing",
        "focus_skills": ["vocabulary", "writing", "speaking"],
        "objectives": [
            "Bir fikrni 3 xil usulda aytish",
            "Lug'at boyligini ko'rsatish (lexical resource)",
            "Takrorlanishdan qochish",
        ],
        "ai_note": "Band 7+ uchun lexical resource — to'rt mezonning biri.",
    },
    {
        "day_number": 9,
        "title": "Integratsiya: Writing Task 2",
        "focus_skills": ["writing", "sentence_structure"],
        "objectives": [
            "To'liq essay tuzilishi (4 abzats)",
            "Cohesive devices'ni to'g'ri qo'llash",
            "40 daqiqada 250+ so'z yozish",
        ],
        "ai_note": "Doniyor yozgan essay'ni 4 mezon bo'yicha baholash.",
    },
    {
        "day_number": 10,
        "title": "Integratsiya: Speaking Parts 1-3",
        "focus_skills": ["speaking", "fluency"],
        "objectives": [
            "2 daqiqa uzluksiz gapirish (Part 2)",
            "Fluency'ni oshirish: to'xtamasdan gapirish",
            "Murakkab tuzilmalarni erkin qo'llash",
        ],
        "ai_note": "Asosiy maqsad — ravonlik. Xatolarni keyin tahlil qilish.",
    },
]

# Eski nom — boshqa modullar (`crud`) shu nom bilan ishlatadi.
STUDY_PLAN_TEMPLATE = _TEMPLATE


def _by_day_numbers(*numbers: int) -> list[dict[str, Any]]:
    """Shablonning ko'rsatilgan kunlarini tartibda qaytaradi."""
    wanted = set(numbers)
    return [day for day in _TEMPLATE if day["day_number"] in wanted]


# --- Yangi bosqichlar (Phase 4) ---
#  `mock` — to'liq sinov imtihonlari. Ular faqat imtihon sanasi
#  ma'lum bo'lganda mantiqiy: "40 daqiqada essay yoz" degan topshiriq
#  muddatsiz shunchaki oddiy mashq bo'lib qolardi.
_MOCK_POOL: list[dict[str, Any]] = [
    {
        "title": "Sinov: to'liq Writing Task 2",
        "focus_skills": ["writing"],
        "objectives": [
            "40 daqiqada 250+ so'z yozish (vaqt bilan)",
            "To'rtta mezon bo'yicha o'zini baholash",
            "Cohesive devices va paraphrasing'ni qo'llash",
        ],
        "ai_note": "Vaqtni yozib bor. Bahoni 4 mezon bo'yicha alohida so'ra.",
    },
    {
        "title": "Sinov: Reading bo'limi",
        "focus_skills": ["reading"],
        "objectives": [
            "3 matn, 40 savol, 60 daqiqa — imtihon tartibida",
            "TRUE/FALSE/NOT GIVEN va matching headings",
            "Har savolga vaqt taqsimlash (20 daqiqa / matn)",
        ],
        "ai_note": "Vaqt tugasa to'xta — imtihonda ham shunday bo'ladi.",
    },
    {
        "title": "Sinov: Listening bo'limi",
        "focus_skills": ["listening"],
        "objectives": [
            "4 bo'lim, 40 savol, 40 daqiqa",
            "Faqat bir marta tinglash (imtihondagidek)",
            "Raqam, imlo va nomlarni ilg'ash",
        ],
        "ai_note": "Qayta tinglashga yo'l qo'yma — bu sinov, mashq emas.",
    },
    {
        "title": "Sinov: to'liq Speaking imtihoni",
        "focus_skills": ["speaking", "fluency"],
        "objectives": [
            "Part 1 → 2 → 3 ketma-ket, 11-14 daqiqa",
            "Part 2 da 1 daqiqa tayyorgarlik, 2 daqiqa nutq",
            "To'xtamasdan gapirishni saqlab qolish",
        ],
        "ai_note": "Uzluksizlikni kuzat. Xatolarni keyin tahlil qilamiz.",
    },
]

_FINAL_POOL: list[dict[str, Any]] = [
    {
        "title": "Yakuniy: xatolar jurnalini takrorlash",
        "focus_skills": ["grammar", "sentence_structure"],
        "objectives": [
            "Xatolar jurnalidagi barcha yozuvlarni ko'rib chiqish",
            "Har bir xato turidan 3 tadan to'g'ri gap tuzish",
            "Takrorlanadigan xatolarni aniqlash",
        ],
        "ai_note": "Yangi mavzu berma — faqat eski xatolarni yopamiz.",
    },
    {
        "title": "Yakuniy: eng zaif ko'nikma",
        "focus_skills": ["speaking", "writing"],
        "objectives": [
            "Eng past natijali ko'nikmaga e'tibor",
            "Bitta to'liq topshiriq, vaqt bilan",
            "Natijani oldingi urinish bilan solishtirish",
        ],
        "ai_note": "Yangi narsa o'rgatma — ishonchni mustahkamla.",
    },
    {
        "title": "Imtihon oldidan: strategiya",
        "focus_skills": ["reading", "listening", "writing", "speaking"],
        "objectives": [
            "Har bo'lim uchun vaqt taqsimotini takrorlash",
            "Savol turlari bo'yicha tezkor eslatmalar",
            "Imtihon kuni tartibini rejalashtirish",
        ],
        "ai_note": "Bugun og'ir mashq qildirma — faqat takrorlash va xotirjamlik.",
    },
]

# Bosqich -> mavzular to'plami. `skills` — shablonning 4-8 kunlari
# (murakkab tuzilmalar va ilg'or lug'at), `foundation` — 1-3.
PHASE_POOLS: dict[str, list[dict[str, Any]]] = {
    "foundation": _by_day_numbers(1, 2, 3),
    "skills": _by_day_numbers(4, 5, 6, 7, 8),
    # 9-10 kunlar ("Integratsiya") sinov imtihonlarining eng yengil
    # ko'rinishi edi — shuning uchun ular `mock` boshida turadi.
    "mock": _by_day_numbers(9, 10) + _MOCK_POOL,
    "final": _FINAL_POOL,
}


# =============================================================================
#  Natija turi
# =============================================================================


@dataclasses.dataclass(frozen=True)
class PlanDay:
    """Rejaning bitta qatori — saqlashga tayyor, ammo ORM emas."""

    day_number: int
    title: str
    focus_skills: list[str]
    objectives: list[str]
    ai_note: str | None
    phase: str
    span_days: int


# =============================================================================
#  Taqsimlash
# =============================================================================


def _allocate(horizon_days: int) -> dict[str, int]:
    """
    Har bir bosqichga nechta kun tushishini hisoblaydi.

    Kafolat: natijalar yig'indisi AYNAN `horizon_days` ga teng. Bu muhim —
    reja "imtihon kunigacha" degan va'zni bajarishi kerak, ya'ni
    qatorlar qamragan kunlar yig'indisi muddatga teng bo'lishi shart.

    Muddat bosqichlar sonidan kam bo'lsa (imtihon juda yaqin) — OXIRGI
    bosqichlar olinadi. Sabab modul boshidagi izohda.
    """
    if horizon_days <= len(PHASES):
        keep = PHASES[len(PHASES) - horizon_days:]
        return {phase: (1 if phase in keep else 0) for phase in PHASES}

    # Har bosqichga kamida 1 kun — keyin qolganini vazn bo'yicha.
    counts = {phase: 1 for phase in PHASES}
    remaining = horizon_days - len(PHASES)

    exact = {phase: remaining * PHASE_WEIGHTS[phase] for phase in PHASES}
    for phase in PHASES:
        counts[phase] += int(exact[phase])

    # Eng katta qoldiq usuli: yaxlitlashdan qolgan kunlar kasr qismi
    # kattaroq bo'lganlarga beriladi (aks holda yig'indi yetmay qolardi).
    leftover = horizon_days - sum(counts.values())
    by_fraction = sorted(
        PHASES, key=lambda phase: exact[phase] - int(exact[phase]), reverse=True
    )
    for index in range(leftover):
        counts[by_fraction[index % len(by_fraction)]] += 1

    return counts


def _slots(horizon_days: int) -> list[int]:
    """
    Har bir qator nechta kunni qamrashini qaytaradi (yig'indi = muddat).

    Muddat qisqa bo'lsa — har kun alohida qator (aniqlik kerak).
    Uzoq bo'lsa — uzoq qism to'liq haftalarga yig'iladi, oxirgi ikki
    hafta esa kunlik qoladi: imtihon yaqinlashganda umumiy "hafta
    bloki" emas, aniq kunlik vazifa kerak.

    Haftaga bo'linmaydigan qoldiq KUNLIK DUMGA o'tkaziladi (dum 14
    kundan bir necha kun uzunroq bo'ladi). Sabab: aks holda oxirida
    4-5 kunlik "chala hafta" bloki paydo bo'lardi va `span_days` ikki
    xil ma'noga ega bo'lardi — UI va testlar uchun bu noaniqlik.
    """
    if horizon_days <= MAX_DAILY_DAYS:
        return [1] * horizon_days

    head = horizon_days - TAIL_DAILY_DAYS
    remainder = head % WEEK_SPAN_DAYS
    head -= remainder
    tail = TAIL_DAILY_DAYS + remainder

    return [WEEK_SPAN_DAYS] * (head // WEEK_SPAN_DAYS) + [1] * tail


# =============================================================================
#  Kontent tanlash
# =============================================================================


def order_by_weak_skills(
    pool: list[dict[str, Any]], weak_skills: set[str]
) -> list[dict[str, Any]]:
    """
    Mavzularni zaif ko'nikmalar bo'yicha qayta tartiblaydi.

    Teng bo'lganda ASL tartib saqlanadi (`day_number`, bo'lmasa mavjud
    tartib): aks holda bir xil balli kunlar tasodifiy joylashib, reja
    har safar boshqacha ko'rinardi.
    """
    return sorted(
        pool,
        key=lambda day: (
            # Zaif ko'nikma bilan kesishish qancha ko'p bo'lsa — shuncha
            # oldin. Manfiy ishora: Python o'sish tartibida saralaydi.
            -len(set(day.get("focus_skills") or []) & weak_skills),
            day.get("day_number", 0),
        ),
    )


def personalized_note(
    template: dict[str, Any],
    *,
    weak_skills: set[str],
    daily_study_minutes: int | None,
    position: int,
    span_days: int = 1,
) -> str | None:
    """
    Kun izohiga o'quvchining haqiqiy holatini qo'shadi.

    Uch xil qo'shimcha bor va ular ATAYLAB hamma kunga yozilmaydi:
      - kunlik vaqt — faqat 1-kunga (har kunda takrorlansa, izoh
        shovqinga aylanadi va model uni e'tiborsiz qoldiradi);
      - haftalik blok — faqat bloklarga;
      - zaif ko'nikma — o'sha kunga tegishli bo'lsa.

    OchIQ funksiya (pastki chiziqsiz): `crud.regenerate_study_plan`
    sanasiz shoxobchada (eski 10 kunlik reja) ham xuddi shu izohni
    ishlatadi — ikkinchi nusxa yozilsa, ikki reja turi har xil
    ko'rinishga ega bo'lib qolardi.
    """
    note = str(template.get("ai_note") or "").strip()

    extras: list[str] = []
    if position == 1 and daily_study_minutes:
        extras.append(f"kuniga {daily_study_minutes} daqiqa ajratilgan")
    if span_days > 1:
        extras.append(
            f"bu {span_days} kunlik blok — vazifalarni kunlarga o'zing bo'lib chiq"
        )

    matched = sorted(set(template.get("focus_skills") or []) & weak_skills)
    if matched:
        extras.append("zaif tomon: " + ", ".join(matched))

    if not extras:
        return note or None
    return f"{note} ({'; '.join(extras)})".strip()


# =============================================================================
#  Asosiy funksiya
# =============================================================================


def build_plan(
    horizon_days: int,
    *,
    weak_skills: list[str] | None = None,
    daily_study_minutes: int | None = None,
) -> list[PlanDay]:
    """
    Imtihongacha qolgan kunlarga mos reja quradi.

    Args:
        horizon_days: Imtihongacha qolgan kun (1 dan boshlanadi —
            ertaga imtihon bo'lsa ham bitta kunlik reja quriladi).
        weak_skills: Diagnostikadan olingan zaif ko'nikmalar.
        daily_study_minutes: Kuniga ajratilgan vaqt (izohga qo'shiladi).

    Returns:
        `PlanDay` ro'yxati. `day_number` 1 dan boshlab ketma-ket, va
        `span_days` yig'indisi `horizon_days` ga TENG.

    Raises:
        ValueError: muddat chegaradan tashqarida bo'lsa.
    """
    if not MIN_HORIZON_DAYS <= horizon_days <= MAX_HORIZON_DAYS:
        raise ValueError(
            f"Muddat {MIN_HORIZON_DAYS}..{MAX_HORIZON_DAYS} kun oralig'ida "
            f"bo'lishi kerak (berilgan: {horizon_days})."
        )

    weak = {skill for skill in (weak_skills or []) if skill}
    counts = _allocate(horizon_days)
    spans = _slots(horizon_days)

    # Har bosqich uchun kun chegaralari (necha kundan keyin bosqich
    # almashadi). Slotlar shu chegaralar bo'yicha bosqichlarga bo'linadi.
    boundaries: list[tuple[str, int]] = []
    cumulative = 0
    for phase in PHASES:  # PHASES tartibi — reja tartibi
        if counts[phase] == 0:
            continue
        cumulative += counts[phase]
        boundaries.append((phase, cumulative))

    ordered_pools = {
        phase: order_by_weak_skills(PHASE_POOLS[phase], weak) or PHASE_POOLS[phase]
        for phase in PHASES
    }
    # Har bir bosqichda nechta mavzu ishlatilgani — to'plam tugasa,
    # boshidan davom etadi (davra raqami sarlavhaga qo'shiladi).
    used: dict[str, int] = {phase: 0 for phase in PHASES}

    days: list[PlanDay] = []
    days_covered = 0

    for index, span in enumerate(spans):
        days_covered += span

        # Shu slot qaysi bosqichga tushadi.
        phase = boundaries[-1][0]
        for candidate, limit in boundaries:
            if days_covered <= limit:
                phase = candidate
                break

        pool = ordered_pools[phase]
        position_in_phase = used[phase]
        template = pool[position_in_phase % len(pool)]
        used[phase] += 1

        title = str(template["title"])
        cycle = position_in_phase // len(pool)
        if cycle > 0:
            # Takrorlanayotgan mavzu — sarlavhada ko'rinib tursin, aks
            # holda bir xil sarlavhali kunlar "buzilgan" taassurot beradi.
            title = f"{title} — takrorlash {cycle + 1}"

        days.append(
            PlanDay(
                day_number=index + 1,
                title=title,
                focus_skills=list(template.get("focus_skills") or []),
                objectives=list(template.get("objectives") or []),
                ai_note=personalized_note(
                    template,
                    weak_skills=weak,
                    daily_study_minutes=daily_study_minutes,
                    position=index + 1,
                    span_days=span,
                ),
                phase=phase,
                span_days=span,
            )
        )

    return days


def horizon_days(exam_date: dt.date, today: dt.date | None = None) -> int:
    """
    Imtihongacha qolgan kun soni (imtihon kuni = 1).

    `today` uzatilmasa — bugun. Testda uzatiladi, shunda funksiya
    joriy sanaga bog'liq bo'lib qolmaydi va test "bugun" bilan
    ishlaganda ham barqaror qoladi.

    Imtihon kuni = 1, 0 emas: o'sha kuni ham reja kerak (eng qisqasi —
    takrorlash va xotirjamlik). O'tib ketgan sana MANFIY qaytadi —
    bu yerda istisno ko'tarilmaydi, chunki bu sof hisob; uni qanday
    talqin qilish `crud.resolve_horizon` ning ishi.
    """
    if today is None:
        today = dt.date.today()
    return (exam_date - today).days + 1


def phase_label(phase: str) -> str:
    """Bosqichning o'zbekcha nomi (UI uchun)."""
    return PHASE_LABELS.get(phase, phase)


def phase_order() -> list[str]:
    """Bosqichlar reja tartibida (UI guruhlash uchun)."""
    return list(PHASES)
