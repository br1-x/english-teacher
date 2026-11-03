"""
Listening servisi (`services.content.listening`) — sof mantiq.

Bu testlar TARMOQQA CHIQMAYDI va baza ham kerak emas: model obyekti
xotirada yasaladi, `_is_stale` esa faqat `questions` maydoniga qaraydi.
"""

from __future__ import annotations

from models import ListeningTest
from services.content.listening import _is_stale


def _row(questions: list[dict]) -> ListeningTest:
    """Bazaga yozilmaydigan qator — faqat maydonlari kerak."""
    return ListeningTest(
        url="https://ieltsextremes.com/x",
        title="Cambridge 20 — Listening Test 1",
        book=20,
        test=1,
        questions=questions,
    )


def test_row_with_answers_is_not_stale() -> None:
    row = _row([{"id": 1, "kind": "fill_blank", "answer": ["fish"]}])
    assert _is_stale(row) is False


def test_row_with_questions_but_no_answers_is_stale() -> None:
    """
    Javob kaliti o'qilmagan qator eskirgan hisoblanadi.

    Bu parser tuzatilgandan keyin ham keshdan chala natija qaytib
    kelishining oldini oladi: bir marta javobsiz yozilgan test
    abadiy baholanmaydigan bo'lib qolmasligi kerak.
    """
    row = _row([
        {"id": 1, "kind": "fill_blank", "answer": ""},
        {"id": 2, "kind": "fill_blank", "answer": []},
    ])
    assert _is_stale(row) is True


def test_row_without_questions_is_not_stale() -> None:
    """
    Savolsiz qator — bu 1-14 kitoblarning ODATIY holati (saytda faqat
    audio bor). Uni eskigan deb belgilasak, har so'rovda qayta
    yuklanardi.
    """
    assert _is_stale(_row([])) is False
    assert _is_stale(_row(None)) is False
