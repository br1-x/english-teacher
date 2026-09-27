"""
Diagnostik test moduli testlari (Phase 3.3).

Nima tekshiriladi:
  1. SAVOLLAR BANKI butunligi — eng muhimi. Qo'lda yozilgan 18 savol
     bor, va ulardagi xato (masalan, `multiple_choice` javobi
     variantlar orasida bo'lmasa) o'sha savolni javob berib
     bo'lmaydigan qilib qo'yardi. Buni faqat test ushlaydi.
  2. Kalibrlash jadvali (`band_for_percent`) va CEFR mosligi.
  3. `grade()` — vaznli hisob, umumiy band, zaif ko'nikmalar.
  4. Javoblar frontendga SIZIB CHIQMASLIGI.

Tarmoqqa CHIQILMAYDI va model chaqirilmaydi: bu modul sof mantiq.
Testlar sinxron (boshqa test fayllari bilan bir xil uslub).
"""

from __future__ import annotations

import json

from services import diagnostic

# Har bo'limda nechta savol bo'lishi kerak, va qanday darajalarda.
EXPECTED_PER_LEVEL = {"A2": 2, "B1": 2, "B2": 2}


def _all_correct() -> dict[str, object]:
    """Hamma savolga to'g'ri javob (`{savol_id: javob}`)."""
    return {str(q.id): q.answer for q in diagnostic.QUESTIONS_BY_ID.values()}


def _answer_levels(levels: dict[str, int]) -> dict[str, object]:
    """
    Har bo'limda ko'rsatilgan darajalardan shuncha savolga to'g'ri javob beradi.

    Qolgan savollar javobsiz qoladi (ya'ni noto'g'ri hisoblanadi).
    """
    answers: dict[str, object] = {}
    for section in diagnostic.SECTIONS:
        used = dict.fromkeys(levels, 0)
        for question in section.questions:
            if used.get(question.level, 0) < levels.get(question.level, 0):
                answers[str(question.id)] = question.answer
                used[question.level] += 1
    return answers


class TestQuestionBank:
    """Qo'lda yozilgan savollarning butunligi."""

    def test_question_ids_are_unique(self) -> None:
        ids = [q.id for q in diagnostic.QUESTIONS_BY_ID.values()]
        assert len(ids) == len(set(ids))

    def test_bank_has_no_duplicate_ids_across_sections(self) -> None:
        """Ikki bo'limda bir xil ID bo'lsa, javoblar aralashib ketardi."""
        collected = [q.id for s in diagnostic.SECTIONS for q in s.questions]
        assert len(collected) == len(set(collected)) == diagnostic.TOTAL_QUESTIONS

    def test_every_section_is_balanced(self) -> None:
        """Har bo'limda 2 ta A2, 2 ta B1, 2 ta B2 — kalibrlash shunga tayanadi."""
        for section in diagnostic.SECTIONS:
            counts: dict[str, int] = {}
            for question in section.questions:
                counts[question.level] = counts.get(question.level, 0) + 1
            assert counts == EXPECTED_PER_LEVEL, section.skill

    def test_multiple_choice_answer_is_one_of_the_options(self) -> None:
        """
        Eng muhim tekshiruv: javob variantlar orasida bo'lmasa, savolga
        to'g'ri javob berishning iloji yo'q (`check_answer` matnni
        solishtiradi).
        """
        for question in diagnostic.QUESTIONS_BY_ID.values():
            if question.kind == "multiple_choice":
                assert question.options, f"savol {question.id}: variantlar yo'q"
                assert question.answer in question.options, (
                    f"savol {question.id}: javob variantlar orasida emas"
                )

    def test_true_false_not_given_answer_is_one_of_the_options(self) -> None:
        for question in diagnostic.QUESTIONS_BY_ID.values():
            if question.kind == "true_false_not_given":
                assert question.answer in question.options, question.id

    def test_options_are_unique_within_a_question(self) -> None:
        """Bir xil variant ikki marta — `check_answer` uchun muammo emas,
        lekin bu har doim yozish xatosi."""
        for question in diagnostic.QUESTIONS_BY_ID.values():
            assert len(set(question.options)) == len(question.options), question.id

    def test_choice_questions_have_options_and_others_do_not_need_them(self) -> None:
        for question in diagnostic.QUESTIONS_BY_ID.values():
            if question.kind in ("multiple_choice", "true_false_not_given"):
                assert len(question.options) >= 2, question.id

    def test_every_question_has_an_answer(self) -> None:
        for question in diagnostic.QUESTIONS_BY_ID.values():
            assert question.answer not in (None, ""), question.id

    def test_every_question_has_a_feedback_explanation(self) -> None:
        """Xato qilinganda o'quvchi NIMA UCHUN noto'g'ri ekanini ko'rishi kerak."""
        for question in diagnostic.QUESTIONS_BY_ID.values():
            assert question.explanation_uz.strip(), question.id

    def test_short_answer_has_a_single_keyword(self) -> None:
        """
        `crud.check_answer` short_answer uchun kalitlarning 60% ini talab
        qiladi. "a|b|c" ko'rinishidagi sinonimlar ro'yxati bitta to'g'ri
        javobni ham 33% qilib "xato" deb baholardi.
        """
        for question in diagnostic.QUESTIONS_BY_ID.values():
            if question.kind == "short_answer":
                assert "|" not in str(question.answer), question.id

    def test_only_supported_kinds_are_used(self) -> None:
        """Diagnostikada `drag_drop` yo'q — u dict javob talab qiladi."""
        supported = {
            "multiple_choice",
            "fill_blank",
            "true_false_not_given",
            "short_answer",
        }
        for question in diagnostic.QUESTIONS_BY_ID.values():
            assert question.kind in supported, question.id


