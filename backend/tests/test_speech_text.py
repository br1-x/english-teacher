"""
Ovozli suhbat uchun matn tayyorlash (`services.speech_text`).

Bu testlar SOF MANTIQNI qamraydi — hech qanday servis kerak emas:
Whisper, Ollama va TTS chaqirilmaydi. Shu sababli butun to'plam bir
sekunddan kamroq vaqtda ishlaydi.

WebSocket protokolining o'zi (hodisalar tartibi, barge-in) bu yerda
tekshirilmaydi — u ishlab turgan stack talab qiladi (qo'lda:
`/docs` + brauzer konsoli yoki skript mijoz).
"""

from __future__ import annotations

from services.speech_text import SentenceBuffer, guess_language, strip_for_speech

# =============================================================================
#  strip_for_speech — Markdown va [[TEST]] tozalash
# =============================================================================


class TestStripForSpeech:
    """TTS hech qachon Markdown belgilarini o'qimasligi kerak."""

    def test_removes_bold_and_italic_markers(self) -> None:
        assert strip_for_speech("Bu **juda** muhim.") == "Bu juda muhim."
        assert strip_for_speech("Bu *muhim*.") == "Bu muhim."
        assert strip_for_speech("Bu __muhim__.") == "Bu muhim."

    def test_keeps_link_text_drops_url(self) -> None:
        out = strip_for_speech("Qarang [BBC](https://bbc.com) sayti.")
        assert out == "Qarang BBC sayti."
        assert "https" not in out

    def test_unwraps_inline_code(self) -> None:
        assert strip_for_speech("`Present Perfect` zamonidir.") == (
            "Present Perfect zamonidir."
        )

    def test_drops_fenced_code_block(self) -> None:
        out = strip_for_speech("Misol:\n```python\nprint(1)\n```\nTayyor.")
        assert "print" not in out
        assert "Tayyor." in out

    def test_drops_test_block(self) -> None:
        # Oddiy holat: blok yopilgan.
        out = strip_for_speech('Mana test.\n[[TEST]]{"type":"quiz"}[[/TEST]]\nTayyor.')
        assert "quiz" not in out
        assert "[[" not in out
        assert "Mana test." in out

    def test_drops_unclosed_test_block(self) -> None:
        # JSON buzuq bo'lsa blok yopilmaydi va xom matn prose sifatida
        # keladi — ovozda JSON o'qilib ketmasligi shart.
        out = strip_for_speech('Savol.\n[[TEST]]{"broken": ')
        assert "broken" not in out
        assert "Savol." in out

    def test_strips_headings_quotes_and_bullets(self) -> None:
        out = strip_for_speech("## Sarlavha\n- birinchi\n- ikkinchi\n> iqtibos")
        assert "#" not in out
        assert ">" not in out
        assert out.splitlines() == ["Sarlavha", "birinchi", "ikkinchi", "iqtibos"]

    def test_collapses_repeated_spaces(self) -> None:
        assert strip_for_speech("Ko'p    bo'shliq.") == "Ko'p bo'shliq."

    def test_empty_input_is_safe(self) -> None:
        assert strip_for_speech("") == ""
        assert strip_for_speech("   \n  ") == ""


# =============================================================================
#  SentenceBuffer — oqimni gaplarga bo'lish
# =============================================================================


