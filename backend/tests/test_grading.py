"""
Javoblarni tekshirish qoidalari (`crud.check_answer`).

Bu qoidalar hozir ikki joyda takrorlanadi: `crud.check_answer` (baza uchun)
va `frontend/app.js` dagi `checkAnswer` (darhol ko'rsatish uchun). Rewrite
davomida tekshirish TO'LIQ serverga ko'chiriladi — shundan keyin bu fayl
yagona haqiqat manbai bo'ladi.

DIQQAT: bu testlar HOZIRGI xatti-harakatni qulflaydi. Agar biror test
"noto'g'ri" tuyulsa — avval kod o'zgaradi, keyin test.
"""

from __future__ import annotations

import pytest

from crud import check_answer


# =============================================================================
#  multiple_choice
# =============================================================================


@pytest.mark.parametrize(
    ("given", "expected"),
    [
        ("since", "since"),
        ("Since", "since"),
        ("  since  ", "since"),
        ("SINCE", "since"),
    ],
)
def test_multiple_choice_normalizes_case_and_space(given: str, expected: str) -> None:
    assert check_answer("multiple_choice", given, expected) is True


def test_multiple_choice_wrong_option() -> None:
    assert check_answer("multiple_choice", "for", "since") is False


# =============================================================================
#  fill_blank
# =============================================================================


def test_fill_blank_trims_and_lowercases() -> None:
    assert check_answer("fill_blank", "  Went ", "went") is True


def test_fill_blank_is_not_fuzzy() -> None:
    """Kichik imlo xatosi ham noto'g'ri hisoblanadi."""
    assert check_answer("fill_blank", "wentt", "went") is False


# =============================================================================
#  true_false
# =============================================================================


def test_true_false_accepts_native_bool() -> None:
    assert check_answer("true_false", True, True) is True
    assert check_answer("true_false", False, False) is True


def test_true_false_bool_and_string_agree() -> None:
    """`_normalize` bool'ni "true"/"false" ga aylantiradi — satr ham o'tadi."""
    assert check_answer("true_false", "true", True) is True
    assert check_answer("true_false", "True", True) is True


def test_true_false_mismatch() -> None:
    assert check_answer("true_false", True, False) is False


# =============================================================================
#  short_answer — kalit so'zlarning >=60%i topilsa to'g'ri
# =============================================================================


def test_short_answer_list_all_keywords_present() -> None:
    assert check_answer("short_answer", "it was very careful and precise", ["careful", "precise"]) is True


def test_short_answer_pipe_separated_string() -> None:
    """2 ta kalitdan 2 tasi topilishi shart — 1/2 = 50% < 60%."""
    assert check_answer(
        "short_answer", "it is ubiquitous and found everywhere", "ubiquitous|everywhere"
    ) is True


def test_short_answer_exactly_sixty_percent_passes() -> None:
    """3 ta kalitdan 2 tasi = 66.7% >= 60% -> to'g'ri."""
    assert check_answer(
        "short_answer", "careful and precise work", ["careful", "precise", "meticulous"]
    ) is True


def test_short_answer_below_sixty_percent_fails() -> None:
    """3 ta kalitdan 1 tasi = 33.3% < 60% -> noto'g'ri."""
    assert check_answer("short_answer", "careful work", ["careful", "precise", "meticulous"]) is False


def test_short_answer_matching_is_substring_based() -> None:
    """Kalit so'z matn ichida uchrasa yetarli — alohida so'z bo'lishi shart emas."""
    assert check_answer("short_answer", "uncharacteristically", ["characteristic"]) is True


def test_short_answer_empty_list_does_not_crash() -> None:
    """Bo'sh ro'yxatda `max(1, 0)` bo'luvchini himoyalaydi -> 0/1 = 0.0."""
    assert check_answer("short_answer", "anything", []) is False


# =============================================================================
#  drag_drop — lug'at sifatida, tartib muhim emas
# =============================================================================


def test_drag_drop_order_does_not_matter() -> None:
    assert check_answer("drag_drop", {"i1": "t2", "i2": "t1"}, {"i2": "t1", "i1": "t2"}) is True


def test_drag_drop_wrong_mapping() -> None:
    assert check_answer("drag_drop", {"i1": "t1", "i2": "t2"}, {"i1": "t2", "i2": "t1"}) is False


def test_drag_drop_missing_key_fails() -> None:
    assert check_answer("drag_drop", {"i1": "t2"}, {"i1": "t2", "i2": "t1"}) is False


def test_drag_drop_values_are_case_SENSITIVE() -> None:
    """
    HOZIRGI XATTI-HARAKAT: `_normalize` lug'at KALITLARINI tartiblaydi,
    lekin QIYMATLARINI normallashtirmaydi (kichik harfga o'girmaydi).

    Ya'ni {"i1": "T2"} != {"i1": "t2"}. Model ba'zan katta harf bilan
    qaytarishi mumkin — bu yashirin xato. Rewrite'da tuzatilishi kerak.
    """
    assert check_answer("drag_drop", {"i1": "T2"}, {"i1": "t2"}) is False