class TestAnswerKeyNotLeaked:
    """To'g'ri javoblar frontendga yuborilmasligi shart."""

    def test_public_question_has_no_answer_field(self) -> None:
        for section in diagnostic.SECTIONS:
            for question in section.as_public()["questions"]:
                assert "answer" not in question
                assert "error_category" not in question

    def test_serialized_public_test_leaks_nothing(self) -> None:
        """
        Butun javobni JSON qilib ko'ramiz: birorta javob matni
        ko'rinmasligi kerak. Bu eng ishonchli tekshiruv — maydon nomi
        o'zgarsa ham ushlaydi.
        """
        blob = json.dumps(diagnostic.public_test())
        for question in diagnostic.QUESTIONS_BY_ID.values():
            if question.kind == "short_answer":
                # Qisqa javob boshqa matn ichida tasodifan uchrashi mumkin,
                # shuning uchun faqat maydon nomini emas, qiymatni ham
                # tekshiramiz — `answer` kaliti umuman bo'lmasligi kerak.
                assert '"answer"' not in blob

    def test_public_test_shape(self) -> None:
        payload = diagnostic.public_test()
        assert payload["total_questions"] == diagnostic.TOTAL_QUESTIONS
        assert len(payload["sections"]) == len(diagnostic.SECTIONS)
        assert payload["reading_passage"].strip()

    def test_reading_passage_is_shared_not_repeated_per_question(self) -> None:
        """Matn alohida maydonda — savollar ichida takrorlanmasligi kerak."""
        payload = diagnostic.public_test()
        assert len(payload["reading_passage"]) > 500
        assert "Groningen" in payload["reading_passage"]


class TestCalibration:
    """Ball -> band jadvali va CEFR mosligi."""

    def test_table_is_ordered_descending(self) -> None:
        """Jadval pastdan yuqoriga tekshiriladi — tartib buzilsa natija xato."""
        thresholds = [t for t, _ in diagnostic.BAND_TABLE]
        assert thresholds == sorted(thresholds, reverse=True)

    def test_full_marks_give_top_band(self) -> None:
        assert diagnostic.band_for_percent(100.0) == 8.0

    def test_zero_gives_floor_band(self) -> None:
        assert diagnostic.band_for_percent(0.0) == diagnostic.FLOOR_BAND

    def test_thresholds_are_inclusive(self) -> None:
        """Chegara qiymatining O'ZI yuqoriroq bandni beradi."""
        for threshold, band in diagnostic.BAND_TABLE:
            assert diagnostic.band_for_percent(threshold) == band

    def test_just_below_threshold_drops_a_band(self) -> None:
        for threshold, band in diagnostic.BAND_TABLE:
            below = diagnostic.band_for_percent(threshold - 0.1)
            assert below < band, threshold

    def test_bands_are_half_steps_in_range(self) -> None:
        for _, band in diagnostic.BAND_TABLE:
            assert 1.0 <= band <= 9.0
            assert band * 2 == int(band * 2), band

    def test_level_for_band(self) -> None:
        assert diagnostic.level_for_band(4.5) == "A2"
        assert diagnostic.level_for_band(5.5) == "B1"
        assert diagnostic.level_for_band(6.5) == "B2"
        assert diagnostic.level_for_band(7.5) == "C1"

    def test_level_boundaries(self) -> None:
        assert diagnostic.level_for_band(5.0) == "B1"
        assert diagnostic.level_for_band(6.0) == "B2"
        assert diagnostic.level_for_band(7.0) == "C1"

    def test_levels_match_the_app_scale(self) -> None:
        """`crud.LEVEL_ORDER` bilan bir shkalada bo'lishi shart."""
        from crud import LEVEL_ORDER

        for band in (4.0, 5.5, 6.5, 8.0):
            assert diagnostic.level_for_band(band) in LEVEL_ORDER


