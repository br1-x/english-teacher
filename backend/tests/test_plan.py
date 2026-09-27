"""
`services/plan.py` testlari — imtihon sanasiga bog'liq reja shakli.

Bu modul ATAYLAB sof (baza, tarmoq, Ollama yo'q), shuning uchun testlar
millisekundlarda ishlaydi va hech qanday xizmatsiz o'tadi.

Asosiy kafolatlar (har biri alohida test bilan qo'riqlanadi):
  1. Qatorlar qamragan kunlar yig'indisi = muddat. Bu "reja imtihon
     kunigacha" degan va'zning o'zi — buzilsa, reja sanaga yetib
     bormaydi yoki undan oshib ketadi.
  2. Qisqa muddat SIQILADI (oxirgi bosqichlar), kesilmaydi.
  3. Uzoq muddatda qatorlar soni cheklangan (haftalik bloklar).
  4. `day_number` uzluksiz 1..N — `get_current_plan_day` shunga tayanadi.
"""

from __future__ import annotations

import datetime as dt

import pytest
from pydantic import ValidationError

from schemas import ExamDateUpdate
from services.plan import (
    MAX_DAILY_DAYS,
    MAX_HORIZON_DAYS,
    MIN_HORIZON_DAYS,
    PHASE_POOLS,
    PHASES,
    PHASE_WEIGHTS,
    TAIL_DAILY_DAYS,
    WEEK_SPAN_DAYS,
    build_plan,
    horizon_days,
    order_by_weak_skills,
    personalized_note,
    phase_label,
    phase_order,
)

# =============================================================================
#  Yordamchilar
# =============================================================================

# Muddatlar to'plami: eng qisqasi, chegaralar atrofi va eng uzuni.
HORIZONS = [1, 2, 3, 4, 5, 9, 10, 14, 30, 44, 45, 46, 60, 90, 180, 365, 730]


def covered(days) -> int:
    """Reja qamragan kunlar soni."""
    return sum(day.span_days for day in days)


# =============================================================================
#  Asosiy kafolat: yig'indi muddatga teng
# =============================================================================


@pytest.mark.parametrize("horizon", HORIZONS)
def test_plan_covers_exactly_the_horizon(horizon: int) -> None:
    days = build_plan(horizon)

    assert covered(days) == horizon, (
        f"{horizon} kunlik reja {covered(days)} kunni qamradi — "
        "reja imtihon kuniga yetib bormaydi yoki undan oshib ketadi."
    )


@pytest.mark.parametrize("horizon", HORIZONS)
def test_day_numbers_are_contiguous_from_one(horizon: int) -> None:
    """
    `crud.get_current_plan_day` "birinchi tugallanmagan qator" ni oladi,
    ya'ni raqamlar uzluksiz bo'lishi shart — bo'shliq bo'lsa UI "3-kun"
    deb ko'rsatib, aslida 2-kunni tugatgan bo'lardi.
    """
    days = build_plan(horizon)

    assert [day.day_number for day in days] == list(range(1, len(days) + 1))


@pytest.mark.parametrize("horizon", HORIZONS)
def test_every_row_is_renderable(horizon: int) -> None:
    """Har qator UI va prompt uchun to'liq bo'lishi kerak."""
    for day in build_plan(horizon):
        assert day.title.strip()
        assert day.focus_skills, f"{day.day_number}-kun: ko'nikma yo'q"
        assert day.objectives, f"{day.day_number}-kun: maqsad yo'q"
        assert day.phase in PHASES
        assert day.span_days >= 1


# =============================================================================
#  Qisqa muddat — siqilish, kesilish emas
# =============================================================================


def test_one_day_horizon_gives_one_row() -> None:
    """Ertaga imtihon — bitta kunlik reja (bo'sh reja EMAS)."""
    days = build_plan(1)

    assert len(days) == 1
    assert covered(days) == 1
    assert days[0].phase == "final", "Imtihon arafasida yakuniy bosqich kerak."


@pytest.mark.parametrize("horizon", [1, 2, 3])
def test_short_horizon_keeps_the_last_phases(horizon: int) -> None:
    """
    2 kun qolganda "poydevor" bosqichi berilmaydi — oxirgi bosqichlar
    olinadi. Sabab: imtihon arafasida yangi grammatika o'rgatish
    foydasiz, faqat takrorlash va sinov qoladi.
    """
    phases = {day.phase for day in build_plan(horizon)}

    assert "foundation" not in phases
    # Oxirgi bosqich HAR DOIM bo'ladi: u imtihon kunining o'zi.
    assert "final" in phases


def test_four_day_horizon_spans_all_phases() -> None:
    """4 kun = 4 bosqich — har biriga bittadan, siqilish kerak emas."""
    days = build_plan(4)

    assert [day.phase for day in days] == list(PHASES)
    assert covered(days) == 4


def test_phases_are_never_empty_when_horizon_allows() -> None:
    """10 kunlik reja to'rt bosqichning hammasini ko'rsatishi kerak."""
    phases = [day.phase for day in build_plan(10)]

    assert set(phases) == set(PHASES)
    # Tartib buzilmasligi: poydevor -> ko'nikmalar -> sinov -> yakuniy.
    assert phases == sorted(phases, key=PHASES.index)


