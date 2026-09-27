"""
Writing moduli testlari (Phase 3.1).

Nima tekshiriladi:
  1. Tahlilni tekshirish (`validate_feedback`) — eng muhimi. Model to'rtta
     mezonning birontasini tushirib qoldirsa, UI'da jadval chala qolardi.
  2. Band qiymatini tozalash (satr, oraliqdan tashqari, yarim ball).
  3. Markerlar orasidan ajratib olish (`extract_feedback`).
  4. Prompt qurish — `min_words` va vazifa turi to'g'ri ketishi.

Tarmoqqa CHIQILMAYDI va model chaqirilmaydi: bu modul sof mantiq.
Testlar sinxron (boshqa test fayllari bilan bir xil uslub).
"""

from __future__ import annotations

import json

from prompts import FEEDBACK_CLOSE, FEEDBACK_OPEN
from services import writing

# To'g'ri tahlilning namunasi — testlar shundan nusxa olib buzadi.
_VALID = {
    "criteria": {
        "task_achievement": {"band": 6.5, "comment_uz": "Vazifa qisman bajarilgan."},
        "coherence_cohesion": {"band": 6.0, "comment_uz": "Bog'lovchilar kam."},
        "lexical_resource": {"band": 6.5, "comment_uz": "Lug'at yetarli."},
        "grammatical_range_accuracy": {"band": 6.0, "comment_uz": "Nisbiy bo'laklar kam."},
    },
    "overall_band": 6.5,
    "strengths_uz": ["Aniq kirish"],
    "improvements_uz": ["Xulosa zaif"],
    "corrected_examples": [
        {
            "original": "People is thinking",
            "improved": "People think",
            "why_uz": "Ko'plikda 'is' ishlatilmaydi.",
        }
    ],
}


def _wrap(payload: dict) -> str:
    """Tahlilni markerlar orasiga o'raydi (model shunday qaytaradi)."""
    return f"Izoh shu yerda.\n{FEEDBACK_OPEN}\n{json.dumps(payload)}\n{FEEDBACK_CLOSE}"


