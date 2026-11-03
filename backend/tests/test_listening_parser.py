"""
IELTS Extremes listening parser'i (`services.content.ieltsextremes_listening`).

Bu testlar TARMOQQA CHIQMAYDI: sof funksiyalar (HTML -> ma'lumot) jonli
sahifalardan olingan markup namunalarida tekshiriladi. Sayt tuzilishi
o'zgarsa — birinchi bo'lib shu testlar yoriladi, `scripts/check_listening.py`
esa jonli sahifani ko'rsatadi.

Markup namunalari ATAYLAB Elementor uslubida: matn `<p>` ichida, jadval
kataklari ham `<p>` bilan o'ralgan. Bu tafsilot muhim — uni hisobga
olmaslik savollarning ikki marta chiqishiga olib kelgan edi.
"""

from __future__ import annotations

from services.content.ieltsextremes_listening import (
    _expand_optional,
    merge_answers,
    parse_answer_page,
    parse_answers_index,
    parse_catalog,
    parse_test_page,
)

# =============================================================================
#  Namunalar
# =============================================================================

# Havola MATNI bir xil, URL "slug"lari esa turlicha — parser matnga
# tayanishi shuni tekshiradi.
CATALOG_HTML = """
<html><body>
  <a href="https://ieltsextremes.com/cambrige-20-listening-test-1/">
    Cambridge 20 listening test 1</a>
  <a href="https://ieltsextremes.com/cambridge-10-listening-test-3-recording/">
    Cambridge 10 listening test 3</a>
  <a href="https://ieltsextremes.com/cambridge-ielts-18-listening-test-2-2/">
    Cambridge 18 listening test 2</a>
  <a href="https://ieltsextremes.com/cambridge-12-listening-test-5/">
    Cambridge 12 listening test 5</a>
  <a href="https://ieltsextremes.com/some-other-page/">Reading test 1</a>
  <a href="https://ieltsextremes.com/ielts-listening-audios/">
    Cambridge 20 listening test 1</a>
</body></html>
"""