# =============================================================================
#  Uzoq muddat — haftalik bloklar
# =============================================================================


def test_short_horizon_is_all_daily_rows() -> None:
    days = build_plan(MAX_DAILY_DAYS)

    assert all(day.span_days == 1 for day in days)
    assert len(days) == MAX_DAILY_DAYS


def test_long_horizon_uses_weekly_rows_and_stays_bounded() -> None:
    """
    Yarim yillik reja ~180 qator emas, o'nlab qator bo'lishi kerak —
    aks holda UI o'qib bo'lmas holga keladi.
    """
    horizon = 180
    days = build_plan(horizon)

    weekly = [day for day in days if day.span_days > 1]
    assert weekly, "Uzoq rejada haftalik bloklar bo'lishi kerak"
    assert all(day.span_days == WEEK_SPAN_DAYS for day in weekly)
    assert len(days) < 60, f"{horizon} kun {len(days)} qatorga yoyildi — juda ko'p."
    assert covered(days) == horizon


def test_tail_stays_daily_even_for_long_horizons() -> None:
    """
    Oxirgi ikki hafta HAR DOIM kunlik: imtihon yaqinlashganda umumiy
    "hafta bloki" emas, aniq kunlik vazifa kerak.
    """
    days = build_plan(180)
    tail = days[-TAIL_DAILY_DAYS:]

    assert all(day.span_days == 1 for day in tail)


def test_max_horizon_is_accepted() -> None:
    """Yuqori chegara — hali ham ishlashi kerak (chegaradan tashqarisi xato)."""
    days = build_plan(MAX_HORIZON_DAYS)

    assert covered(days) == MAX_HORIZON_DAYS


# =============================================================================
#  Chegaradan tashqari muddat
# =============================================================================


@pytest.mark.parametrize("horizon", [0, -1, MAX_HORIZON_DAYS + 1])
def test_out_of_range_horizon_is_rejected(horizon: int) -> None:
    """
    Nol kunlik reja JIM qaytmasligi kerak: bo'sh reja "tayyor" bo'lib
    ko'rinadi va o'quvchi hech narsa qilmaydi.
    """
    with pytest.raises(ValueError):
        build_plan(horizon)


def test_min_horizon_is_the_documented_boundary() -> None:
    assert MIN_HORIZON_DAYS == 1
    build_plan(MIN_HORIZON_DAYS)  # xato bermasligi kerak


# =============================================================================
#  Kontent va zaif ko'nikmalar
# =============================================================================


def test_weak_skills_move_matching_topics_forward() -> None:
    """
    Zaif ko'nikma reja boshiga suriladi. Bu — shaxsiylashtirishning
    yagona ko'rinadigan natijasi, shuning uchun alohida test.
    """
    pool = PHASE_POOLS["skills"]
    ordered = order_by_weak_skills(pool, {"vocabulary"})

    assert "vocabulary" in ordered[0]["focus_skills"], (
        "Lug'at zaif bo'lsa, lug'at mavzusi birinchi bo'lishi kerak."
    )


def test_ordering_is_stable_for_equal_scores() -> None:
    """
    Bir xil balli mavzular asl tartibida qolishi kerak — aks holda reja
    har chaqiruvda boshqacha ko'rinardi va o'quvchi ishonchini
    yo'qotardi.
    """
    pool = PHASE_POOLS["skills"]

    assert order_by_weak_skills(pool, set()) == pool
    assert order_by_weak_skills(pool, {"yoq-konikma"}) == pool


def test_pool_cycling_terminates_and_marks_repeats() -> None:
    """
    Muddat to'plamdan uzun bo'lsa, mavzular aylanadi. Aylanma
    CHEKSIZ bo'lmasligi va takrorlar sarlavhada ko'rinishi kerak —
    aks holda bir xil sarlavhali kunlar "buzilgan ilova" taassurotini
    beradi.
    """
    days = build_plan(60)
    titles = [day.title for day in days]

    assert len(titles) == len(set(titles)), "Takror sarlavhalar belgilanmagan"
    assert any("takrorlash" in title for title in titles)


def test_every_phase_has_content_available() -> None:
    """Har bosqich uchun kamida bitta mavzu bo'lishi shart."""
    for phase in PHASES:
        assert PHASE_POOLS[phase], f"`{phase}` bosqichi uchun mavzu yo'q"


def test_weights_sum_to_one() -> None:
    """Nisbatlar yig'indisi 1 bo'lmasa, taqsimlash matematikasi buziladi."""
    assert abs(sum(PHASE_WEIGHTS.values()) - 1.0) < 1e-9
    assert set(PHASE_WEIGHTS) == set(PHASES)


# =============================================================================
#  Izohlar
# =============================================================================


def test_daily_minutes_note_only_on_the_first_day() -> None:
    """
    Kunlik vaqt eslatmasi faqat 1-kunga yoziladi. Har kunda
    takrorlansa, izoh shovqinga aylanadi va model uni e'tiborsiz
    qoldiradi.
    """
    days = build_plan(10, daily_study_minutes=90)

    assert "90 daqiqa" in (days[0].ai_note or "")
    assert all("90 daqiqa" not in (day.ai_note or "") for day in days[1:])