class TestValidateFeedback:
    def test_valid_payload_passes(self) -> None:
        result = writing.validate_feedback(json.loads(json.dumps(_VALID)))
        assert result is not None
        assert result["overall_band"] == 6.5
        assert set(result["criteria"]) == set(writing.CRITERIA_KEYS)

    def test_all_four_criteria_required(self) -> None:
        """Bittasi tushib qolsa — tahlil butunlay rad etiladi."""
        for missing in writing.CRITERIA_KEYS:
            payload = json.loads(json.dumps(_VALID))
            del payload["criteria"][missing]
            assert writing.validate_feedback(payload) is None, missing

    def test_no_criteria_key_is_rejected(self) -> None:
        assert writing.validate_feedback({"overall_band": 7.0}) is None

    def test_non_dict_is_rejected(self) -> None:
        assert writing.validate_feedback([]) is None
        assert writing.validate_feedback("6.5") is None
        assert writing.validate_feedback(None) is None

    def test_band_as_string_is_coerced(self) -> None:
        """Model ba'zan bandni satr sifatida yozadi."""
        payload = json.loads(json.dumps(_VALID))
        payload["criteria"]["task_achievement"]["band"] = "7.5"
        result = writing.validate_feedback(payload)
        assert result is not None
        assert result["criteria"]["task_achievement"]["band"] == 7.5

    def test_out_of_range_band_is_rejected(self) -> None:
        for bad in (0, 10, -1, 99):
            payload = json.loads(json.dumps(_VALID))
            payload["criteria"]["lexical_resource"]["band"] = bad
            assert writing.validate_feedback(payload) is None, bad

    def test_non_numeric_band_is_rejected(self) -> None:
        payload = json.loads(json.dumps(_VALID))
        payload["criteria"]["lexical_resource"]["band"] = "yaxshi"
        assert writing.validate_feedback(payload) is None

    def test_band_snaps_to_half_steps(self) -> None:
        # 6.3 -> 6.5, 6.2 -> 6.0 (IELTS yarim ball qadamlarida baholaydi).
        assert writing._coerce_band(6.3) == 6.5
        assert writing._coerce_band(6.2) == 6.0
        assert writing._coerce_band(7.0) == 7.0

    def test_quarter_bands_round_up_not_to_even(self) -> None:
        """
        IELTS'da .25 va .75 YUQORIGA yaxlitlanadi.

        Tuzoq: Python'ning `round()` i bankir yaxlitlashini ishlatadi —
        `round(6.25 * 2) / 2` 6.0 berardi (noto'g'ri). Shuning uchun
        `_round_half_up` ishlatiladi.
        """
        assert writing._round_half_up(6.25) == 6.5
        assert writing._round_half_up(6.75) == 7.0
        assert writing._round_half_up(6.15) == 6.0
        # Bankir yaxlitlashi bilan farq qilishini ko'rsatamiz.
        assert round(6.25 * 2) / 2 == 6.0  # eski (noto'g'ri) usul

    def test_missing_overall_is_computed_from_mean(self) -> None:
        payload = json.loads(json.dumps(_VALID))
        del payload["overall_band"]
        result = writing.validate_feedback(payload)
        assert result is not None
        # (6.5 + 6.0 + 6.5 + 6.0) / 4 = 6.25 -> eng yaqin yarim ball = 6.5
        assert result["overall_band"] == 6.5

    def test_labels_are_included_for_the_ui(self) -> None:
        """Frontend o'zbekcha nomlarni qattiq yozmasligi kerak."""
        result = writing.validate_feedback(json.loads(json.dumps(_VALID)))
        assert result is not None
        assert result["criteria_labels"]["task_achievement"] == "Vazifani bajarish"

    def test_incomplete_example_is_dropped(self) -> None:
        payload = json.loads(json.dumps(_VALID))
        payload["corrected_examples"] = [
            {"original": "bor", "improved": "yo'q", "why_uz": "sabab"},
            {"original": "faqat asl", "why_uz": "tuzatish yo'q"},
            {"improved": "faqat tuzatish"},
            "satr emas",
        ]
        result = writing.validate_feedback(payload)
        assert result is not None
        assert len(result["corrected_examples"]) == 1

    def test_string_instead_of_list_is_wrapped(self) -> None:
        payload = json.loads(json.dumps(_VALID))
        payload["strengths_uz"] = "Bitta yaxshi jihat"
        result = writing.validate_feedback(payload)
        assert result is not None
        assert result["strengths_uz"] == ["Bitta yaxshi jihat"]

    def test_missing_lists_become_empty(self) -> None:
        payload = json.loads(json.dumps(_VALID))
        del payload["strengths_uz"]
        del payload["improvements_uz"]
        result = writing.validate_feedback(payload)
        assert result is not None
        assert result["strengths_uz"] == []
        assert result["improvements_uz"] == []


class TestExtractFeedback:
    def test_splits_prose_and_payload(self) -> None:
        prose, feedback = writing.extract_feedback(_wrap(_VALID))
        assert prose == "Izoh shu yerda."
        assert feedback is not None
        assert feedback["overall_band"] == 6.5

    def test_no_marker_returns_prose_only(self) -> None:
        prose, feedback = writing.extract_feedback("Faqat izoh, tahlil yo'q.")
        assert prose == "Faqat izoh, tahlil yo'q."
        assert feedback is None

    def test_unclosed_marker_still_parses(self) -> None:
        """Marker yopilmasa ham qolgan qism JSON deb hisoblanadi."""
        raw = f"izoh\n{FEEDBACK_OPEN}\n{json.dumps(_VALID)}"
        prose, feedback = writing.extract_feedback(raw)
        assert prose == "izoh"
        assert feedback is not None

    def test_broken_json_keeps_prose(self) -> None:
        """Tahlil o'qilmasa ham izoh YO'QOLMAYDI (kontent tamoyili)."""
        raw = f"Muhim izoh.\n{FEEDBACK_OPEN}\n{{buzuq json\n{FEEDBACK_CLOSE}"
        prose, feedback = writing.extract_feedback(raw)
        assert prose == "Muhim izoh."
        assert feedback is None

    def test_trailing_comma_is_repaired(self) -> None:
        """`_repair_json` ortiqcha vergulni tuzatadi."""
        payload = json.dumps(_VALID)
        broken = payload[:-1] + ",}"  # oxirgi `}` dan oldin vergul
        raw = f"izoh\n{FEEDBACK_OPEN}\n{broken}\n{FEEDBACK_CLOSE}"
        _, feedback = writing.extract_feedback(raw)
        assert feedback is not None

    def test_text_after_close_marker_is_kept(self) -> None:
        raw = (
            f"oldin\n{FEEDBACK_OPEN}\n{json.dumps(_VALID)}\n"
            f"{FEEDBACK_CLOSE}\nkeyin"
        )
        prose, _ = writing.extract_feedback(raw)
        assert "oldin" in prose
        assert "keyin" in prose