# PART 1 — jadval to'ldirish. Katak mazmuni `<p>` bilan o'ralgan
# (Elementor) va bitta katakda bir nechta bo'shliq bor.
TEST_HTML = """
<html><body>
<h1 class="entry-title">Cambrige 20 Listening Test 1</h1>
<audio controls><source src="/wp-content/uploads/2026/01/Book20.mp3" /></audio>

<p><strong>PART 1 &nbsp;&nbsp; Questions 1-4</strong></p>
<p>Complete the table below. Write ONE WORD AND/OR A NUMBER for each answer.</p>
<table>
  <tr>
    <td><p>Name of restaurant</p></td>
    <td><p>Reason for recommendation</p></td>
    <td><p>Other comments</p></td>
  </tr>
  <tr>
    <td><p>The Junction</p></td>
    <td><p>Good for people who are especially keen on <strong>1</strong> ………………</p></td>
    <td><p>Quite expensive</p><p>The <strong>2</strong> ……………… is a good place for a drink</p></td>
  </tr>
  <tr>
    <td><p>Paloma</p></td>
    <td><p><strong>3</strong> ……………… food, good for sharing</p></td>
    <td><p>A famous chef</p><p>All the <strong>4</strong> ……………… are very good</p></td>
  </tr>
</table>

<p><strong>PART 2 &nbsp;&nbsp; Questions 5-10</strong></p>
<p>Questions 5-6</p>
<p>Choose the correct letter, <strong>A</strong>, <strong>B</strong> or <strong>C</strong>.</p>
<p><strong>5</strong> &nbsp;&nbsp;Heather says pottery differs from other art forms because</p>
<p>&nbsp;&nbsp;<strong>A</strong> &nbsp;&nbsp;it lasts longer in the ground.<br/>
   <strong>B</strong> &nbsp;&nbsp;it is practised by more people.<br/>
   <strong>C</strong> &nbsp;&nbsp;it can be repaired more easily.</p>
<p><strong>6</strong> &nbsp;&nbsp;What does Heather value most about being a potter?</p>
<p>&nbsp;&nbsp;<strong>A</strong> &nbsp;&nbsp;its calming effect<br/>
   <strong>B</strong> &nbsp;&nbsp;its messy nature<br/>
   <strong>C</strong> &nbsp;&nbsp;its physical benefits</p>

<p>Questions 7 and 8</p>
<p>Choose <strong>TWO</strong> letters, <strong>A-E</strong>.</p>
<p>Which <strong>TWO</strong> things does Heather explain about kilns?</p>
<p>&nbsp;&nbsp;<strong>A</strong> &nbsp;&nbsp;what their function is<br/>
   <strong>B</strong> &nbsp;&nbsp;when they were invented<br/>
   <strong>C</strong> &nbsp;&nbsp;ways of keeping them safe<br/>
   <strong>D</strong> &nbsp;&nbsp;where to put one in your home<br/>
   <strong>E</strong> &nbsp;&nbsp;what some people use instead of one</p>

<p><strong>PART 3 &nbsp;&nbsp; Questions 9-12</strong></p>
<p>Questions 9-10</p>
<p>Choose the correct letter, <strong>A</strong>, <strong>B</strong> or <strong>C</strong>.</p>
<p><strong>9</strong> &nbsp;&nbsp;Why do the students decide to start with an example?</p>
<p>&nbsp;&nbsp;<strong>A</strong> &nbsp;&nbsp;to explain how difficult loneliness can be</p>
<p>&nbsp;&nbsp;<strong>B</strong> &nbsp;&nbsp;to highlight a situation most students will recognise</p>
<p>&nbsp;&nbsp;<strong>C</strong> &nbsp;&nbsp;to emphasise that it is more common for men</p>
<p><strong>10</strong> &nbsp;&nbsp;The students agree that talking to strangers is good because</p>
<p>&nbsp;&nbsp;<strong>A</strong> &nbsp;&nbsp;it creates a sense of belonging.</p>
<p>&nbsp;&nbsp;<strong>B</strong> &nbsp;&nbsp;it builds self-confidence.</p>
<p>&nbsp;&nbsp;<strong>C</strong> &nbsp;&nbsp;it makes people feel more positive.</p>

<p><strong>PART 4 &nbsp;&nbsp; Questions 11-14</strong></p>
<p>Complete the notes below.</p>
<p>Write <strong>ONE WORD ONLY</strong> for each answer.</p>
<ul>
  <li>In 1957, the River Thames in London was declared biologically</li>
</ul>
<p><strong>11</strong> ………………</p>
<ul>
  <li>Seals and even a <strong>12</strong> ……………… have been seen in the Thames.</li>
  <li>Goods could be carried by barges and electric <strong>13</strong> ……………… or,
      in future, by <strong>14</strong> ……………… .</li>
</ul>

<p>Note: The above content is copyrighted by Cambridge University Press.</p>
<p>Bonus practice: complete <strong>15</strong> ……………… at home.</p>
<table><tr><th>Cookie</th><td>Duration</td></tr><tr><td>x</td><td>11 months</td></tr></table>
</body></html>
"""

ANSWERS_INDEX_HTML = """
<html><body>
  <a href="/cambridge-book-1-test-2-listening-answers/">Book 1 Test 2 listening answer keys</a>
  <a href="/cambridge-2-listening-test-1-answers/">Cambridge 2 Listening Test 1 Answers</a>
  <a href="/cambridge-ielts-20-listening-test-2-answer-keys/">Book 20 Test 2 listening answer keys</a>
  <a href="/cambrige-20-listening-test-1/">Cambridge 20 listening test 1</a>
</body></html>
"""

# Javob sahifasi: yakka javob, muqobil javob va juftlik.
ANSWERS_HTML = """
<html><body>
  <p><strong>1</strong> fish<br />
     <strong>2</strong> roof<br />
     <strong>3</strong> (the) park<br />
     <strong>4</strong> (£) 30 / (£) thirty<br />
     <strong>7&amp;8</strong> IN EITHER ORDER<br /> A <br /> E<br />
     <strong>11</strong> factories<br /></p>
</body></html>
"""


# =============================================================================
#  Katalog
# =============================================================================


def test_catalog_reads_book_and_test_from_link_text_not_slug() -> None:
    """
    Slug'lar ishonchsiz ("cambrige", "-recording", "-2") — raqamlar
    havola MATNIDAN olinishi shart.
    """
    items = parse_catalog(CATALOG_HTML, "https://ieltsextremes.com/ielts-listening-audios/")

    found = {(i.book, i.test) for i in items}
    assert (20, 1) in found
    assert (10, 3) in found
    assert (18, 2) in found