# =============================================================================
#  Umumiy qoidalar
# =============================================================================


def test_none_answer_is_always_false() -> None:
    """Javob berilmagan savol hech qachon to'g'ri bo'lmaydi."""
    assert check_answer("multiple_choice", None, "since") is False
    assert check_answer("fill_blank", None, "went") is False
    assert check_answer("short_answer", None, ["careful"]) is False
    assert check_answer("drag_drop", None, {"i1": "t1"}) is False


def test_none_expected_with_empty_given_string_matches() -> None:
    """`_normalize(None)` == "" — bo'sh satr kutilgan `None`ga mos keladi."""
    assert check_answer("fill_blank", "", None) is True


def test_unknown_kind_falls_back_to_normalized_equality() -> None:
    """Yangi `kind` qo'shilsa-yu qoida yozilmasa — oddiy solishtirish ishlaydi."""
    assert check_answer("matching_headings", "Heading B", "heading b") is True


# =============================================================================
#  Muqobil javoblar (`expected` — ro'yxat)
# =============================================================================
# IELTS javob kalitida bir savol uchun bir nechta qabul qilinadigan javob
# bo'ladi: "9: (£) 30 / (£) thirty". Ro'yxatdagi BIRI mos kelsa — to'g'ri.
# Diqqat: bu `multi_select` dan farq qiladi, u yerda HAMMASI kerak.


@pytest.mark.parametrize(
    ("kind", "given"),
    [
        # Parser qavsni ochib beradi ("(£) 30" -> ["£30", "30"]), shuning
        # uchun bu yerda ikkala ko'rinish ham qabul qilinadi.
        ("fill_blank", "£30"),
        ("fill_blank", "30"),
        ("multiple_choice", "thirty"),
    ],
)
def test_alternatives_any_variant_passes(kind: str, given: str) -> None:
    assert check_answer(kind, given, ["£30", "30", "thirty"]) is True


def test_alternatives_non_matching_variant_fails() -> None:
    assert check_answer("fill_blank", "13", ["£30", "30", "thirty"]) is False


def test_single_string_expected_still_works() -> None:
    """Ro'yxat bo'lmagan javob o'zgarishsiz ishlashda davom etadi."""
    assert check_answer("fill_blank", "fish", "fish") is True
    assert check_answer("fill_blank", "roof", "fish") is False


def test_tfng_alternatives_are_canonicalised() -> None:
    """TFNG'da muqobil ham uch holatga keltiriladi ("NG" == "Not Given")."""
    assert check_answer("true_false_not_given", "NG", ["Not Given"]) is True
    assert check_answer("true_false_not_given", "Yes", ["True", "Not Given"]) is True


# =============================================================================
#  multi_select — IELTS Listening "Choose TWO letters"
# =============================================================================


def test_multi_select_exact_set_passes_regardless_of_order() -> None:
    expected = ["what their function is", "when they were invented"]
    assert check_answer("multi_select", list(reversed(expected)), expected) is True
    assert check_answer("multi_select", expected, expected) is True


def test_multi_select_partial_answer_fails() -> None:
    """IELTS qoidasi: ikkitadan bittasi to'g'ri bo'lsa ham savol hisoblanmaydi."""
    expected = ["what their function is", "when they were invented"]
    assert check_answer("multi_select", ["what their function is"], expected) is False
    assert (
        check_answer(
            "multi_select",
            ["what their function is", "ways of keeping them safe"],
            expected,
        )
        is False
    )


def test_multi_select_too_many_answers_fails() -> None:
    expected = ["A", "B"]
    assert check_answer("multi_select", ["A", "B", "C"], expected) is False


def test_multi_select_is_case_and_space_insensitive() -> None:
    assert check_answer("multi_select", ["Social Media", "  urban design "], ["social media", "urban design"]) is True


def test_multi_select_pipe_string_equals_list() -> None:
    """Frontend javobni "a|b" ko'rinishida yuborishi mumkin."""
    assert check_answer("multi_select", "a|b", ["a", "b"]) is True


def test_multi_select_empty_given_is_false() -> None:
    """Javobsiz qoldirilgan savol "to'g'ri" bo'lib qolmasligi kerak."""
    assert check_answer("multi_select", [], ["a", "b"]) is False
    assert check_answer("multi_select", "", ["a", "b"]) is False
    assert check_answer("multi_select", None, ["a", "b"]) is False


def test_multi_select_empty_expected_is_false() -> None:
    """Javobsiz savol (bo'sh `expected`) hech kimga to'g'ri bo'lmaydi."""
    assert check_answer("multi_select", ["a"], []) is False
