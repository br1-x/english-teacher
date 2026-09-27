"""
Test shartnomasi: markerlar, JSON tuzatish va oqim (stream) ajratish.

`[[TEST]]` / `[[/TEST]]` markerlari va ularning atrofidagi mantiq — butun
test tizimining poydevori. Bu yerda uch qatlam sinaladi:

  1. `TestStreamParser` — oqimni matn/test hodisalariga ajratadi
  2. `extract_test_payload` — to'liq matndan JSON'ni ajratadi (oqimsiz)
  3. `parse_test_json` — modelning "sloppy" chiqishini normallashtiradi

Eng nozik joyi — marker ikki bo'lak orasida bo'linib qolishi
(`"...[[TE"` + `"ST]]..."`). Shu holat alohida sinaladi.
"""

from __future__ import annotations

import json
from typing import Any

from prompts import (
    QUIZ_CLOSE,
    QUIZ_OPEN,
    TestStreamParser,
    extract_test_payload,
    parse_test_json,
)

# ---------------------------------------------------------------------------
#  Yordamchilar
# ---------------------------------------------------------------------------


def payload_json() -> str:
    """Yaroqli test JSON'i (markersiz)."""
    data: dict[str, Any] = {
        "type": "quiz",
        "title": "Present Perfect Practice",
        "skill": "grammar",
        "questions": [
            {
                "id": 1,
                "kind": "multiple_choice",
                "prompt": "She has been living here ___ 2019.",
                "options": ["for", "since", "from"],
                "answer": "since",
            }
        ],
    }
    return json.dumps(data, ensure_ascii=False)


def wrapped(body: str) -> str:
    """JSON'ni markerlar orasiga o'raydi."""
    return f"{QUIZ_OPEN}{body}{QUIZ_CLOSE}"


# =============================================================================
#  TestStreamParser — oddiy matn
# =============================================================================


def test_plain_text_passes_through() -> None:
    parser = TestStreamParser()

    assert parser.feed("Salom, Doniyor!") == [("text", "Salom, Doniyor!")]
    assert parser.flush() == []


def test_text_accumulates_across_feeds() -> None:
    parser = TestStreamParser()

    assert parser.feed("Salom, ") == [("text", "Salom, ")]
    assert parser.feed("Doniyor!") == [("text", "Doniyor!")]


def test_empty_delta_is_ignored() -> None:
    parser = TestStreamParser()

    assert parser.feed("") == []
    assert parser.flush() == []


# =============================================================================
#  TestStreamParser — marker butun bir bo'lakda
# =============================================================================


def test_complete_test_block_in_single_delta() -> None:
    parser = TestStreamParser()

    body = '{"a":1}'
    events = parser.feed("Before " + wrapped(body) + " after")

    assert events == [
        ("text", "Before "),
        ("test", body),
        ("text", " after"),
    ]


def test_multiple_test_blocks_in_one_delta() -> None:
    parser = TestStreamParser()

    first, second = '{"n":1}', '{"n":2}'
    events = parser.feed(wrapped(first) + " mid " + wrapped(second))

    assert [kind for kind, _ in events] == ["test", "text", "test"]
    assert events[1] == ("text", " mid ")
    assert json.loads(events[0][1]) == {"n": 1}
    assert json.loads(events[2][1]) == {"n": 2}


# =============================================================================
#  TestStreamParser — marker bo'laklarga bo'linib qolgan (eng muhim holat)
# =============================================================================


def test_open_marker_split_across_deltas_is_not_emitted_early() -> None:
    """
    Marker yarmi kelganda matn sifatida chiqarilib yuborilmasligi kerak —
    aks holda ekranda "[[TE" ko'rinib qoladi.
    """
    parser = TestStreamParser()

    # "[[TEST]]" ning faqat "[[TE" qismi keldi.
    assert parser.feed("Salom [[TE") == [("text", "Salom ")]

    # Qolgani keldi — endi marker to'liq tanildi.
    assert parser.feed("ST]]") == []  # hali JSON yo'q, test boshlandi

    events = parser.feed(f'{{"a":1}}{QUIZ_CLOSE}')
    assert events == [("test", '{"a":1}')]


def test_partial_marker_suffix_is_held_back() -> None:
    """Matn oxiridagi "[" marker boshlanishi bo'lishi mumkin — ushlab turamiz."""
    parser = TestStreamParser()

    assert parser.feed("narx [") == [("text", "narx ")]
    # Keyingi bo'lak marker emasligi aniqlandi — endi qo'shib yuboramiz.
    assert parser.feed("100] so'm") == [("text", "[100] so'm")]


def test_text_before_and_after_split_marker() -> None:
    parser = TestStreamParser()
    body = '{"n":1}'

    first = parser.feed("Intro " + QUIZ_OPEN[:3])
    assert first == [("text", "Intro ")]

    rest = QUIZ_OPEN[3:] + body + QUIZ_CLOSE + " Outro"
    events = parser.feed(rest)

    assert events == [("test", body), ("text", " Outro")]


# =============================================================================
#  TestStreamParser — flush
# =============================================================================


def test_flush_drains_pending_partial_marker() -> None:
    """Oqim tugadi, lekin buferda marker bo'lagi qolgan — yo'qotmaymiz."""
    parser = TestStreamParser()

    assert parser.feed("Salom [[TE") == [("text", "Salom ")]
    assert parser.flush() == [("text", "[[TE")]


