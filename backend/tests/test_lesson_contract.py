"""
Dars bloki (`[[LESSON]]`) shartnomasi — Phase 4 ning "Dars o'tadigan joy"i.

Bu yerda uch qatlam sinaladi:

  1. `MarkerStreamParser` — bir nechta marker juftligini bir oqimda
     ajratadi (matn / test / dars), bo'linib qolgan markerni ham
  2. `parse_lesson_json` — modelning "sloppy" dars chiqishini
     normallashtiradi
  3. `extract_lesson_payload` — oqimsiz yo'l (kuruch/simple callers)

Eng nozik joyi — `[[TEST]]` va `[[LESSON]]` bir javobda kelganda
tartibning saqlanishi va biri ikkinchisining ichiga tushib qolmasligi.
"""

from __future__ import annotations

import json
from typing import Any

from prompts import (
    CHAT_MARKERS,
    LESSON_CLOSE,
    LESSON_OPEN,
    LESSON_MARKERS,
    QUIZ_CLOSE,
    QUIZ_OPEN,
    MarkerStreamParser,
    TestStreamParser,
    extract_lesson_payload,
    parse_lesson_json,
)

# ---------------------------------------------------------------------------
#  Yordamchilar
# ---------------------------------------------------------------------------


def lesson_data() -> dict[str, Any]:
    """Yaroqli dars JSON'i (markersiz)."""
    return {
        "type": "lesson",
        "topic": "Relative clauses",
        "skill": "grammar",
        "hook_uz": "Nega 'who' kerak?",
        "rule_uz": "who — odam, which — narsa.",
        "examples": [
            {"en": "The man who lives here is a doctor.", "uz": "Bu yerda yashovchi odam shifokor."}
        ],
        "recall": {
            "title": "Tekshirib ko'ramiz",
            "questions": [
                {
                    "id": 1,
                    "kind": "multiple_choice",
                    "prompt": "This is the city ___ I was born.",
                    "options": ["which", "where", "who"],
                    "answer": "where",
                }
            ],
        },
        "mnemonic_uz": "who — odam.",
        "pitfall_uz": "Bog'lovchini tushirib qoldiradi.",
    }


def quiz_data() -> dict[str, Any]:
    """Yaroqli test JSON'i (markersiz)."""
    return {
        "type": "quiz",
        "title": "Quick check",
        "skill": "grammar",
        "questions": [
            {
                "id": 1,
                "kind": "multiple_choice",
                "prompt": "She ___ here since 2019.",
                "options": ["lives", "has lived", "lived"],
                "answer": "has lived",
            }
        ],
    }


def wrapped(body: dict[str, Any]) -> str:
    """Dars JSON'ini markerlar orasiga o'raydi."""
    return f"{LESSON_OPEN}{json.dumps(body, ensure_ascii=False)}{LESSON_CLOSE}"


def collect(parser: MarkerStreamParser, chunks: list[str]) -> list[tuple[str, str]]:
    """Bo'laklarni parserdan o'tkazib, barcha hodisalarni yig'adi."""
    events: list[tuple[str, str]] = []
    for chunk in chunks:
        events.extend(parser.feed(chunk))
    events.extend(parser.flush())
    return events


def types_of(events: list[tuple[str, str]]) -> list[str]:
    return [kind for kind, _ in events]


# =============================================================================
#  parse_lesson_json — normallashtirish
# =============================================================================


def test_valid_lesson_round_trips() -> None:
    data = parse_lesson_json(json.dumps(lesson_data(), ensure_ascii=False))

    assert data is not None
    assert data["topic"] == "Relative clauses"
    assert data["type"] == "lesson"
    assert len(data["examples"]) == 1
    assert len(data["recall"]["questions"]) == 1


def test_lesson_without_rule_is_rejected() -> None:
    """
    `rule_uz` — darsning yuragi. Usiz qolgan maydonlar (misollar,
    mnemonika) tushunarsiz bo'lib qoladi, shuning uchun blok
    ko'rsatilmaydi va matn sifatida qaytadi.
    """
    broken = lesson_data()
    del broken["rule_uz"]

    assert parse_lesson_json(json.dumps(broken)) is None


def test_lesson_accepts_alternative_field_names() -> None:
    """
    Model `rule_uz` o'rniga `explanation_uz`, `topic` o'rniga `title`
    yozishi odatiy hol — bularni tuzatamiz, aks holda dars yo'qolardi.
    """
    data = parse_lesson_json(
        json.dumps(
            {
                "title": "Articles",
                "explanation_uz": "a/an — noaniq, the — aniq.",
                "misollar": ["I saw a cat."],
            }
        )
    )

    assert data is not None
    assert data["topic"] == "Articles"
    assert data["rule_uz"] == "a/an — noaniq, the — aniq."


