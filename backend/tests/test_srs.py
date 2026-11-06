"""
Oraliq takrorlash (SRS) — `crud.schedule_next_review`.

SM-2 algoritmining yengillashtirilgan varianti. Bu yerda qulflanadigan
shartnoma: takrorlash oraliqlari qanday o'sadi, `ease` qanday o'zgaradi va
so'z qachon "o'zlashtirilgan" hisoblanadi.

Bu qoidalar noto'g'ri bo'lsa, Doniyor so'zlarni juda tez-tez yoki juda
kam ko'radi — ikkalasi ham o'rganishni buzadi. Shuning uchun batafsil.
"""

from __future__ import annotations

import datetime as dt

import pytest

from crud import schedule_next_review
from models import Vocabulary
from services.study_clock import study_day

# SM-2 standart boshlang'ich qiymati.
DEFAULT_EASE = 2.5


def make_card(
    *,
    ease: float = DEFAULT_EASE,
    repetitions: int = 0,
    interval_days: int = 0,
    status: str = "new",
) -> Vocabulary:
    """
    Baza talab qilmaydigan `Vocabulary` nusxasi.

    DIQQAT: `mapped_column(default=...)` qiymatlari faqat INSERT paytida
    qo'llanadi, obyekt yaratilganda emas — shuning uchun hammasini qo'lda
    beramiz (`due_at` esa umuman default'i yo'q, u majburiy).
    """
    return Vocabulary(
        word="ubiquitous",
        user_id=1,
        due_at=dt.date.today(),
        ease=ease,
        repetitions=repetitions,
        interval_days=interval_days,
        status=status,
    )


# =============================================================================
#  Muvaffaqiyatsizlik (quality < 3) — boshidan boshlanadi
# =============================================================================


@pytest.mark.parametrize("quality", [0, 1, 2])
def test_failure_resets_progress(quality: int) -> None:
    card = make_card(repetitions=5, interval_days=30, status="reviewing")

    schedule_next_review(card, quality)

    assert card.repetitions == 0
    assert card.interval_days == 1
    assert card.status == "learning"


def test_failure_schedules_for_tomorrow() -> None:
    card = make_card(repetitions=5, interval_days=30)

    schedule_next_review(card, 1)

    assert card.due_at == study_day() + dt.timedelta(days=1)


def test_failure_lowers_ease() -> None:
    """Eslay olmadi -> qiyinlik koeffitsienti tushadi (so'z tez-tez keladi)."""
    card = make_card(ease=DEFAULT_EASE)

    schedule_next_review(card, 2)

    # 2.5 + (0.1 - 3*0.08) = 2.5 - 0.14
    assert card.ease == pytest.approx(2.36)


def test_failure_does_not_raise_interval_even_if_it_was_long() -> None:
    """`interval_days` 1 ga tushadi — aks holda so'z uzoq vaqt ko'rinmaydi."""
    card = make_card(repetitions=9, interval_days=180)

    schedule_next_review(card, 0)

    assert card.interval_days == 1


# =============================================================================
#  Muvaffaqiyat (quality >= 3) — oraliq bosqichma-bosqich o'sadi
# =============================================================================


def test_first_success_is_one_day() -> None:
    card = make_card(repetitions=0)

    schedule_next_review(card, 4)

    assert card.interval_days == 1
    assert card.repetitions == 1
    assert card.status == "reviewing"


def test_second_success_is_three_days() -> None:
    card = make_card(repetitions=1, interval_days=1)

    schedule_next_review(card, 4)

    assert card.interval_days == 3
    assert card.repetitions == 2


def test_third_success_multiplies_by_ease() -> None:
    """3-dan keyin oraliq `interval * ease` bo'ladi."""
    card = make_card(repetitions=2, interval_days=3, ease=2.0)

    schedule_next_review(card, 4)

    assert card.interval_days == 6  # round(3 * 2.0)
    assert card.repetitions == 3


def test_intervals_grow_monotonically() -> None:
    """
    Ketma-ket muvaffaqiyatli takrorlashda oraliq faqat O'SISHI kerak.
    Bu SRS ning butun maqsadi.
    """
    card = make_card(ease=DEFAULT_EASE)
    intervals: list[int] = []

    for _ in range(6):
        schedule_next_review(card, 4)
        intervals.append(card.interval_days)

    assert intervals == sorted(intervals)
    assert intervals[0] == 1
    assert intervals[-1] > intervals[0]


# =============================================================================
#  "O'zlashtirilgan" chegarasi
# =============================================================================


def test_mastered_at_twenty_one_days_or_more() -> None:
    card = make_card(repetitions=2, interval_days=10, ease=2.5)

    schedule_next_review(card, 4)  # round(10 * 2.5) = 25

    assert card.interval_days == 25
    assert card.status == "mastered"


def test_not_mastered_below_twenty_one_days() -> None:
    card = make_card(repetitions=2, interval_days=6, ease=2.5)

    schedule_next_review(card, 4)  # round(6 * 2.5) = 15 < 21

    assert card.interval_days == 15
    assert card.status == "reviewing"


# =============================================================================
#  Chegaralar (clamping)
# =============================================================================


def test_interval_is_capped_at_180_days() -> None:
    """Olti oydan uzoq muddat amaliy emas."""
    card = make_card(repetitions=2, interval_days=100, ease=2.5)

    schedule_next_review(card, 5)  # round(100 * 2.5) = 250 -> 180

    assert card.interval_days == 180


def test_ease_never_drops_below_1_3() -> None:
    """SM-2 formuli 1.3 dan pastga tushishga yo'l qo'ymaydi."""
    card = make_card(ease=1.3)

    schedule_next_review(card, 0)  # 1.3 + (0.1 - 0.4) = 1.0 -> 1.3

    assert card.ease == pytest.approx(1.3)


@pytest.mark.parametrize("quality", [99, 1000])
def test_quality_above_five_is_clamped(quality: int) -> None:
    card = make_card(repetitions=0)

    schedule_next_review(card, quality)

    # quality=5 sifatida ishlanadi -> ease ortadi.
    assert card.ease == pytest.approx(DEFAULT_EASE + 0.1)


@pytest.mark.parametrize("quality", [-1, -100])
def test_quality_below_zero_is_clamped(quality: int) -> None:
    card = make_card(repetitions=5, interval_days=30)

    schedule_next_review(card, quality)

    # quality=0 sifatida ishlanadi -> muvaffaqiyatsizlik yo'li.
    assert card.repetitions == 0
    assert card.interval_days == 1
    assert card.status == "learning"


# =============================================================================
#  `ease` ning yo'nalishi
# =============================================================================


def test_easy_recall_raises_ease() -> None:
    card = make_card(ease=DEFAULT_EASE)

    schedule_next_review(card, 5)

    assert card.ease == pytest.approx(2.6)


def test_hard_but_successful_recall_lowers_ease_slightly() -> None:
    """quality=3 — esladi, lekin qiyinchilik bilan: ease biroz tushadi."""
    card = make_card(ease=DEFAULT_EASE)

    schedule_next_review(card, 3)

    # 2.5 + (0.1 - 2*0.08) = 2.5 - 0.06
    assert card.ease == pytest.approx(2.44)


def test_due_at_matches_new_interval() -> None:
    card = make_card(repetitions=2, interval_days=3, ease=2.0)

    schedule_next_review(card, 4)  # interval -> 6

    assert card.due_at == study_day() + dt.timedelta(days=6)
