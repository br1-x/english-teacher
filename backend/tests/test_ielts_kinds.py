"""
IELTS Reading savol turlari — `true_false_not_given` va `matching_headings`.

Ikki narsa tekshiriladi:
  1. Baholash qoidalari (`crud.check_answer`) — ayniqsa uch holatli
     savolning kanonizatsiyasi.
  2. Model JSON'ini normallashtirish (`prompts.parse_test_json`) —
     model bu turlarni har xil nom bilan yozadi.

Bu testlar `frontend/app.js` dagi `checkAnswer` bilan bir xil qoidalarni
qamraydi. Frontend o'zgarsa — bu yerdagi testlar ham yangilanishi kerak.
"""

from __future__ import annotations

import json
from typing import Any

from crud import check_answer
from prompts import parse_test_json


# =============================================================================
#  true_false_not_given — kanonizatsiya
# =============================================================================


class TestTrueFalseNotGiven:
    """Model va o'quvchi bir holatni har xil yozadi — baribir mos kelishi kerak."""

    def test_exact_match(self) -> None:
        assert check_answer("true_false_not_given", "True", "True")

    def test_case_and_space_insensitive(self) -> None:
        assert check_answer("true_false_not_given", "  not given ", "Not Given")

    def test_ng_abbreviation_matches_not_given(self) -> None:
        # Model ko'pincha "NG" deb qisqartiradi.
        assert check_answer("true_false_not_given", "NG", "Not Given")

    def test_slash_form_matches_not_given(self) -> None:
        assert check_answer("true_false_not_given", "N/G", "Not Given")

    def test_hyphen_form_matches(self) -> None:
        assert check_answer("true_false_not_given", "not-given", "Not Given")

    def test_no_information_matches_not_given(self) -> None:
        assert check_answer("true_false_not_given", "no information", "NG")

    def test_uzbek_variant_matches(self) -> None:
        assert check_answer("true_false_not_given", "berilmagan", "Not Given")

    def test_boolean_input(self) -> None:
        # UI tugma bosganda boolean yuborishi mumkin.
        assert check_answer("true_false_not_given", True, "True")
        assert check_answer("true_false_not_given", False, "False")

    # --- Eng muhimi: "ng" va "no" ARALASHMASLIGI kerak ---

    def test_ng_is_not_false(self) -> None:
        """
        "NG" (not given) "No" (false) bilan tenglashib ketmasligi shart.

        Bu regressiya testi: kanonizatsiyada "ng" tekshiruvi "n" dan
        oldin turishi kerak, aks holda ikkalasi ham bir xil bo'lardi va
        noto'g'ri javob to'g'ri deb baholanardi.
        """
        assert not check_answer("true_false_not_given", "NG", "False")

    def test_false_is_not_not_given(self) -> None:
        assert not check_answer("true_false_not_given", "No", "Not Given")

    def test_true_is_not_false(self) -> None:
        assert not check_answer("true_false_not_given", "Yes", "False")

    def test_none_is_wrong(self) -> None:
        assert not check_answer("true_false_not_given", None, "True")

    def test_unknown_value_falls_back_to_literal_compare(self) -> None:
        # Noma'lum qiymat o'zgartirilmasdan solishtiriladi.
        assert check_answer("true_false_not_given", "chalkash", "chalkash")


# =============================================================================
#  matching_headings — tartib muhim emas
# =============================================================================


class TestMatchingHeadings:
    """Paragraf -> sarlavha moslashuvi lug'at sifatida solishtiriladi."""

    def test_exact_dict(self) -> None:
        expected = {"A": "iv", "B": "ii"}
        assert check_answer("matching_headings", {"A": "iv", "B": "ii"}, expected)

    def test_key_order_does_not_matter(self) -> None:
        expected = {"A": "iv", "B": "ii"}
        assert check_answer("matching_headings", {"B": "ii", "A": "iv"}, expected)

    def test_wrong_pairing_fails(self) -> None:
        expected = {"A": "iv", "B": "ii"}
        assert not check_answer("matching_headings", {"A": "ii", "B": "iv"}, expected)

    def test_missing_paragraph_fails(self) -> None:
        assert not check_answer("matching_headings", {"A": "iv"}, {"A": "iv", "B": "ii"})

    def test_none_fails(self) -> None:
        assert not check_answer("matching_headings", None, {"A": "iv"})


# =============================================================================
#  Model JSON'ini normallashtirish
# =============================================================================


# `drag_drop` va `matching_headings` bir xil tuzilishni talab qiladi:
# items + targets + lug'at ko'rinishidagi answer. Bularsiz
# `_validate_payload` savolni tashlab yuboradi.
MATCHING_FIELDS: dict[str, Any] = {
    "items": ["A", "B"],
    "targets": ["i", "ii"],
    "answer": {"A": "i", "B": "ii"},
}


class TestKindAliases:
    """Model `kind` ni turli nomlar bilan yozadi — barchasi tanilishi kerak."""

    def _kind_of(self, raw_kind: str, **extra: Any) -> str | None:
        """
        `raw_kind` qanday kanonik turga aylanishini qaytaradi.

        `extra` — tur uchun majburiy maydonlar. `_validate_payload` har bir
        turdan ma'lum tuzilishni talab qiladi (`multiple_choice` -> `options`,
        `drag_drop`/`matching_headings` -> `MATCHING_FIELDS`). Ular
        berilmasa savol tashlab yuboriladi, `parse_test_json` esa `None`
        qaytaradi — ya'ni test taxallusni emas, maydon yetishmasligini
        o'lchab qolardi.
        """
        question = {"kind": raw_kind, "prompt": "p", "answer": "a", **extra}
        payload = parse_test_json(json.dumps({"questions": [question]}))
        assert payload is not None, f"{raw_kind!r} parse bo'lmadi"
        return payload["questions"][0]["kind"]

    def test_tfng_aliases(self) -> None:
        for alias in ("tfng", "tfn", "true_false_ng", "ynng", "yes/no/not given"):
            assert self._kind_of(alias) == "true_false_not_given", alias

    def test_matching_headings_aliases(self) -> None:
        for alias in ("matching headings", "headings", "match headings"):
            assert self._kind_of(alias, **MATCHING_FIELDS) == "matching_headings", alias

    def test_existing_kinds_still_work(self) -> None:
        # Regressiya: yangi taxalluslar eskilarini buzmasligi kerak.
        assert self._kind_of("mcq", options=["a", "b"]) == "multiple_choice"
        assert self._kind_of("matching", **MATCHING_FIELDS) == "drag_drop"
        assert self._kind_of("true/false") == "true_false"

    def test_matching_headings_needs_dict_answer(self) -> None:
        # items/targets/answer bo'lmasa savol tashlab yuboriladi.
        payload = parse_test_json(
            '{"questions":[{"kind":"matching_headings","prompt":"p","answer":"a"}]}'
        )
        assert payload is None

    def test_matching_headings_valid_payload_survives(self) -> None:
        payload = parse_test_json(
            '{"questions":[{"kind":"matching headings","prompt":"p",'
            '"items":["A","B"],"targets":["i","ii"],'
            '"answer":{"A":"i","B":"ii"}}]}'
        )
        assert payload is not None
        q = payload["questions"][0]
        assert q["kind"] == "matching_headings"
        assert q["answer"] == {"A": "i", "B": "ii"}