def test_lesson_examples_are_normalized() -> None:
    """
    Misollar ikki xil keladi: lug'at yoki oddiy satr. Ikkalasi ham
    bitta shaklga keltirilishi kerak, aks holda frontend ikkita
    renderer yozishga majbur bo'lardi.
    """
    data = parse_lesson_json(
        json.dumps(
            {
                "rule_uz": "Rule",
                "examples": ["Plain sentence.", {"en": "A dict one.", "uz": "Tarjima"}],
            }
        )
    )

    assert data is not None
    assert data["examples"] == [
        {"en": "Plain sentence.", "uz": ""},
        {"en": "A dict one.", "uz": "Tarjima"},
    ]


def test_lesson_without_recall_still_survives() -> None:
    """
    `recall` bo'lmasa dars YO'QOLMAYDI — faqat eslab qolish bo'limisiz
    ko'rsatiladi. Kontent hech qachon jim yo'qolmasligi kerak.
    """
    data = parse_lesson_json(json.dumps({"rule_uz": "Rule", "topic": "T"}))

    assert data is not None
    assert data["recall"] is None


def test_lesson_with_broken_recall_keeps_the_lesson() -> None:
    """Buzuq `recall` butun darsni yo'q qilmasligi kerak."""
    data = parse_lesson_json(
        json.dumps(
            {
                "rule_uz": "Rule",
                "recall": {"title": "Check", "questions": [{"nonsense": True}]},
            }
        )
    )

    assert data is not None
    assert data["recall"]["questions"] == []


def test_lesson_defaults_are_filled() -> None:
    """Yetishmayotgan maydonlar to'ldiriladi — frontend `undefined` ko'rmasin."""
    data = parse_lesson_json(json.dumps({"rule_uz": "Rule"}))

    assert data is not None
    assert data["type"] == "lesson"
    assert data["topic"] == ""
    assert data["skill"] == "grammar"
    assert data["examples"] == []


def test_non_dict_lesson_is_rejected() -> None:
    assert parse_lesson_json("[1, 2, 3]") is None
    assert parse_lesson_json("") is None


# =============================================================================
#  MarkerStreamParser — bir nechta juftlik
# =============================================================================


def test_plain_text_without_blocks() -> None:
    parser = MarkerStreamParser(CHAT_MARKERS)

    events = collect(parser, ["Salom! ", "Bugun nima qilamiz?"])

    # Matn bo'lak-bo'lak chiqadi (oqim shunday ishlaydi) — biz uchun
    # muhimi: HECH QANDAY blok hodisasi yo'q va matn to'liq.
    assert types_of(events) == ["text", "text"]
    assert "".join(value for _, value in events) == "Salom! Bugun nima qilamiz?"


def test_lesson_block_is_split_from_text() -> None:
    parser = MarkerStreamParser(CHAT_MARKERS)
    body = json.dumps(lesson_data(), ensure_ascii=False)

    events = collect(parser, [f"Mana dars:\n{LESSON_OPEN}{body}{LESSON_CLOSE}\nTayyor."])

    assert types_of(events) == ["text", "lesson", "text"]
    assert "Mana dars" in events[0][1]
    assert events[2][1].strip() == "Tayyor."
    assert json.loads(events[1][1])["topic"] == "Relative clauses"


def test_quiz_still_comes_through_as_test() -> None:
    """Eski shartnoma buzilmagan: `[[TEST]]` hanuz `test` hodisasi."""
    parser = MarkerStreamParser(CHAT_MARKERS)
    body = json.dumps(quiz_data(), ensure_ascii=False)

    events = collect(parser, [f"{QUIZ_OPEN}{body}{QUIZ_CLOSE}"])

    assert types_of(events) == ["test"]


def test_both_blocks_in_one_reply_keep_their_order() -> None:
    """
    Dars + tekshiruv bitta javobda kelishi mumkin. Tartib saqlanishi
    shart: o'quvchi avval darsni, keyin savolni ko'rishi kerak.
    """
    parser = MarkerStreamParser(CHAT_MARKERS)
    lesson = json.dumps(lesson_data(), ensure_ascii=False)
    quiz = json.dumps(quiz_data(), ensure_ascii=False)

    events = collect(
        parser,
        [f"{LESSON_OPEN}{lesson}{LESSON_CLOSE}", f"Endi tekshiramiz:{QUIZ_OPEN}{quiz}{QUIZ_CLOSE}"],
    )

    assert types_of(events) == ["lesson", "text", "test"]


def test_lesson_marker_split_across_deltas() -> None:
    """
    ENG MUHIM HOLAT: marker ikki bo'lak orasida bo'linib qolsa ham
    aniqlanishi kerak. Aynan shu holat uchun parser mavjud.
    """
    parser = MarkerStreamParser(CHAT_MARKERS)
    body = json.dumps(lesson_data(), ensure_ascii=False)

    events = collect(parser, ["Dars: [[LES", "SON]]", body, "[[/LESS", "ON]]"])

    assert types_of(events) == ["text", "lesson"]
    assert json.loads(events[1][1])["rule_uz"]


