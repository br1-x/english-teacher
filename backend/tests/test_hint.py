"""
Interaktiv yordam ("hint") mantiqi — `services.coaching`.

Eng muhim testlar — `TestAnswerNeverLeaks` sinfidagilar: javob kaliti
promptga tushmasligi shart. Bu shunchaki yaxshi amaliyot emas, balki
funksiyaning MAZMUNI: javobni aytib qo'yadigan "yordam" yordam emas.

Bu testlar sof mantiqni qamraydi — Ollama chaqirilmaydi.
"""

from __future__ import annotations

from services.coaching import (
    build_hint_prompt,
    strip_answer_key,
    strip_test_answer_keys,
)

SECRET = "SUPER_SECRET_ANSWER_XYZ"


# =============================================================================
#  strip_answer_key
# =============================================================================


class TestStripAnswerKey:
    """Javob kaliti va uni oshkor qiluvchi maydonlar olib tashlanishi kerak."""

    def test_removes_answer(self) -> None:
        q = {
            "id": 1,
            "kind": "multiple_choice",
            "prompt": "Savol?",
            "options": ["a", "b"],
            "answer": "a",
        }
        out = strip_answer_key(q)
        assert "answer" not in out
        assert out["prompt"] == "Savol?"

    def test_removes_explanation(self) -> None:
        # `explanation` ko'pincha javobni aytib qo'yadi.
        out = strip_answer_key({"id": 1, "answer": "a", "explanation": "chunki a"})
        assert "explanation" not in out

    def test_removes_transcript(self) -> None:
        # Listening uchun transkript — bu butun javob kaliti.
        out = strip_answer_key({"id": 1, "answer": "x", "transcript": "to'liq matn"})
        assert "transcript" not in out

    def test_does_not_mutate_original(self) -> None:
        # Asl lug'at saqlanib qolishi shart — chaqiruvchi uni bazaga
        # yozishi mumkin.
        q = {"id": 1, "answer": "a"}
        strip_answer_key(q)
        assert q["answer"] == "a"

    def test_keeps_visible_fields(self) -> None:
        q = {
            "id": 1,
            "options": ["a", "b"],
            "items": ["i1"],
            "targets": ["t1"],
            "answer": {"i1": "t1"},
        }
        out = strip_answer_key(q)
        assert out["options"] == ["a", "b"]
        assert out["items"] == ["i1"]
        assert out["targets"] == ["t1"]
        assert "answer" not in out

    def test_non_dict_is_safe(self) -> None:
        assert strip_answer_key(None) == {}  # type: ignore[arg-type]


# =============================================================================
#  strip_test_answer_keys
# =============================================================================


class TestStripTestAnswerKeys:
    """Butun test yuklamasi uchun — barcha savollar tozalanadi."""

    def test_strips_every_question(self) -> None:
        payload = {
            "type": "quiz",
            "questions": [
                {"id": 1, "prompt": "a?", "answer": "x"},
                {"id": 2, "prompt": "b?", "answer": "y"},
            ],
        }
        out = strip_test_answer_keys(payload)
        assert out is not None
        assert all("answer" not in q for q in out["questions"])

    def test_keeps_prompts(self) -> None:
        payload = {"questions": [{"id": 1, "prompt": "Saqlanadi", "answer": "x"}]}
        out = strip_test_answer_keys(payload)
        assert out is not None
        assert out["questions"][0]["prompt"] == "Saqlanadi"

    def test_none_is_safe(self) -> None:
        assert strip_test_answer_keys(None) is None

    def test_payload_without_questions(self) -> None:
        out = strip_test_answer_keys({"type": "quiz", "answer": SECRET})
        assert out == {"type": "quiz"}


# =============================================================================
#  Eng muhim: javob promptga tushmasligi
# =============================================================================


class TestAnswerNeverLeaks:
    """Javob kaliti prompt matnida UMUMAN uchramasligi kerak."""

    def test_answer_absent_from_both_prompts(self) -> None:
        question = strip_answer_key(
            {
                "id": 1,
                "kind": "fill_blank",
                "prompt": "Fransiyaning poytaxti ___.",
                "answer": SECRET,
                "explanation": f"chunki {SECRET}",
            }
        )
        system, user = build_hint_prompt(
            mode="reading", question=question, passage="Parij Fransiyaning poytaxti."
        )
        assert SECRET not in system
        assert SECRET not in user

    def test_transcript_absent_for_listening(self) -> None:
        question = strip_answer_key(
            {"id": 1, "kind": "fill_blank", "prompt": "___ da uchrashamiz.", "transcript": SECRET}
        )
        system, user = build_hint_prompt(
            mode="listening", question=question, section=3
        )
        assert SECRET not in system
        assert SECRET not in user


# =============================================================================
#  Prompt qurilishi
# =============================================================================


class TestBuildHintPrompt:
    def test_mode_selects_the_right_rules(self) -> None:
        reading_system, _ = build_hint_prompt(mode="reading", question={})
        listening_system, _ = build_hint_prompt(
            mode="listening", question={"kind": "fill_blank"}, section=3
        )
        assert "READING" in reading_system
        assert "LISTENING" in listening_system
        assert "READING" not in listening_system

    def test_options_rendered_with_letters(self) -> None:
        _, user = build_hint_prompt(
            mode="reading",
            question={"kind": "multiple_choice", "prompt": "Q", "options": ["alpha", "beta"]},
        )
        assert "A) alpha" in user
        assert "B) beta" in user

    def test_user_answer_included_when_present(self) -> None:
        _, user = build_hint_prompt(mode="reading", question={}, user_answer="beta")
        assert "beta" in user

    def test_user_answer_placeholder_when_absent(self) -> None:
        _, user = build_hint_prompt(mode="reading", question={}, user_answer=None)
        assert "HALI JAVOB TANLAMAGAN" in user

    def test_target_band_included(self) -> None:
        _, user = build_hint_prompt(mode="reading", question={}, target_band=7.5)
        assert "7.5" in user

    def test_passage_included_for_reading(self) -> None:
        _, user = build_hint_prompt(
            mode="reading", question={}, passage="MATN_MATNI_BU_YERDA"
        )
        assert "MATN_MATNI_BU_YERDA" in user

    def test_listening_has_no_passage_by_default(self) -> None:
        _, user = build_hint_prompt(mode="listening", question={}, section=2)
        assert "SECTION: 2" in user

    def test_stage_pre_adds_strategy_note(self) -> None:
        _, user = build_hint_prompt(mode="listening", question={}, stage="pre")
        assert "HALI Boshlanmagan" in user

    def test_extra_note_included(self) -> None:
        _, user = build_hint_prompt(
            mode="reading", question={}, extra_note="3-paragrafni tushunmadim"
        )
        assert "3-paragrafni tushunmadim" in user