def test_weekly_rows_say_they_are_weekly() -> None:
    """Haftalik blok o'quvchiga kunlarga bo'lish kerakligini aytishi kerak."""
    days = build_plan(180)
    weekly = next(day for day in days if day.span_days > 1)

    assert "blok" in (weekly.ai_note or "")


def test_weak_skill_is_named_in_the_note() -> None:
    days = build_plan(10, weak_skills=["vocabulary"])
    notes = " ".join(day.ai_note or "" for day in days)

    assert "zaif tomon: vocabulary" in notes


def test_note_survives_missing_ai_note() -> None:
    """Shablonda `ai_note` bo'lmasa ham izoh qurilishi kerak."""
    note = personalized_note(
        {"focus_skills": ["grammar"]},
        weak_skills={"grammar"},
        daily_study_minutes=None,
        position=5,
    )

    assert note is not None and "zaif tomon: grammar" in note


def test_note_is_none_when_there_is_nothing_to_say() -> None:
    """Bo'sh izoh `None` bo'lishi kerak — bo'sh satr emas (`""` haqiqat)."""
    assert (
        personalized_note(
            {"focus_skills": ["grammar"]},
            weak_skills=set(),
            daily_study_minutes=None,
            position=5,
        )
        is None
    )


# =============================================================================
#  Sana hisobi
# =============================================================================


def test_horizon_counts_today_as_one_day() -> None:
    """
    Imtihon BUGUN bo'lsa — 1 kun, 0 emas. Nol bo'lsa reja umuman
    qurilmasdi va o'quvchi imtihon kuni yolg'iz qolardi.
    """
    today = dt.date(2026, 9, 28)

    assert horizon_days(today, today) == 1
    assert horizon_days(today + dt.timedelta(days=1), today) == 2
    assert horizon_days(today + dt.timedelta(days=29), today) == 30


def test_horizon_is_negative_for_the_past() -> None:
    """O'tib ketgan sana — manfiy. Qisqartirish `crud.resolve_horizon` ishi."""
    today = dt.date(2026, 9, 28)

    assert horizon_days(today - dt.timedelta(days=3), today) == -2


def test_schema_and_plan_agree_on_the_horizon_limits() -> None:
    """
    Sxema validatsiyasi va `build_plan` chegarasi AYNAN bir xil bo'lishi shart.

    Ilgari ikki modulda ikki xil son turardi: sxema
    `(sana - bugun).days > 730` deb tekshirardi, `build_plan` esa kunni
    boshqacha sanaydi (imtihon kuni = 1), ya'ni 731 chiqadi. Natijada
    "bugundan 730 kun keyin" sanasi validatsiyadan o'tib, reja qurishda
    `ValueError` berardi — o'quvchi tushunarsiz 500 olardi.

    Endi chegara `services/plan.py` dan OLINADI, nusxalanmaydi. Bu test
    o'sha kelishuvni ushlab turadi: bir kun farq qilsa — yiqiladi.
    """
    today = dt.date.today()

    def accepts(days_ahead: int) -> bool:
        """Sxema shu sanani qabul qiladimi."""
        try:
            ExamDateUpdate(exam_date=today + dt.timedelta(days=days_ahead))
        except ValidationError:
            return False
        return True

    # Eng uzoq qabul qilinadigan sana: uning muddati AYNAN `MAX` ga teng.
    last_ok = MAX_HORIZON_DAYS - 1
    assert horizon_days(today + dt.timedelta(days=last_ok), today) == MAX_HORIZON_DAYS
    assert accepts(last_ok)
    build_plan(MAX_HORIZON_DAYS)  # xato bermasligi kerak

    # Bir kun keyinrog'i — ikkalasi ham rad etadi.
    assert not accepts(last_ok + 1)
    with pytest.raises(ValueError):
        build_plan(MAX_HORIZON_DAYS + 1)


def test_schema_rejects_the_past_where_the_plan_would_clamp() -> None:
    """
    O'tib ketgan sanani SXEMA to'sadi (422), `build_plan` emas.

    `build_plan` ning o'zi 0 va manfiy muddatda yiqiladi — bu to'g'ri,
    chunki u sof hisob. Lekin foydalanuvchi hech qachon u yerga yetib
    bormasligi kerak: sana onboardingda tekshiriladi.
    """
    today = dt.date.today()

    with pytest.raises(ValidationError):
        ExamDateUpdate(exam_date=today - dt.timedelta(days=1))

    with pytest.raises(ValueError):
        build_plan(0)


# =============================================================================
#  Nomlar (UI uchun)
# =============================================================================


def test_phase_labels_are_uzbek_and_complete() -> None:
    """Har bosqichning o'zbekcha nomi bo'lishi kerak (UI shuni ko'rsatadi)."""
    for phase in PHASES:
        label = phase_label(phase)
        assert label and label != phase, f"`{phase}` uchun o'zbekcha nom yo'q"


def test_phase_order_matches_the_plan_order() -> None:
    assert phase_order() == list(PHASES)