class TestSentenceBuffer:
    """Gap tayyor bo'lishi bilan chiqarilishi, chala gap esa kutilishi kerak."""

    def test_splits_complete_sentence(self) -> None:
        buf = SentenceBuffer(min_chars=1)
        assert buf.feed("Salom, dunyo. Keyingi") == ["Salom, dunyo."]

    def test_waits_when_no_boundary_yet(self) -> None:
        buf = SentenceBuffer(min_chars=1)
        assert buf.feed("Salom, dunyo") == []

    def test_waits_when_boundary_is_last_char(self) -> None:
        # Nuqta keldi, lekin keyingi gap boshlanishi hali yo'q — kutamiz.
        buf = SentenceBuffer(min_chars=1)
        assert buf.feed("Salom.") == []

    def test_flush_emits_remainder(self) -> None:
        buf = SentenceBuffer(min_chars=1)
        assert buf.feed("Salom.") == []
        assert buf.flush() == ["Salom."]

    def test_flush_is_idempotent_when_empty(self) -> None:
        buf = SentenceBuffer(min_chars=1)
        buf.feed("Salom.")
        buf.flush()
        assert buf.flush() == []

    def test_does_not_split_decimal_number(self) -> None:
        buf = SentenceBuffer(min_chars=1)
        assert buf.feed("Pi soni 3.14 ga teng. Keyingisi") == ["Pi soni 3.14 ga teng."]

    def test_does_not_split_abbreviation(self) -> None:
        # "e.g." — qisqartma, gap oxiri emas.
        buf = SentenceBuffer(min_chars=1)
        assert buf.feed("Masalan e.g. shunday. Keyingisi") == ["Masalan e.g. shunday."]

    def test_merges_short_fragment_into_next(self) -> None:
        # "Ha." juda qisqa — alohida sintez qilish samarasiz.
        buf = SentenceBuffer(min_chars=12)
        out = buf.feed("Ha. Albatta, shunday qilamiz. Keyingisi")
        assert out == ["Ha. Albatta, shunday qilamiz."]

    def test_boundary_split_across_deltas(self) -> None:
        # Oqim bo'laklari gap chegarasini o'rtasidan kesib o'tishi mumkin.
        buf = SentenceBuffer(min_chars=1)
        assert buf.feed("Birinchi gap") == []
        assert buf.feed(". Ikkinchi") == ["Birinchi gap."]
        assert buf.feed(" gap. Uchinchi") == ["Ikkinchi gap."]

    def test_multiple_sentences_in_one_delta(self) -> None:
        buf = SentenceBuffer(min_chars=1)
        assert buf.feed("Birinchi. Ikkinchi. Uchinchi") == ["Birinchi.", "Ikkinchi."]

    def test_newline_acts_as_boundary(self) -> None:
        buf = SentenceBuffer(min_chars=1)
        assert buf.feed("Birinchi qator.\nIkkinchi qator.") == ["Birinchi qator."]

    def test_force_split_when_no_punctuation(self) -> None:
        # Tinish belgisisiz uzun matn — kutib qolmaslik uchun bo'linadi.
        buf = SentenceBuffer(min_chars=1, max_chars=40)
        out = buf.feed("soz " * 30)
        assert len(out) >= 2
        assert all(len(chunk) <= 40 for chunk in out)

    def test_question_and_exclamation_marks_split(self) -> None:
        buf = SentenceBuffer(min_chars=1)
        assert buf.feed("Nima? Yaxshi! Keyingisi") == ["Nima?", "Yaxshi!"]


# =============================================================================
#  guess_language — TTS ovozi uchun
# =============================================================================


class TestGuessLanguage:
    """Repetitor o'zbekcha tushuntiradi, misollari inglizcha — ovoz
    gap-darajasida tanlanishi kerak."""

    def test_uzbek_apostrophe_word(self) -> None:
        assert guess_language("Bu so'z to'g'ri ishlatilgan.") == "uz"

    def test_uzbek_detected_by_common_word(self) -> None:
        assert guess_language("Kerak emas.") == "uz"

    def test_english_example_sentence(self) -> None:
        assert guess_language("I have been living here for five years.") == "en"

    def test_english_with_ambiguous_words(self) -> None:
        # "ham" va "gap" ingliz tilida ham bor — ular o'zbekcha
        # so'zlar ro'yxatiga ATAYLAB kiritilmagan.
        assert guess_language("The ham is in the gap.") == "en"

    def test_empty_is_english(self) -> None:
        assert guess_language("") == "en"