class TestPrompts:
    def test_min_words_matches_ielts_rules(self) -> None:
        assert writing.min_words_for("task1") == 150
        assert writing.min_words_for("task2") == 250

    def test_contract_uses_the_real_markers(self) -> None:
        """Promptdagi marker haqiqiy marker bilan bir xil bo'lishi shart."""
        contract = writing.band_contract()
        assert FEEDBACK_OPEN in contract
        assert FEEDBACK_CLOSE in contract

    def test_contract_names_all_four_criteria(self) -> None:
        contract = writing.band_contract()
        for key in writing.CRITERIA_KEYS:
            assert key in contract, key

    def test_feedback_prompt_includes_essay_and_word_count(self) -> None:
        _, user = writing.build_feedback_prompt(
            prompt="Some people think...",
            body="This is my essay about a topic.",
            task_type="task2",
            target_band=7.0,
        )
        assert "This is my essay about a topic." in user
        assert "Actual word count: 7" in user
        assert "7.0" in user

    def test_task1_uses_task_achievement_wording(self) -> None:
        """Task 2 -> "Task Response", Task 1 -> "Task Achievement"."""
        _, user = writing.build_feedback_prompt(
            prompt="p", body="b", task_type="task1", target_band=None
        )
        assert "Task 1 (Academic)" in user
        assert "Task Achievement" in user

    def test_task2_uses_task_response_wording(self) -> None:
        _, user = writing.build_feedback_prompt(
            prompt="p", body="b", task_type="task2", target_band=None
        )
        assert "Task 2" in user
        assert "Task Response" in user

    def test_task_prompt_mentions_min_words(self) -> None:
        for task_type, expected in (("task1", 150), ("task2", 250)):
            _, user = writing.build_task_prompt(task_type=task_type, difficulty="B2")
            assert str(expected) in user, task_type

    def test_task_prompt_includes_optional_topic(self) -> None:
        _, user = writing.build_task_prompt(
            task_type="task2", difficulty="B2", topic="urbanisation"
        )
        assert "urbanisation" in user


class TestCriteriaColumns:
    """
    Mezon kaliti <-> `writing_submissions` ustuni mosligi.

    Bu moslik `services/writing.CRITERIA_COLUMNS` da yagona manba bo'lib
    turadi (`routers/writing.py` ham shundan foydalanadi). Agar u
    `models.py` dagi ustunlardan ajralib ketsa, bandlar JIMGINA
    saqlanmay qolardi — xato ham chiqmasdi, shunchaki tarixda mezonlar
    yo'q bo'lardi. Shuning uchun bu yerda haqiqiy jadval ustunlariga
    solishtiramiz.
    """

    def test_every_criterion_has_a_column(self) -> None:
        assert set(writing.CRITERIA_COLUMNS) == set(writing.CRITERIA_KEYS)

    def test_columns_actually_exist_on_the_table(self) -> None:
        from models import WritingSubmission

        columns = {c.name for c in WritingSubmission.__table__.columns}
        for key, column in writing.CRITERIA_COLUMNS.items():
            assert column in columns, f"{key} -> {column} ustuni models.py da yo'q"

    def test_columns_are_distinct(self) -> None:
        """Ikki mezon bitta ustunga yozilib qolmasin."""
        mapped = list(writing.CRITERIA_COLUMNS.values())
        assert len(mapped) == len(set(mapped))

    def test_criterion_labels_cover_the_columns(self) -> None:
        """Frontend jadval sarlavhalarini shu yerdan oladi."""
        assert set(writing.criteria_labels()) == set(writing.CRITERIA_COLUMNS)