def test_catalog_keeps_source_numbering() -> None:
    """12-kitob "test 5-8" deb raqamlangan — uni 1-4 ga o'girish noto'g'ri."""
    items = parse_catalog(CATALOG_HTML, "https://ieltsextremes.com/ielts-listening-audios/")
    assert (12, 5) in {(i.book, i.test) for i in items}


def test_catalog_ignores_non_listening_links() -> None:
    items = parse_catalog(CATALOG_HTML, "https://ieltsextremes.com/ielts-listening-audios/")
    assert len(items) == 4


def test_catalog_drops_links_back_to_itself() -> None:
    """Katalog o'ziga havola qilsa — u material emas."""
    urls = {i.url for i in parse_catalog(
        CATALOG_HTML, "https://ieltsextremes.com/ielts-listening-audios/"
    )}
    assert "https://ieltsextremes.com/ielts-listening-audios" not in urls


def test_catalog_is_sorted_and_deduplicated() -> None:
    items = parse_catalog(CATALOG_HTML, "https://ieltsextremes.com/ielts-listening-audios/")
    keys = [(i.book, i.test) for i in items]
    assert keys == sorted(keys)
    assert len(keys) == len(set(keys))


# =============================================================================
#  Test sahifasi
# =============================================================================


def _parts(html: str) -> dict[int, object]:
    parsed = parse_test_page(html, "https://ieltsextremes.com/cambrige-20-listening-test-1/")
    return {p.part: p for p in parsed["parts"]}


def test_audio_url_is_resolved_against_the_page() -> None:
    parsed = parse_test_page(TEST_HTML, "https://ieltsextremes.com/cambrige-20-listening-test-1/")
    assert parsed["audio_url"] == "https://ieltsextremes.com/wp-content/uploads/2026/01/Book20.mp3"


def test_title_comes_from_the_heading() -> None:
    parsed = parse_test_page(TEST_HTML, "https://ieltsextremes.com/x/")
    assert parsed["title"] == "Cambridge 20 Listening Test 1"


def test_the_sites_spelling_mistake_in_the_heading_is_corrected() -> None:
    """
    Jonli sahifaning `<h1>` ida "Cambrige" deb yozilgan (20-kitob,
    1-test). Manba shu nom bilan saqlanardi va UI'da ko'rinardi.
    """
    html = "<html><body><h1>Cambrige 20 Listening Test 1</h1></body></html>"
    parsed = parse_test_page(html, "https://ieltsextremes.com/x/")
    assert parsed["title"] == "Cambridge 20 Listening Test 1"


def test_all_four_parts_are_found() -> None:
    assert sorted(_parts(TEST_HTML)) == [1, 2, 3, 4]


def test_table_blanks_are_not_duplicated() -> None:
    """
    Jadval kataklari `<p>` bilan o'ralgan. Ularni alohida blok deb ham
    hisoblasak, savollar IKKI MARTA chiqadi (jonli sahifada 10 o'rniga
    18 ta bo'lgan edi).
    """
    part1 = _parts(TEST_HTML)[1]
    assert [q["id"] for q in part1.questions] == [1, 2, 3, 4]


def test_table_question_uses_row_label_as_context() -> None:
    part1 = _parts(TEST_HTML)[1]
    by_id = {q["id"]: q for q in part1.questions}
    # Bo'shliqdan oldin matn yo'q — qator yorlig'i kontekst beradi.
    assert by_id[3]["prompt"].startswith("Paloma — ")
    assert "______" in by_id[3]["prompt"]


def test_table_question_without_context_keeps_cell_text() -> None:
    part1 = _parts(TEST_HTML)[1]
    by_id = {q["id"]: q for q in part1.questions}
    assert by_id[1]["prompt"] == "Good for people who are especially keen on ______"


def test_multiple_choice_options_are_split_on_br() -> None:
    part2 = _parts(TEST_HTML)[2]
    by_id = {q["id"]: q for q in part2.questions}
    assert by_id[5]["kind"] == "multiple_choice"
    assert by_id[5]["options"] == [
        "it lasts longer in the ground",
        "it is practised by more people",
        "it can be repaired more easily",
    ]


def test_options_in_separate_paragraphs_are_collected() -> None:
    """
    PART 3 da har bir variant o'z `<p>` ida keladi — ular ketma-ket
    bloklardan yig'ilishi kerak.
    """
    part3 = _parts(TEST_HTML)[3]
    by_id = {q["id"]: q for q in part3.questions}
    assert by_id[9]["kind"] == "multiple_choice"
    assert by_id[9]["options"] == [
        "to explain how difficult loneliness can be",
        "to highlight a situation most students will recognise",
        "to emphasise that it is more common for men",
    ]
    assert by_id[10]["options"] == [
        "it creates a sense of belonging",
        "it builds self-confidence",
        "it makes people feel more positive",
    ]