def test_flush_returns_unterminated_test_as_text() -> None:
    """
    Model yopuvchi markerni qo'yishni unutgan bo'lsa — JSON'ni matn
    sifatida ko'rsatgan ma'qul, yo'qotgandan ko'ra.
    """
    parser = TestStreamParser()

    assert parser.feed('text [[TEST]]{"partial"') == [("text", "text ")]
    assert parser.flush() == [("text", '{"partial"')]


def test_flush_after_complete_test_is_empty() -> None:
    parser = TestStreamParser()

    parser.feed(wrapped('{"a":1}'))

    assert parser.flush() == []


# =============================================================================
#  extract_test_payload — oqimsiz yo'l
# =============================================================================


def test_extract_without_markers_returns_raw_text() -> None:
    prose, payload = extract_test_payload("  Faqat matn, test yo'q.  ")

    assert prose == "Faqat matn, test yo'q."
    assert payload is None


def test_extract_pulls_payload_and_strips_it_from_prose() -> None:
    raw = f"Tushuntirish shu yerda. {wrapped(payload_json())} Yakun."

    prose, payload = extract_test_payload(raw)

    assert payload is not None
    assert QUIZ_OPEN not in prose
    assert "Tushuntirish shu yerda." in prose
    assert "Yakun." in prose


def test_extract_handles_unterminated_block() -> None:
    """Yopuvchi marker yo'q — qolgan hamma narsa JSON deb hisoblanadi."""
    raw = f"Kirish. {QUIZ_OPEN}{payload_json()}"

    prose, payload = extract_test_payload(raw)

    assert prose == "Kirish."
    assert payload is not None


# =============================================================================
#  parse_test_json — model chiqishini normallashtirish
# =============================================================================


def test_valid_payload_survives_unchanged() -> None:
    parsed = parse_test_json(payload_json())

    assert parsed is not None
    assert parsed["type"] == "quiz"
    assert len(parsed["questions"]) == 1
    assert parsed["questions"][0]["answer"] == "since"


def test_missing_type_defaults_to_quiz() -> None:
    """Model `type` maydonini tushirib qoldirsa — "quiz" deb qabul qilamiz."""
    raw = json.dumps(
        {"questions": [{"kind": "fill_blank", "prompt": "q", "answer": "went"}]}
    )

    parsed = parse_test_json(raw)

    assert parsed is not None
    assert parsed["type"] == "quiz"


def test_questions_aliased_from_items() -> None:
    """Model ba'zan `questions` o'rniga `items` yozadi."""
    raw = json.dumps(
        {
            "type": "quiz",
            "items": [
                {"id": 1, "kind": "fill_blank", "prompt": "I ___", "answer": "went"}
            ],
        }
    )

    parsed = parse_test_json(raw)

    assert parsed is not None
    assert len(parsed["questions"]) == 1
    assert "items" not in parsed


def test_kind_aliases_are_normalized() -> None:
    """`mcq`, `fill-in-the-blank`, `true/false` — hammasi tanish nomlarga o'giriladi."""
    raw = json.dumps(
        {
            "questions": [
                {"kind": "mcq", "prompt": "q", "options": ["a", "b"], "answer": "a"},
                {"kind": "fill-in-the-blank", "prompt": "q", "answer": "x"},
                {"kind": "true/false", "prompt": "q", "answer": True},
            ]
        }
    )

    parsed = parse_test_json(raw)

    assert parsed is not None
    kinds = [q["kind"] for q in parsed["questions"]]
    assert kinds == ["multiple_choice", "fill_blank", "true_false"]


def test_multiple_choice_integer_answer_becomes_option_text() -> None:
    """Model indeks (0/1/2) qaytarsa — uni variant matniga o'giramiz."""
    raw = json.dumps(
        {
            "questions": [
                {
                    "kind": "multiple_choice",
                    "prompt": "q",
                    "options": ["for", "since", "from"],
                    "answer": 1,
                }
            ]
        }
    )

    parsed = parse_test_json(raw)

    assert parsed is not None
    assert parsed["questions"][0]["answer"] == "since"


def test_question_without_answer_is_dropped() -> None:
    raw = json.dumps(
        {
            "questions": [
                {"kind": "fill_blank", "prompt": "yaroqli", "answer": "went"},
                {"kind": "fill_blank", "prompt": "javobsiz"},
            ]
        }
    )

    parsed = parse_test_json(raw)

    assert parsed is not None
    assert len(parsed["questions"]) == 1
    assert parsed["questions"][0]["prompt"] == "yaroqli"


def test_all_questions_dropped_returns_none() -> None:
    """Foydasiz test ko'rsatilgandan ko'ra umuman ko'rsatilmagani yaxshi."""
    raw = json.dumps({"questions": [{"kind": "fill_blank", "prompt": "javobsiz"}]})

    assert parse_test_json(raw) is None


def test_multiple_choice_with_one_option_is_dropped() -> None:
    raw = json.dumps(
        {"questions": [{"kind": "multiple_choice", "prompt": "q", "options": ["a"], "answer": "a"}]}
    )

    assert parse_test_json(raw) is None


def test_missing_questions_returns_none() -> None:
    assert parse_test_json(json.dumps({"type": "quiz"})) is None


def test_non_dict_json_returns_none() -> None:
    assert parse_test_json("[1, 2, 3]") is None


def test_unparseable_text_returns_none() -> None:
    assert parse_test_json("bu JSON emas, umuman") is None


def test_empty_string_returns_none() -> None:
    assert parse_test_json("") is None