def test_lesson_closing_marker_split_across_deltas() -> None:
    parser = MarkerStreamParser(CHAT_MARKERS)
    body = json.dumps(lesson_data(), ensure_ascii=False)

    events = collect(parser, [f"{LESSON_OPEN}{body}[[/LESSO", "N]]"])

    assert types_of(events) == ["lesson"]


def test_partial_suffix_of_one_marker_is_held() -> None:
    """
    `[[LE` — dars markerining boshlanishi bo'lishi mumkin, shuning uchun
    u keyingi bo'lakni kutib turadi (matn sifatida chiqarilmaydi).
    """
    parser = MarkerStreamParser(CHAT_MARKERS)

    first = parser.feed("Salom [[LE")
    assert first == [("text", "Salom ")], "Marker boshlanishi ushlanmadi"

    second = parser.feed(f"SSON]]{json.dumps(lesson_data())}{LESSON_CLOSE}")
    assert types_of(second) == ["lesson"]


def test_unclosed_lesson_becomes_text_on_flush() -> None:
    """
    Model markerni yopmay qo'ysa, kontent MATN sifatida chiqadi —
    hech narsa jim yo'qolmaydi.
    """
    parser = MarkerStreamParser(CHAT_MARKERS)

    events = collect(parser, [f"Kirish {LESSON_OPEN}{{\"rule_uz\": \"tugallanmagan"])

    assert types_of(events) == ["text", "text"]
    assert "tugallanmagan" in events[1][1]


def test_unknown_marker_stays_as_text() -> None:
    """
    Ro'yxatda yo'q marker (masalan `[[FEEDBACK]]`) shunchaki matn —
    parser uni blok deb o'ylab, qolgan javobni yutib yubormasligi kerak.
    """
    parser = MarkerStreamParser(CHAT_MARKERS)

    events = collect(parser, ["[[FEEDBACK]] tahlil [[/FEEDBACK]]"])

    assert types_of(events) == ["text"]
    assert "tahlil" in events[0][1]


def test_parser_requires_at_least_one_pair() -> None:
    try:
        MarkerStreamParser(())
    except ValueError:
        return
    raise AssertionError("Bo'sh juftliklar ro'yxati xato bermadi")


# =============================================================================
#  TestStreamParser — moslik (eski chaqiruvchilar)
# =============================================================================


def test_test_stream_parser_ignores_lessons() -> None:
    """
    `TestStreamParser` faqat `[[TEST]]` ni biladi (voice_ws va eski
    testlar shunga tayanadi) — dars bloki unga shunchaki matn.
    """
    parser = TestStreamParser()

    events = collect(parser, [wrapped(lesson_data())])

    assert types_of(events) == ["text"]


def test_test_stream_parser_still_handles_quizzes() -> None:
    parser = TestStreamParser()
    body = json.dumps(quiz_data(), ensure_ascii=False)

    events = collect(parser, [f"Kirish {QUIZ_OPEN}{body}{QUIZ_CLOSE}"])

    assert types_of(events) == ["text", "test"]


# =============================================================================
#  extract_lesson_payload — oqimsiz yo'l
# =============================================================================


def test_extract_lesson_from_full_text() -> None:
    body = json.dumps(lesson_data(), ensure_ascii=False)

    prose, payload = extract_lesson_payload(f"Kirish.\n{LESSON_OPEN}{body}{LESSON_CLOSE}\nOxir.")

    assert payload is not None
    assert payload["topic"] == "Relative clauses"
    assert "Kirish." in prose and "Oxir." in prose
    assert LESSON_OPEN not in prose


def test_extract_lesson_returns_none_when_absent() -> None:
    prose, payload = extract_lesson_payload("  Faqat oddiy matn.  ")

    assert payload is None
    assert prose == "Faqat oddiy matn."


def test_extract_lesson_handles_unclosed_marker() -> None:
    """Yopilmagan marker — qolgan hammasi JSON deb hisoblanadi."""
    body = json.dumps(lesson_data(), ensure_ascii=False)

    prose, payload = extract_lesson_payload(f"Kirish {LESSON_OPEN}{body}")

    assert payload is not None
    assert prose == "Kirish"


def test_extract_lesson_tolerates_malformed_json() -> None:
    """Buzuq JSON — `None` qaytadi, lekin matn yo'qolmaydi."""
    prose, payload = extract_lesson_payload(f"Kirish {LESSON_OPEN}{{buzuq json{LESSON_CLOSE}")

    assert payload is None
    assert prose == "Kirish"


def test_lesson_markers_are_not_confused_with_quiz_markers() -> None:
    """Ikki juftlik bir-birini to'sib qo'ymasligi kerak."""
    assert LESSON_OPEN not in QUIZ_OPEN
    assert QUIZ_OPEN not in LESSON_OPEN
    assert LESSON_MARKERS.event == "lesson"
    assert LESSON_MARKERS.open == LESSON_OPEN
    assert LESSON_MARKERS.close == LESSON_CLOSE