def test_choose_two_letters_becomes_multi_select() -> None:
    """
    "Questions 7 and 8 / Choose TWO letters, A-E" — bitta savol, javobi
    ikkita variantdan iborat to'plam. Juftlikning BIRINCHI raqami id
    bo'ladi (javob kaliti ham ularni birga beradi).
    """
    part2 = _parts(TEST_HTML)[2]
    by_id = {q["id"]: q for q in part2.questions}
    question = by_id[7]
    assert question["kind"] == "multi_select"
    assert len(question["options"]) == 5
    assert question["prompt"] == "Which TWO things does Heather explain about kilns?"


def test_choose_two_does_not_leak_into_the_next_question() -> None:
    """Juftlik va "Choose TWO" ko'rsatmasi keyingi savolga o'tmasligi kerak."""
    part3 = _parts(TEST_HTML)[3]
    kinds = {q["id"]: q["kind"] for q in part3.questions}
    assert kinds[9] == "multiple_choice"
    assert kinds[10] == "multiple_choice"


def test_bare_blank_inherits_the_previous_line() -> None:
    """
    Gap oldingi blokda boshlanib, keyingisida tugaydi
    ("...declared biologically" + "11 …………"). Kontekstsiz savol
    shunchaki "______" bo'lib qolardi.
    """
    part4 = _parts(TEST_HTML)[4]
    by_id = {q["id"]: q for q in part4.questions}
    assert by_id[11]["prompt"] == (
        "In 1957, the River Thames in London was declared biologically ______"
    )


def test_multiple_blanks_in_one_line_get_distinct_prompts() -> None:
    """13 va 14 bitta gapda — har biri o'z bo'shlig'ini ko'rsatishi kerak."""
    part4 = _parts(TEST_HTML)[4]
    by_id = {q["id"]: q for q in part4.questions}
    assert "electric ______" in by_id[13]["prompt"]
    assert "by …… ." in by_id[13]["prompt"]
    assert "electric ……" in by_id[14]["prompt"]
    assert by_id[14]["prompt"].endswith("by ______ .")


def test_stops_before_the_site_footer() -> None:
    """
    Mualliflik yozuvidan keyingi bloklar savol emas. Sahifada bo'shliqqa
    o'xshash "15 …………" matni bor, lekin u PART 4 dan KEYIN keladi.
    """
    ids = [
        q["id"]
        for part in parse_test_page(TEST_HTML, "https://x/")["parts"]
        for q in part.questions
    ]
    assert 15 not in ids
    assert max(ids) == 14


def test_instruction_is_captured_per_part() -> None:
    part1 = _parts(TEST_HTML)[1]
    assert part1.instruction.startswith("Complete the table below.")


# =============================================================================
#  Javoblar kaliti
# =============================================================================


def test_answers_index_matches_both_wordings() -> None:
    """Havola matni "Book N Test M" yoki "Cambridge N Listening Test M"."""
    index = parse_answers_index(
        ANSWERS_INDEX_HTML, "https://ieltsextremes.com/ielts-listening-answers/"
    )
    assert index[(1, 2)].endswith("/cambridge-book-1-test-2-listening-answers")
    assert index[(2, 1)].endswith("/cambridge-2-listening-test-1-answers")
    assert index[(20, 2)].endswith("/cambridge-ielts-20-listening-test-2-answer-keys")


def test_answers_index_skips_links_to_test_pages() -> None:
    """Indeksda test sahifalariga havolalar ham bor — ular javob emas."""
    index = parse_answers_index(
        ANSWERS_INDEX_HTML, "https://ieltsextremes.com/ielts-listening-answers/"
    )
    assert (20, 1) not in index


def test_answer_page_reads_plain_answers() -> None:
    answers = parse_answer_page(ANSWERS_HTML)
    assert answers[1] == ["fish"]
    assert answers[2] == ["roof"]
    assert answers[11] == ["factories"]


def test_answer_page_reads_alternatives() -> None:
    """`(£) 30 / (£) thirty` — ikkalasi ham qabul qilinadigan javob."""
    answers = parse_answer_page(ANSWERS_HTML)
    assert answers[4] == ["£30", "30", "thirty"]