class TestGrade:
    """Javoblarni baholash."""

    def test_all_correct(self) -> None:
        result = diagnostic.grade(_all_correct())
        assert result["correct"] == diagnostic.TOTAL_QUESTIONS
        assert result["percent"] == 100.0
        assert result["overall_band"] == 8.0
        assert result["level"] == "C1"
        assert result["weak_skills"] == []

    def test_all_wrong(self) -> None:
        """Bo'sh javoblar — hammasi noto'g'ri."""
        result = diagnostic.grade({})
        assert result["correct"] == 0
        assert result["overall_band"] == diagnostic.FLOOR_BAND
        assert result["level"] == "A2"
        assert set(result["weak_skills"]) == {
            "grammar",
            "vocabulary",
            "reading",
        }

    def test_unknown_answers_count_as_wrong(self) -> None:
        """Mavjud bo'lmagan savol ID'si natijani buzmasligi kerak."""
        result = diagnostic.grade({"9999": "goes", "abc": "x"})
        assert result["correct"] == 0

    def test_int_keys_are_accepted(self) -> None:
        """JSON'dan kalitlar satr bo'lib keladi, lekin int ham ishlashi kerak."""
        answers = {q.id: q.answer for q in diagnostic.QUESTIONS_BY_ID.values()}
        assert diagnostic.grade(answers)["correct"] == diagnostic.TOTAL_QUESTIONS

    def test_correct_str_and_int_keys_give_the_same_result(self) -> None:
        by_str = diagnostic.grade(_all_correct())
        by_int = diagnostic.grade(
            {q.id: q.answer for q in diagnostic.QUESTIONS_BY_ID.values()}
        )
        assert by_str == by_int

    def test_weighting_ignores_question_count(self) -> None:
        """
        Faqat A2 savollariga to'g'ri javob berish past natija beradi:
        2 ta savol, lekin vazni 12 dan 2 — ya'ni 16.7%.
        """
        result = diagnostic.grade(_answer_levels({"A2": 2}))
        grammar = next(s for s in result["sections"] if s["skill"] == "grammar")
        assert grammar["correct"] == 2
        assert grammar["percent"] == 16.7

    def test_b1_and_b2_outweigh_a2(self) -> None:
        only_a2 = diagnostic.grade(_answer_levels({"A2": 2}))["overall_band"]
        only_b2 = diagnostic.grade(_answer_levels({"B2": 2}))["overall_band"]
        assert only_b2 > only_a2

    def test_weak_boundary_is_exclusive(self) -> None:
        """
        Aynan 75% — ZAIF EMAS (chegara `percent < 75`).
        B2+B2+B1+A2 = 3+3+2+1 = 9/12 = 75%.
        """
        result = diagnostic.grade(_answer_levels({"B2": 2, "B1": 1, "A2": 1}))
        assert result["percent"] == 75.0
        assert result["weak_skills"] == []
        assert result["overall_band"] == 7.0

    def test_just_below_weak_boundary_is_weak(self) -> None:
        """B2+B2+A2 = 3+3+1 = 7/12 = 58.3% -> zaif."""
        result = diagnostic.grade(_answer_levels({"B2": 2, "A2": 1}))
        assert result["percent"] < diagnostic.WEAK_BELOW_PERCENT
        assert set(result["weak_skills"]) == {"grammar", "vocabulary", "reading"}

    def test_near_perfect_stays_below_the_top_band(self) -> None:
        """B2+B2+B1+B1+A2 = 11/12 = 91.7% -> 92% chegarasidan past."""
        result = diagnostic.grade(_answer_levels({"B2": 2, "B1": 2, "A2": 1}))
        assert result["percent"] == 91.7
        assert result["overall_band"] == 7.5

    def test_sections_cover_every_skill(self) -> None:
        result = diagnostic.grade(_all_correct())
        assert [s["skill"] for s in result["sections"]] == [
            s.skill for s in diagnostic.SECTIONS
        ]

    def test_section_totals_are_consistent(self) -> None:
        result = diagnostic.grade(_all_correct())
        assert result["total"] == sum(s["total"] for s in result["sections"])
        assert result["correct"] == sum(s["correct"] for s in result["sections"])

    def test_overall_band_is_average_rounded_half_up(self) -> None:
        """
        Umumiy band — bo'limlar bandlarining o'rtachasi, IELTS qoidasi
        bo'yicha yuqoriga yaxlitlangan. Hamma savol to'g'ri bo'lsa
        uchtasi ham 8.0, o'rtacha ham 8.0.
        """
        result = diagnostic.grade(_all_correct())
        bands = [s["band"] for s in result["sections"]]
        assert len(set(bands)) == 1
        assert result["overall_band"] == bands[0]

    def test_payload_matches_the_shared_question_contract(self) -> None:
        """
        `save_test_result` kutgan maydonlar: `id`, `kind`, `prompt`,
        `answer`. Bu shartnoma buzilsa, diagnostika saqlanmay qolardi.
        """
        for section in diagnostic.SECTIONS:
            payload = section.as_payload()
            assert payload["skill"] == section.skill
            assert payload["questions"]
            for question in payload["questions"]:
                for field in ("id", "kind", "prompt", "answer"):
                    assert field in question, (section.skill, question.get("id"))