def test_answer_page_gives_pairs_the_same_answer() -> None:
    """`17&18 IN EITHER ORDER` — ikkala raqam bir xil javobni bo'lishadi."""
    answers = parse_answer_page(ANSWERS_HTML)
    assert answers[7] == ["A", "E"]
    assert answers[8] == ["A", "E"]


def test_optional_parenthesis_expansion() -> None:
    assert _expand_optional("(£) 30") == ["£30", "30"]
    assert _expand_optional("(the) park") == ["park"]
    assert _expand_optional("fish") == ["fish"]


# =============================================================================
#  Javoblarni savollarga bog'lash
# =============================================================================


def test_merge_maps_letters_to_option_text() -> None:
    """
    Javob kaliti HARF beradi, `check_answer` esa variant MATNINI kutadi.
    Tarjima bir marta, shu yerda bajariladi.
    """
    questions = [{
        "id": 5,
        "kind": "multiple_choice",
        "prompt": "Heather says pottery differs because",
        "options": ["it lasts longer", "it is practised by more people", "it repairs"],
        "answer": "",
    }]

    merged = merge_answers(questions, {5: ["B"]})

    assert merged[0]["answer"] == "it is practised by more people"


def test_merge_builds_a_set_for_multi_select() -> None:
    questions = [{
        "id": 7,
        "kind": "multi_select",
        "prompt": "Which TWO things...?",
        "options": ["a", "b", "c", "d", "e"],
        "answer": [],
    }]

    merged = merge_answers(questions, {7: ["E", "A"]})

    assert merged[0]["answer"] == ["a", "e"]


def test_merge_keeps_list_answers_for_fill_blank() -> None:
    """Muqobil javoblar ro'yxati savolga o'z holicha o'tadi."""
    questions = [{"id": 4, "kind": "fill_blank", "prompt": "costs ______", "answer": ""}]
    merged = merge_answers(questions, {4: ["£30", "30"]})
    assert merged[0]["answer"] == ["£30", "30"]


def test_merge_drops_questions_without_an_answer() -> None:
    """
    Javobsiz savol baholab bo'lmaydi — uni ko'rsatish o'quvchini
    chalg'itadi, shuning uchun tashlab yuboriladi.
    """
    questions = [
        {"id": 1, "kind": "fill_blank", "prompt": "a ______", "answer": ""},
        {"id": 2, "kind": "fill_blank", "prompt": "b ______", "answer": ""},
    ]
    merged = merge_answers(questions, {1: ["fish"]})
    assert [q["id"] for q in merged] == [1]


def test_merge_drops_multi_select_with_only_one_letter() -> None:
    """Juftlik uchun 2 ta variant kerak — bittasi bilan baholab bo'lmaydi."""
    questions = [{
        "id": 7,
        "kind": "multi_select",
        "prompt": "Which TWO...?",
        "options": ["a", "b", "c"],
        "answer": [],
    }]
    assert merge_answers(questions, {7: ["A"]}) == []


def test_merge_drops_everything_when_there_is_no_answer_key() -> None:
    """
    Javob kaliti yuklanmasa (sayt o'zgargan, tarmoq yo'q) — barcha
    savollar javobsiz qoladi. Ularni ko'rsatishdan ma'no yo'q.
    """
    questions = [{"id": 1, "kind": "fill_blank", "prompt": "a ______", "answer": ""}]
    assert merge_answers(questions, {}) == []


# =============================================================================
#  Javob kaliti: saytning haqiqiy ko'rinishlari
# =============================================================================

# Quyidagi namunalar jonli sahifalardan olingan. Yozuv usuli kitobdan
# kitobga o'zgaradi va BIR SAHIFADA ham aralashadi — shuning uchun har
# bir ko'rinish alohida qamrab olinadi.

# 18-kitob: hamma javob bitta satrda, `.` bilan ajratilgan.
ANSWERS_ONE_LINE_HTML = """
<html><body><div class="entry-content">
  <p>1. Marrowfield 2. Relative 3. socialise / socialize 4. Full 5. Domestic life</p>
  <p>6. Clouds 7. Timing 8. Animal magic 9. (animal) movement 10. Dark</p>
  <p>11&amp;12. IN EITHER ORDER B C 13&amp;14. IN EITHER ORDER B D 15. c</p>
</div></body></html>
"""

# 15-kitob 1-test: `<p>` ichida bittadan, `<br>` YO'Q; sarlavha esa
# javoblar bilan bitta `<div>` ichida (15-20 shundan boshlanadi).
ANSWERS_MIXED_HTML = """
<html><body><div class="entry-content">
  <p>11. A</p>
  <p>12. B</p>
  <p>13. A</p>
  <p>14. C</p>
  <div>Timetable for Isle of Man holiday 15. river 16. 1422 17. top
       18. pass 19. steam 20. capital</div>
  <h5>Part - 4 Agricultural programme</h5>
  <p>Answer key for Agricultural programme listening test</p>
  <p>29 &amp; 30 IN EITHER ORDER B D</p>
  <ol><li>Jamieson</li><li>afternoon</li><li>communication</li>
      <li>week</li><li>10 / ten</li></ol>
  <ol start="6"><li>suit</li><li>passport</li><li>personality</li>
      <li>feedback</li><li>time</li></ol>
</div></body></html>
"""

# 19-kitob: juftlik belgisi o'z blokida, variantlar ("B D") keyingi blokda.
ANSWERS_SPLIT_GROUP_HTML = """
<html><body><div class="entry-content">
  <p>21&amp;22 IN EITHER ORDER</p>
  <p>B D</p>
  <p>23&amp;24 IN EITHER ORDER</p>
  <p>A E</p>
  <p>25. D</p>
</div></body></html>
"""

# 8-kitob: oraliq ("16 – 18") va "IN ANY ORDER" — "Choose THREE letters".
ANSWERS_RANGE_HTML = """
<html><body><div class="entry-content">
  <p>16 – 18 IN ANY ORDER C F G 19 &amp; 20 IN EITHER ORDER B E</p>
  <p>25 – 27 IN ANY ORDER B C F 28. 12,000</p>
</div></body></html>
"""


def test_answers_on_one_line_are_all_read() -> None:
    """
    Bir satrda 5 ta javob. Ilgari faqat BIRINCHI raqam o'qilib, qolgani
    uning javob matniga qo'shilib ketardi ("Clouds 7. Timing 8. …").
    """
    answers = parse_answer_page(ANSWERS_ONE_LINE_HTML)
    assert answers[1] == ["Marrowfield"]
    assert answers[3] == ["socialise", "socialize"]
    assert answers[6] == ["Clouds"]
    assert answers[10] == ["Dark"]
    assert answers[15] == ["c"]


def test_answers_need_not_be_wrapped_in_br() -> None:
    """15-kitobda javoblar alohida `<p>` larda, `<br>` umuman yo'q."""
    answers = parse_answer_page(ANSWERS_MIXED_HTML)
    assert answers[11] == ["A"]
    assert answers[14] == ["C"]


def test_inline_heading_before_the_first_answer_is_not_an_answer() -> None:
    """"Timetable for Isle of Man holiday" — sarlavha, birinchi javob emas."""
    answers = parse_answer_page(ANSWERS_MIXED_HTML)
    assert answers[15] == ["river"]
    assert answers[20] == ["capital"]


def test_part_heading_is_not_taken_as_an_answer() -> None:
    """`Part - 4 …` va "Answer key for …" javob bloklari orasida turadi."""
    answers = parse_answer_page(ANSWERS_MIXED_HTML)
    assert all(
        "Agricultural" not in variant
        for variants in answers.values()
        for variant in variants
    )


def test_value_starting_with_a_digit_is_not_read_as_a_number() -> None:
    """
    `<li>10 / ten</li>` — bu 5-savolning javobi, 10-savol emas.

    Ilgari "10 / ten" raqamli satr deb o'qilib, 10-javobning ustiga
    yozilardi va 5-javob umuman yo'qolardi.
    """
    answers = parse_answer_page(ANSWERS_MIXED_HTML)
    assert answers[5] == ["10", "ten"]
    assert answers[10] == ["time"]


def test_ordered_list_without_start_begins_at_one() -> None:
    answers = parse_answer_page(ANSWERS_MIXED_HTML)
    assert [answers[n] for n in (1, 2, 3, 4)] == [
        ["Jamieson"], ["afternoon"], ["communication"], ["week"],
    ]


def test_group_values_may_come_in_the_next_block() -> None:
    """Juftlik belgisi va variantlari alohida bloklarda turadi."""
    answers = parse_answer_page(ANSWERS_SPLIT_GROUP_HTML)
    assert answers[21] == ["B", "D"]
    assert answers[22] == ["B", "D"]
    assert answers[23] == ["A", "E"]
    assert answers[24] == ["A", "E"]


def test_range_group_shares_its_letters() -> None:
    """`16 – 18 IN ANY ORDER C F G` — uchalasi ham C, F yoki G ni oladi."""
    answers = parse_answer_page(ANSWERS_RANGE_HTML)
    for number in (16, 17, 18):
        assert answers[number] == ["C", "F", "G"]
    for number in (19, 20):
        assert answers[number] == ["B", "E"]
    for number in (25, 26, 27):
        assert answers[number] == ["B", "C", "F"]
    assert answers[28] == ["12,000"]


def test_hyphen_is_only_a_range_with_an_order_marker() -> None:
    """
    Chiziqcha faqat "IN EITHER/ANY ORDER" bilan oraliq. Aks holda
    javob matnidagi "10-12" kabi yozuv oraliq bo'lib qolardi.
    """
    html = (
        '<html><body><div class="entry-content">'
        "<p>5. 10-12</p><p>6. 14</p>"
        "</div></body></html>"
    )
    answers = parse_answer_page(html)
    assert answers[5] == ["10-12"]
    assert answers[6] == ["14"]


def test_group_with_a_single_answer_covers_every_member() -> None:
    """
    Manbada guruh uchun bitta javob berilishi mumkin (9-kitob 4-test:
    `5 & 6 IN EITHER ORDER B`). Ikkala raqam ham shuni qabul qiladi.
    """
    html = (
        '<html><body><div class="entry-content">'
        "<p>5 &amp; 6 IN EITHER ORDER B</p>"
        "</div></body></html>"
    )
    answers = parse_answer_page(html)
    assert answers[5] == ["B"]
    assert answers[6] == ["B"]


def test_ambiguous_group_is_dropped_rather_than_guessed() -> None:
    """
    2-kitob 4-test: `16 – 18 IN ANY ORDER walking boots socks long trousers`.

    Uchta a'zo uchun beshta so'z, ajratgich yo'q — qaysi so'z qaysi
    javob ekani bilinmaydi. Taxmin qilib, o'quvchining to'g'ri javobini
    xato deb belgilagandan ko'ra bu savollarni tashlagan yaxshi.
    """
    html = (
        '<html><body><div class="entry-content">'
        "<p>16 – 18 IN ANY ORDER walking boots socks long trousers "
        "19 &amp; 20 IN EITHER ORDER (venomous/poisonous) snakes "
        "(certain) plants</p>"
        "</div></body></html>"
    )
    answers = parse_answer_page(html)
    assert 16 not in answers and 17 not in answers and 18 not in answers
    # Qavslar bilan ajratilgani o'qiladi — bu yerda taxmin yo'q.
    # "IN EITHER ORDER" bo'lgani uchun ikkala raqam ham ikkala javobni oladi.
    assert answers[19] == ["(venomous/poisonous) snakes", "(certain) plants"]
    assert answers[20] == ["(venomous/poisonous) snakes", "(certain) plants"]


def test_ordered_lists_outside_the_content_are_ignored() -> None:
    """
    Menyu va footerda ham `<ol>` bor. Ular hisobga olinsa, 1-kitobning
    42 ta `<li>` si 40 ta javobdan ustun kelardi.
    """
    html = """
    <html><body>
      <nav><ol start="31"><li>menu item</li><li>another item</li></ol></nav>
      <div class="entry-content">
        <ol start="31"><li>walls</li><li>son</li></ol>
      </div>
      <footer><ol start="1"><li>footer link</li></ol></footer>
    </body></html>
    """
    answers = parse_answer_page(html)
    assert answers[31] == ["walls"]
    assert answers[32] == ["son"]
    assert 1 not in answers


def test_plural_parenthesis_is_accepted_both_ways() -> None:
    """`wire(s)` — "wire" ham, "wires" ham to'g'ri javob."""
    html = (
        '<html><body><div class="entry-content">'
        "<p>33. wire(s)</p><p>34. fish(es)</p><p>35. 30 (thirty)</p>"
        "</div></body></html>"
    )
    answers = parse_answer_page(html)
    assert answers[33] == ["wire", "wires"]
    assert answers[34] == ["fish", "fishes"]
    # Sondan keyingi qavs ko'plik emas — taxmin qilinmaydi.
    assert answers[35] == ["30"]
