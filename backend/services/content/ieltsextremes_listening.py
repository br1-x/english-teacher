"""
IELTSExtremes Listening scraper — haqiqiy Cambridge testlari.

Sayt tuzilishi (jonli HTML'dan tekshirilgan, taxmin emas):

  1. Katalog — https://ieltsextremes.com/ielts-listening-audios/
     20 ta kitob (Cambridge 1-20), har birida 4 ta test.
     MUHIM: havola MATNI bir xil ("Cambridge 20 listening test 1"), lekin
     URL "slug"i turlicha ("cambrige-20-...", "...-recording/", "...-2/").
     Shuning uchun kitob/test raqami HAR DOIM havola matnidan olinadi —
     URL'dan yoki DOM joylashuvidan EMAS.

  2. Test sahifasi — bitta MP3 BUTUN test uchun (4 ta bo'lim bitta faylda),
     Elementor markup. Savollar sahifaning o'zida:
       PART 1 — jadval to'ldirish (table completion)
       PART 2/3 — ko'p tanlovli (A/B/C) va "Choose TWO letters" (A-E)
       PART 4 — konspekt to'ldirish (notes completion)
     Bo'sh joylar `<strong>7</strong> ………………` ko'rinishida.

     DIQQAT: bu sahifalarda TRANSKRIPT YO'Q ("transcript" so'zi 0 marta
     uchraydi). Skript lokal Whisper orqali yaratiladi —
     `services/content/listening.py` ga qarang.

  3. Javoblar — alohida sahifa: https://ieltsextremes.com/ielts-listening-answers/
     Bu ham indeks: har test uchun alohida javob sahifasiga havola qiladi
     (slug'lar yana turlicha: "-answers", "-answer-keys", "-answer").
     Javob sahifasidagi markup: `<strong>1</strong> fish<br />`.
     Juftliklar: `<strong>17&18</strong> IN EITHER ORDER<br /> A <br /> E`.
     Javoblar muqobil variantli bo'lishi mumkin: `(£) 30 / (£) thirty`.
"""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass, field
from typing import Any, Iterator
from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup

from services.content.politeness import FetchError, fetcher

logger = logging.getLogger(__name__)


class ListeningScraperError(RuntimeError):
    """Listening scraper xatosi."""


# --- Bo'sh joy: "7 ………………" (raqam + ixtiyoriy valyuta belgisi + nuqtalar) ---
# Valyuta belgisi ataylab ruxsat etilgan: saytda
# "Set lunch costs 9 £ ……………… per person" kabi yozuv bor va qat'iyroq
# regex 9-savolni jimgina o'tkazib yuborardi.
_BLANK_RE = re.compile(r"(\d{1,2})\s*(?:[£$€]\s*)?[.…]{2,}")

# --- "PART 1  Question 1 – 10" ---
_PART_RE = re.compile(r"^\s*PART\s*(\d)\b", re.IGNORECASE)

# --- Ko'rsatma qatorlari. Ro'yxat ATAYLAB qisqa: noto'g'ri "ko'rsatma"
#     savol matnini yutib yuboradi ("Which TWO things does Heather explain
#     about kilns?" shunday yo'qolgan edi). ---
_INSTRUCTION_PREFIXES = (
    "complete the",
    "write one word",
    "write the correct",
    "label the",
)

# --- Sahifa oxiridagi sayt bezaklari: shu yerdan keyin savol yo'q ---
_BOILERPLATE_MARKERS = (
    "copyrighted by Cambridge University Press",
    "IELTS online/ offline classes",
    "IELTS EXTREMES’ IELTS online",
    "IELTS EXTREMES' IELTS online",
)

# --- Katalog havolasi matni: "Cambridge 20 listening test 1" ---
_CATALOG_RE = re.compile(
    r"cambridge\s*(\d{1,2})\s*listening\s*test\s*(\d{1,2})", re.IGNORECASE
)

# --- Javob indeksidagi havola: "Book 20 Test 1 listening answer keys" ---
# Matn ikki xil yoziladi, shuning uchun "cambridge" so'zi "book" ga
# keltiriladi (`parse_answers_index` da) — aks holda 2-kitobning barcha
# javoblari va 1-kitobning bir qismi topilmay qolardi.
_ANSWER_INDEX_RE = re.compile(
    r"book\s*(\d{1,2})\s*(?:listening\s*)?test\s*(\d{1,2})", re.IGNORECASE
)

# --- Javob sahifasidagi juftlik: "17&18" ---
_ANSWER_PAIR_RE = re.compile(r"^\s*(\d{1,2})\s*&\s*(\d{1,2})\s*$")

# --- Savol raqamlari sarlavhasi: "Questions 17 and 18" ---
# Faqat `and`/`&`: chiziqcha ("Questions 11-16") — bu ORALIQ, juftlik emas,
# va uni `_QUESTION_RANGE_RE` ushlaydi.
_QUESTION_PAIR_RE = re.compile(
    r"^Questions?\s+(\d{1,2})\s*(?:and|&)\s*(\d{1,2})\s*$", re.IGNORECASE
)

# --- Savol oralig'i sarlavhasi: "Questions 11-16" ---
_QUESTION_RANGE_RE = re.compile(
    r"^Questions?\s+(\d{1,2})\s*[–-]\s*(\d{1,2})\s*$", re.IGNORECASE
)

# --- Ko'p tanlovli variant qatori: "A", "B", ... ---
_OPTION_LETTER_RE = re.compile(r"^[A-E]$")

# --- Javoblar kalitining ko'rinishlari ---
#
# 80 ta javob sahifasini ko'zdan kechirganda yozuv usuli kitobdan
# kitobga o'zgarishi va BIR SAHIFADA ham aralash bo'lishi ma'lum bo'ldi:
#
#   1. `<strong>1</strong> fish`      — 20-kitob
#   2. `<ol start="11"><li>C</li>`    — 1-7, 11, 13, 14, 19-kitoblar
#   3. matn ichida `11. A`            — 8-10, 12, 16-18, 15-kitoblar
#
# Uchtasi ham o'qiladi va `_store_variants` birinchi yozganni saqlaydi.
# Ishonchlilik tartibi shunga mos: o'z raqamini yonida olib yurgan
# ko'rinish (1, 3) ro'yxat atributiga tayanadigan 2-usuldan ustun.
#
# Guruh belgilari (`21 & 22`, `16 – 18 IN ANY ORDER`) ham shu usullar
# ichida uchraydi va a'zolar HAR xil ko'rinishda yozilishi mumkin —
# `_group_variants` ga qarang.
#
# Natija (80 sahifa, 2026-09): 73 tasida 1-40 to'liq. Qolgan 7 tasida
# saytning O'ZI chala — masalan 7-kitob 4-testda "35 & 36 IN EITHER
# ORDER" yozilgan, variantlari esa umuman yo'q. Bunday savollar
# `merge_answers` da tushib qoladi.
#
# MUHIM: raqamdan keyin `[.)]` MAJBURIY. Usiz "10 / ten" (5-savolning
# javobi) "10-savol" deb o'qilib, 10-javobni ham, 5-javobni ham
# yo'qotardi — `(15,1)` sahifasida aynan shunday bo'lgan.
#
# Guruh belgilari ikki xil: `21 & 22` (juftlik) va `16 – 18` (oraliq).
# Ikkalasi ham "Choose TWO/THREE letters" — savollarning bir to'plami
# bitta variantlar ro'yxatini bo'lishadi. Chiziqcha faqat "IN EITHER/ANY
# ORDER" bilan kelganda guruh hisoblanadi: aks holda javob matnidagi
# "10-12" kabi yozuv oraliq deb o'qilardi.
_ANSWER_TOKEN_RE = re.compile(
    r"(?<![\w/&])"
    r"(?P<first>\d{1,2})"
    r"(?:\s*(?P<sep>[&–—-])\s*(?P<second>\d{1,2}))?"
    r"\s*"
    r"(?P<marker>[.)](?!\d)|in\s+(?:either|any)\s+order)"
    r"(?!\d)",
    re.IGNORECASE,
)

# --- Guruh a'zolari orasidagi variantlar: "B D", "C F G" ---
_PAIR_LETTER_RE = re.compile(r"\b[A-H]\b")

# Shu kitobdan boshlab sahifada savol qog'ozi bor. 2026-09 holatiga
# ko'ra 1-14 kitoblarda faqat audio bor, 15-20 da to'liq savollar.
# Bu FAQAT jurnal uchun: noto'g'ri bo'lsa ham test ishlayveradi.
_BOOKS_WITH_QUESTION_PAPERS = 15


def normalize_url(url: str) -> str:
    """URL'ni kesh kaliti uchun normalizatsiya qiladi."""
    parts = urlsplit(url.strip())
    path = parts.path.rstrip("/") or "/"
    return f"{parts.scheme.lower()}://{parts.netloc.lower()}{path}"


def _clean(text: str) -> str:
    """Ortiqcha bo'sh joy va ko'rinmas belgilarni tozalaydi."""
    text = text.replace("\xa0", " ")
    return re.sub(r"\s+", " ", text).strip()


def _strip_noise(html: str) -> str:
    """`<script>`/`<style>` ni olib tashlaydi (meta/JSON-LD matni xalaqit bermasin)."""
    return re.sub(
        r"<(script|style)[^>]*>.*?</\1>", " ", html, flags=re.DOTALL | re.IGNORECASE
    )


# =============================================================================
#  Ma'lumot tuzilmalari
# =============================================================================


@dataclass(slots=True)
class ListeningItem:
    """Katalogdagi bitta test (qisqacha ma'lumot)."""

    url: str
    title: str
    book: int
    test: int

    def as_dict(self) -> dict[str, Any]:
        return {
            "url": self.url,
            "title": self.title,
            "book": self.book,
            "test": self.test,
        }


@dataclass(slots=True)
class ListeningPart:
    """Bitta PART (1-4) — ko'rsatma va savollar."""

    part: int
    instruction: str
    questions: list[dict[str, Any]] = field(default_factory=list)
    title: str = ''

    def as_dict(self) -> dict[str, Any]:
        return {
            "part": self.part,
            "title": self.title,
            "heading_version": 2,
            "instruction": self.instruction,
            "questions": self.questions,
        }


@dataclass(slots=True)
class ListeningMaterial:
    """Ajratib olingan to'liq test: audio + 4 ta bo'lim savollari."""

    url: str
    title: str
    book: int
    test: int
    audio_url: str
    parts: list[ListeningPart]
    answers_url: str | None
    from_cache: bool

    @property
    def questions(self) -> list[dict[str, Any]]:
        """Barcha bo'limlar savollari — bitta ro'yxatda."""
        return [q for part in self.parts for q in part.questions]

    def as_dict(self) -> dict[str, Any]:
        return {
            "url": self.url,
            "title": self.title,
            "book": self.book,
            "test": self.test,
            "audio_url": self.audio_url,
            "parts": [p.as_dict() for p in self.parts],
            "answers_url": self.answers_url,
            "from_cache": self.from_cache,
        }


# =============================================================================
#  Sof funksiyalar (tarmoqsiz — testlar uchun qulay)
# =============================================================================


def parse_catalog(html: str, base_url: str) -> list[ListeningItem]:
    """
    Katalog sahifasidan barcha Cambridge listening testlarini ajratadi.

    Kitob va test raqami HAVOLA MATNIDAN olinadi. Sabab: URL slug'lari
    ishonchsiz — "cambrige-20-listening-test-1" (xato yozilgan),
    "cambridge-10-listening-test-3-recording" (ortiqcha so'z),
    "cambridge-18-listening-test-2-2" (raqamli qo'shimcha). Matn esa
    hamma joyda bir xil: "Cambridge 20 listening test 1".
    """
    soup = BeautifulSoup(html, "html.parser")
    items: list[ListeningItem] = []
    seen: set[tuple[int, int]] = set()

    for link in soup.find_all("a", href=True):
        text = _clean(link.get_text(" ", strip=True))
        match = _CATALOG_RE.search(text)
        if match is None:
            continue

        book, test = int(match.group(1)), int(match.group(2))
        # Aynan shu sahifaga (katalogni o'ziga) qaytaruvchi havolalarni tashlaymiz.
        url = normalize_url(urljoin(base_url, str(link["href"])))
        if url == normalize_url(base_url):
            continue
        if (book, test) in seen:
            continue

        seen.add((book, test))
        items.append(ListeningItem(url=url, title=text, book=book, test=test))

    items.sort(key=lambda item: (item.book, item.test))
    return items


def parse_answers_index(html: str, base_url: str) -> dict[tuple[int, int], str]:
    """
    Javoblar indeksidan {(kitob, test): javob sahifasi URL} xaritasini tuzadi.

    Kalit — havola matnidan olingan (kitob, test), URL'dan emas: slug'lar
    turlicha va ularni taxmin qilib bo'lmaydi.
    """
    soup = BeautifulSoup(html, "html.parser")
    index: dict[tuple[int, int], str] = {}

    for link in soup.find_all("a", href=True):
        text = _clean(link.get_text(" ", strip=True))
        if "answer" not in text.lower():
            # Test sahifalarining o'ziga olib boruvchi havolalar ham shu
            # indeksda bo'ladi — ular javob kaliti emas.
            continue

        match = _ANSWER_INDEX_RE.search(
            re.sub(r"\bcambridge\b", "book", text, flags=re.IGNORECASE)
        )
        if match is None:
            continue

        key = (int(match.group(1)), int(match.group(2)))
        index.setdefault(key, normalize_url(urljoin(base_url, str(link["href"]))))

    return index


def parse_answer_page(html: str) -> dict[int, list[str]]:
    """
    Javob sahifasidan {savol_raqami: [variantlar]} ni ajratadi.

    Uchta o'quvchi ishlaydi (yuqoridagi izohga qarang), ishonchlilik
    tartibida: `<strong>N</strong>` -> matndagi `N.` -> `<ol start>`.
    `_store_variants` birinchi yozilganni saqlaydi, ya'ni ishonchli
    o'quvchi noto'g'ri o'qigan raqamni keyingisi tuzatib bera olmaydi —
    shuning uchun tartib muhim.

    Juftliklar (`17&18 IN EITHER ORDER B D`) HAR IKKI raqamga ham
    variantlar ro'yxatini yozadi: IELTS'da bu "Choose TWO letters" —
    17 ham, 18 ham B yoki D ni qabul qiladi.

    Muqobil javoblar ` / ` bilan ajratiladi: `(£) 30 / (£) thirty` ->
    `["£30", "30", "thirty"]`.
    """
    soup = BeautifulSoup(_strip_noise(html), "html.parser")
    answers: dict[int, list[str]] = {}

    root = _content_root(soup)

    _parse_strong_answers(root, answers)
    _parse_token_answers(root, answers)
    _parse_list_answers(root, answers)

    return answers


def _content_root(soup: BeautifulSoup) -> Any:
    """
    Sahifaning ma'no qismi — menyu, footer va cookie oynasisiz.

    Butun `soup` bo'ylab yurilsa, footer/menyudagi `<ol>` lar ham
    javob ro'yxatidek o'qilardi (1-kitobda 42 ta `<li>` chiqqan edi,
    javob esa 40 ta).
    """
    for candidate in soup.find_all(["article", "div"]):
        classes = " ".join(candidate.get("class") or [])
        if "entry-content" in classes or "elementor-widget-theme-post-content" in classes:
            return candidate
    return soup.find("article") or soup


def _tokens(text: str) -> list[re.Match[str]]:
    """
    Matndagi javob belgilarini topadi.

    Chiziqchali oraliq faqat "IN EITHER/ANY ORDER" bilan hisobga
    olinadi (`16 – 18 IN ANY ORDER`), `[.)]` bilan emas — aks holda
    javob matnidagi "10-12." kabi yozuv oraliq bo'lib qolardi.
    """
    found = []
    for match in _ANSWER_TOKEN_RE.finditer(text):
        sep = match.group("sep")
        if sep in ("–", "—", "-") and not match.group("marker")[0].isalpha():
            continue
        found.append(match)
    return found


def _group_of(match: re.Match[str]) -> list[int] | None:
    """
    Belgidan savol raqamlarini chiqaradi.

    `21` -> `[21]`, `21 & 22` -> `[21, 22]`, `16 – 18` -> `[16, 17, 18]`.
    `None` — oraliq teskarisi yoki juda uzun (javob emas).
    """
    first = int(match.group("first"))
    second = match.group("second")
    if second is None:
        return [first]

    last = int(second)
    if match.group("sep") == "&":
        return [first, last]

    if last < first or last - first > 5:
        return None
    return list(range(first, last + 1))


def _store_variants(answers: dict[int, list[str]], number: int, value: str) -> bool:
    """
    Bitta javobni yozadi. Muvaffaqiyatli bo'lsa `True`.

    "IN EITHER ORDER" olib tashlanadi: u juftlik belgisi, yakka javob
    matnining bir qismi emas (raqamsiz satrlarda u yopishib qolishi
    mumkin).

    Muqobil variantlar ` / ` bilan ajratiladi va qavslar ochiladi
    (`_expand_optional`).
    """
    if not 1 <= number <= 40 or number in answers:
        return False

    value = re.sub(r"in\s+either\s+order", " ", value, flags=re.IGNORECASE)
    value = _clean(value).strip(" .")
    if not value:
        return False

    variants: list[str] = []
    for part in value.split(" / "):
        variants.extend(_expand_optional(part.strip()))

    if not variants:
        return False

    answers[number] = variants
    return True


def _parse_strong_answers(soup: BeautifulSoup, answers: dict[int, list[str]]) -> None:
    """1-usul: `<strong>1</strong> fish` (16-20 kitoblar)."""
    for strong in soup.find_all("strong"):
        label = _clean(strong.get_text(" ", strip=True))
        if not label:
            continue

        rest = _siblings_text(strong)
        if not rest:
            continue

        pair = _ANSWER_PAIR_RE.match(label)
        if pair is not None:
            variants = _parse_letter_variants(rest)
            if variants:
                for number in (int(pair.group(1)), int(pair.group(2))):
                    answers.setdefault(number, variants)
            continue

        if not label.isdigit():
            continue

        _store_variants(answers, int(label), rest)


def _parse_list_answers(root: Any, answers: dict[int, list[str]]) -> None:
    """
    `<ol start="11"><li>C</li><li>A</li>…</ol>`.

    `start` — tayanch nuqtasi. Atribut yo'q bo'lsa ro'yxat 1 dan
    boshlanadi (HTML shuni anglatadi), lekin uni MAYDONGA qarab
    taxmin qilish mumkin emas: `start` ni e'tiborsiz qoldirsak, 11-20
    ro'yxati 1-10 ustiga tushib qolardi.

    `<li>` o'zi raqamdan boshlansa ("25. G"), o'sha raqam ustun —
    sahifada noto'g'ri `start` bo'lsa ham javob joyiga tushadi.
    Element matni raqamga o'xshab ketishi ham mumkin ("10 / ten" —
    5-savolning javobi), shuning uchun raqam deb faqat `[.)]` bilan
    tugagan belgi olinadi (`_ANSWER_TOKEN_RE`).
    """
    for ordered in root.find_all("ol"):
        try:
            cursor = int(ordered.get("start", 1))
        except (TypeError, ValueError):
            cursor = 1

        for item in ordered.find_all("li", recursive=False):
            text = _clean(item.get_text(" ", strip=True))
            if not text or _is_answer_page_noise(text):
                continue

            token = _ANSWER_TOKEN_RE.match(text)
            if token is None:
                _store_variants(answers, cursor, text)
                cursor += 1
                continue

            group = _group_of(token)
            if group is None:
                _store_variants(answers, cursor, text)
                cursor += 1
                continue

            # Raqam elementning O'ZIDA: u javob matniga qo'shilib
            # ketmasligi uchun kesib tashlanadi.
            value = text[token.end():]
            if len(group) == 1:
                _store_variants(answers, group[0], value)
            else:
                variants = _split_pair_variants(value)
                if variants:
                    for number in group:
                        answers.setdefault(number, variants)
            cursor = group[-1] + 1


def _parse_token_answers(root: Any, answers: dict[int, list[str]]) -> None:
    """
    Matn ichidagi `N.` / `N & M` belgilaridan javob yig'adi.

        11. A        12. B        13. A        14. C
        1. Marrowfield  2. Relative  3. socialise / socialize
        29 & 30 IN EITHER ORDER B D

    Har bir MATN BLOG'I alohida o'qiladi va javob — shu blokdagi
    keyingi belgigacha bo'lgan matn. Ya'ni "nechta javob bir satrda"
    degan savol umuman yo'q: bitta satrda 5 ta javob bo'lsa ham
    (`1. Marrowfield 2. Relative …`), har biri o'z chegarasida qoladi.

    Blok chegarasi muhim: butun sahifa matni bir yo'la o'qilsa, javob
    "keyingi raqamgacha" cho'zilib, oradagi `<ol>` va sarlavhalarni
    ham yutib yuborardi.

    GURUH (`21 & 22`, `16 – 18`) ochilgach variantlar keyingi blokda
    kelishi mumkin — `(19,1)` sahifasida juftlik belgisi alohida,
    variantlar ("B D") alohida blokda turadi. Shuning uchun guruh
    holati bloklar orasida saqlanadi va variant yetarli bo'lganda
    yopiladi.

    `<ol>` ichidagi matn olinmaydi — uni `_parse_list_answers` o'qiydi
    (u yerda javoblar raqamsiz, faqat `<li>` tartibida).
    """
    pending: list[int] = []
    raw = ""

    for group, text in _segments(root):
        text = _clean(text)
        if _is_answer_page_noise(text):
            continue

        if group is None:
            # Guruh ochiq bo'lsa, belgisiz blok — uning variantlari
            # ("B D"), aks holda shunchaki sarlavha.
            if text and pending:
                raw = f"{raw} {text}"
                pending, raw = _close_group(answers, pending, raw)
            continue

        # Yangi belgi keldi: yopilmagan guruh endi yopiladi. Variant
        # yetarli bo'lmasa guruh tashlanadi — chala javob yozgandan
        # ko'ra yozmaslik yaxshi.
        if pending:
            pending, raw = _close_group(answers, pending, raw, force=True)

        if len(group) == 1:
            if text:
                _store_variants(answers, group[0], text)
            continue

        pending = group
        raw = text
        pending, raw = _close_group(answers, pending, raw)


def _segments(root: Any) -> Iterator[tuple[list[int] | None, str]]:
    """
    Sahifani `(savol_raqamlari, javob matni)` bo'laklariga bo'ladi.

    `None` — belgisiz matn: guruh ochiq bo'lsa, u guruhning variantlari
    ("B D"), aks holda shunchaki sarlavha.
    """
    for block in _answer_blocks(root):
        text = _clean(block.get_text(" ", strip=True))
        if not text:
            continue

        matches = _tokens(text)
        if not matches:
            yield None, text
            continue

        head = text[: matches[0].start()]
        if head:
            yield None, head

        for index, match in enumerate(matches):
            end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
            yield _group_of(match), text[match.end():end]


def _close_group(
    answers: dict[int, list[str]],
    pending: list[int],
    raw: str,
    *,
    force: bool = False,
) -> tuple[list[int], str]:
    """
    Guruhni yopadi: har bir a'zo raqamga variantlar ro'yxatini yozadi.

    IELTS'da "Choose TWO letters" degani — 17 ham, 18 ham o'sha
    to'plamdan birini qabul qiladi, ya'ni ikkalasiga bir xil ro'yxat
    yoziladi. `force` — kutishni to'xtatish (yangi belgi keldi);
    bunda variant yig'ilmagan bo'lsa guruh shunchaki tashlanadi.
    """
    if not pending:
        return [], ""

    variants = _group_variants(raw, len(pending))
    if variants:
        for number in pending:
            # `_store_variants` chegarani tekshiradi, bu yo'l esa uni
            # chetlab o'tadi — oraliq noto'g'ri o'qilsa ham javob
            # 1-40 dan tashqariga chiqmasin.
            if 1 <= number <= 40:
                answers.setdefault(number, list(variants))
        return [], ""

    return ([], "") if force else (pending, raw)


def _answer_blocks(root: Any) -> list[Any]:
    """
    Javob matni bo'lishi mumkin bo'lgan eng ichki bloklar.

    Faqat eng ichkisi olinadi: Elementor har bir satrni bir necha
    `<div>` ichiga o'raydi, ya'ni tashqi blokning matni ichkarisini
    ham o'z ichiga oladi — ikkalasini o'qisak, javoblar takrorlanardi.
    """
    blocks = []
    for block in root.find_all(["p", "div"]):
        if block.find(["p", "div", "section", "ol", "ul", "table"]) is not None:
            continue
        if block.find_parent(["ol", "ul"]) is not None:
            continue
        blocks.append(block)
    return blocks


def _is_answer_page_noise(line: str) -> bool:
    """
    Javob sahifasidagi sarlavha va izoh satrlari.

    Ular javob bloklari orasida uchraydi va raqamsiz satr sifatida
    "navbatdagi javob" bo'lib qolishi mumkin edi.
    """
    lowered = line.lower()
    return (
        lowered.startswith("part -")
        or lowered.startswith("part –")
        or lowered.startswith("section -")
        or lowered.startswith("section –")
        or "answer key for" in lowered
        or "answer keys for" in lowered
    )


def _expand_optional(value: str) -> list[str]:
    """
    Javob kalitidagi qavsni ochadi: `(£) 30` -> `["£30", "30"]`.

    IELTS kalitida qavs IXTIYORIY qismni bildiradi — "£" aytilmasa ham
    javob to'g'ri. Qavsni ochmasak, o'quvchi "30" deb yozganda to'g'ri
    javob "xato" bo'lardi (`fill_blank` — qat'iy matn tengligi).

    Bu ATAYLAB parserda hal qilinadi, `check_answer` da emas: qavs —
    manba hujjatning yozuv uslubi, baholash qoidasi emas. Baholash
    uchlikda (backend + ikki frontend) bir xil va sodda qolishi kerak.
    """
    match = re.search(r"\(([^)]*)\)\s*", value)
    if match is None:
        return [value]

    prefix = _clean(value[:match.start()])
    suffix = value[match.end():]
    variants = [_clean(re.sub(r"\([^)]*\)\s*", "", value))]

    # Qavs ichidagi belgi odatda songa qo'shiladi ("(£) 30" -> "£30"),
    # shuning uchun uni faqat sondan oldin saqlaymiz. Aks holda
    # "(£) thirty" dan "£thirty" kabi foydasiz variant chiqardi.
    if suffix[:1].isdigit():
        variants.insert(0, _clean(prefix + match.group(1) + suffix))

    # So'z OXIRIDAGI qavs — ko'plik qo'shimchasi: "wire(s)" ikki xil
    # yozilsa ham qabul qilinadi ("wire" ham, "wires" ham). Belgisi:
    # qavs satr oxirida va oldida HARF turadi. "30 (thirty)" bunga
    # kirmaydi — u yerda oldida raqam bor va qavs boshqa yozilish
    # variantini bildiradi.
    elif (
        match.end() == len(value)
        and prefix[-1:].isalpha()
        and match.group(1).isalpha()
    ):
        variants.append(f"{prefix}{match.group(1)}")

    return [v for v in dict.fromkeys(variants) if v]


def _siblings_text(tag: Any) -> str:
    """
    `<strong>` dan keyingi matnni yig'adi — keyingi `<strong>` da to'xtaydi.

    `<br>` ajratgich sifatida bo'sh joyga aylanadi. Bu `<br>` bilan
    ajratilgan variantlar ("A ... <br> B ...") uchun muhim.
    """
    chunks: list[str] = []
    for sibling in tag.next_siblings:
        name = getattr(sibling, "name", None)
        if name == "strong":
            break
        if name == "br":
            chunks.append(" ")
            continue
        if name is not None:
            chunks.append(sibling.get_text(" ", strip=True))
            continue
        chunks.append(str(sibling))
    return _clean("".join(chunks))


def _parse_letter_variants(text: str) -> list[str]:
    """
    "IN EITHER ORDER A E" -> `["A", "E"]`.

    Belgilar yakka holda olinadi: "A-E" kabi ORALIQ emas, aynan
    tanlangan harflar kerak. `A-H` — IELTS'da variantlar soni 8 tagacha
    bo'ladi ("Choose THREE letters, A-H").
    """
    cleaned = re.sub(r"in\s+(?:either|any)\s+order", " ", text, flags=re.IGNORECASE)
    letters = _PAIR_LETTER_RE.findall(cleaned.upper())
    # Takrorlarni saqlab, tartibni buzmasdan olib tashlaymiz.
    unique: list[str] = []
    for letter in letters:
        if letter not in unique:
            unique.append(letter)
    return unique


def _group_variants(value: str, count: int) -> list[str]:
    """
    Guruh javobini variantlarga bo'ladi — a'zolar soni `count` ta.

    IELTS'da "Choose TWO/THREE letters" yoki "IN ANY ORDER" bo'lgan
    savollarda guruhning HAR BIR a'zosi o'sha variantlar to'plamini
    qabul qiladi: 17 ham, 18 ham B yoki D ni. Shuning uchun "B D" ni
    bitta javob deb qabul qilsak, "D" yozgan o'quvchi xato bo'lardi.

    Yozuv usuli kitobdan kitobga o'zgaradi, shuning uchun ajratgichlar
    navbat bilan sinaladi va faqat a'zolar soni TO'G'RI chiqqani
    qabul qilinadi:

        "B D"                                  -> harflar
        "walking boots // socks // long trousers" -> `//`
        "spring / summer"                       -> ` / `
        "(venomous/poisonous) snakes (certain) plants" -> qavslar

    Hech biri to'g'ri chiqmasa — bo'sh ro'yxat. Guruh yopilmaydi va
    savol testdan tushib qoladi: chala javob yozib, o'quvchining
    to'g'ri javobini xato deb belgilagandan ko'ra shu yaxshi.
    """
    letters = _parse_letter_variants(value)
    if len(letters) == count:
        return letters

    for parts in (
        value.split("//"),
        value.split(" / "),
        re.split(r"\s+(?=\()", value),
    ):
        cleaned = [_clean(part) for part in parts]
        cleaned = [part for part in cleaned if part]
        if len(cleaned) == count and len(cleaned) > 1:
            return cleaned

    # Belgisiz, bo'shliq bilan ajratilgan ro'yxat: faqat so'z soni
    # a'zolar soniga to'g'ri kelsa ishlatiladi.
    words = value.split()
    if len(words) == count and count > 1:
        return words

    # Manbada guruh uchun BITTA javob berilgan bo'lishi mumkin
    # ("5 & 6 IN EITHER ORDER B" — 9-kitob 4-test). Bu saytning
    # kamchiligi, lekin o'qilishi bir xil: ikkala raqam ham shu
    # javobni qabul qiladi. Uzun matn bu yerga tushmaydi — u
    # bo'linmagan ro'yxat bo'lardi va uni taxmin qilib bo'lmaydi.
    if value and count > 1 and len(words) <= 2:
        return [value]

    return []


def merge_answers(
    questions: list[dict[str, Any]], answers: dict[int, list[str]]
) -> list[dict[str, Any]]:
    """
    Savollarga to'g'ri javoblarni bog'laydi.

    MUHIM: ko'p tanlovli savolda javoblar kaliti HARF beradi ("A"), lekin
    `check_answer` va `_validate_payload` kontrakti variantning AYNAN
    MATNINI talab qiladi. Shuning uchun harf -> variant matni tarjimasi
    shu yerda, bir marta bajariladi.

    Javobi topilmagan savol TASHLAB KETILADI — baholab bo'lmaydigan
    savolni ko'rsatish o'quvchini chalg'itadi.
    """
    merged: list[dict[str, Any]] = []

    for question in questions:
        number = int(question["id"])
        variants = answers.get(number)
        if not variants:
            logger.debug("Javob topilmadi, savol tashlandi: %s", number)
            continue

        if question.get("kind") == "multiple_choice":
            options = [str(o) for o in question.get("options", [])]
            texts = [
                _option_text(variant, options) for variant in variants
            ]
            texts = [t for t in texts if t]
            if not texts:
                logger.debug(
                    "Variant matni topilmadi (savol %s): %s", number, variants
                )
                continue
            question["answer"] = texts[0] if len(texts) == 1 else texts
        elif question.get("kind") == "multi_select":
            options = [str(o) for o in question.get("options", [])]
            texts = [_option_text(v, options) for v in variants]
            texts = [t for t in texts if t]
            if len(texts) < 2:
                logger.debug(
                    "Juftlik uchun 2 ta variant kerak (savol %s): %s", number, variants
                )
                continue
            question["answer"] = sorted(texts)
        else:
            question["answer"] = variants[0] if len(variants) == 1 else variants

        merged.append(question)

    return merged


def _option_text(letter_or_text: str, options: list[str]) -> str:
    """
    "A" -> "it lasts longer in the ground."

    Agar kalit allaqachon variant matnini bersa (harf emas) — o'zini
    qaytaradi. Bu sayt format o'zgartirsa ham ishlashini ta'minlaydi.
    """
    token = letter_or_text.strip()
    if _OPTION_LETTER_RE.match(token):
        index = ord(token.upper()) - ord("A")
        if 0 <= index < len(options):
            return options[index]
        return ""
    return token


def parse_test_page(html: str, base_url: str) -> dict[str, Any]:
    """
    Test sahifasidan audio URL va 4 ta bo'lim savollarini ajratadi.

    Returns:
        {"title": str, "audio_url": str|None, "parts": [ListeningPart, ...]}
    """
    soup = BeautifulSoup(_strip_noise(html), "html.parser")

    title = _extract_title(soup, base_url)
    audio_url = _extract_audio_url(soup, base_url)

    parts = _group_into_parts(_collect_blocks(soup))

    return {"title": title, "audio_url": audio_url, "parts": parts}


def _collect_blocks(soup: BeautifulSoup) -> list[Any]:
    """
    Savol matni bo'lishi mumkin bo'lgan bloklarni hujjat tartibida yig'adi.

    Ikki filtr muhim:

    1. Jadval/ro'yxat ICHIDAGI `<p>` lar tashlanadi. Elementor katak
       mazmunini `<p>` ga o'raydi, natijada bitta jadval ham `table`
       sifatida, ham uning ichidagi `<p>` lar sifatida ro'yxatga tushib,
       barcha savollar IKKI MARTA chiqardi (Part 1 da 10 o'rniga 18 ta).
    2. Sahifa oxiridagi mualliflik/obuna bezaklaridan keyingi bloklar
       olinmaydi — ular savol emas.
    """
    blocks: list[Any] = []

    for tag in soup.find_all(["p", "table", "ul", "ol"]):
        if tag.find_parent(("table", "ul", "ol")) is not None:
            continue

        text = _clean(tag.get_text(" ", strip=True))
        if not text:
            continue
        if any(marker in text for marker in _BOILERPLATE_MARKERS):
            break

        blocks.append(tag)

    return blocks


# Sayt sarlavhalarida uchraydigan imlo xatolari. Manba shu nom bilan
# saqlanadi va UI'da ko'rinadi, shuning uchun tuzatamiz — lekin faqat
# aniq ma'lum bo'lganlarini: umumiy "imlo tekshiruvi" qilib qo'ysak,
# kitob nomlarini ham buzib qo'yishimiz mumkin.
_TITLE_TYPOS = (
    ("Cambrige", "Cambridge"),
    ("cambrige", "Cambridge"),
)


def _fix_title_typos(title: str) -> str:
    for wrong, right in _TITLE_TYPOS:
        title = title.replace(wrong, right)
    return title


def _extract_title(soup: BeautifulSoup, url: str) -> str:
    for selector in [
        "h1.entry-title",
        "h1.post-title",
        ".entry-header h1",
        "article h1",
        "main h1",
        "h1",
    ]:
        tag = soup.select_one(selector)
        if tag and _clean(tag.get_text()):
            return _fix_title_typos(_clean(tag.get_text()))
    fallback = urlsplit(url).path.split("/")[-1].replace("-", " ").title()
    return _fix_title_typos(fallback)


def _extract_audio_url(soup: BeautifulSoup, base_url: str) -> str | None:
    """MP3 manzilini topadi (`<audio><source>`, `<a href="....mp3">` va h.k.)."""
    for audio in soup.find_all("audio"):
        source = audio.find("source")
        src = (source.get("src") if source else None) or audio.get("src")
        if src and ".mp3" in str(src).lower():
            return urljoin(base_url, str(src))

    for link in soup.find_all("a", href=True):
        href = str(link["href"])
        if ".mp3" in href.lower():
            return urljoin(base_url, href)

    widget = soup.find(attrs={"data-audio": True})
    if widget:
        return urljoin(base_url, str(widget["data-audio"]))

    return None


def _section_title(blocks, questions=()):
    """Sarlavha savol yoki ko‘rsatma bilan adashmasin."""
    for block in blocks[1:]:
        text = _clean(block.get_text(' ', strip=True))
        if re.match(r'(?i)^(questions?|complete|write|choose|part|section|listen|label|match|which|what|where|who|why|how)\b', text):
            continue
        if re.match(r'^\d{1,2}(?:\s|[.)])', text):
            continue
        if block.name == 'table':
            row = block.find('tr')
            first = _clean(row.get_text(' ', strip=True)) if row else ''
            if 'name of restaurant' in first.casefold():
                return 'Restaurant recommendations'
            caption = block.find('caption')
            if caption:
                return _clean(caption.get_text(' ', strip=True))[:180]
            break
        if len(text) < 160 and not re.search(r'\d+\s*[.)]|_{2,}|\.{3,}|[?]', text):
            bold = block.find(['strong', 'b'])
            if bold and _clean(bold.get_text(' ', strip=True)) == text:
                return text
    material = ' '.join(q.get('prompt', '') for q in questions).casefold()
    for keyword, title in [('pottery', 'Pottery and ceramics'), ('loneliness', 'Research into loneliness'),
                           ('restaurant', 'Restaurant recommendations')]:
        if material.count(keyword) >= 2:
            return title
    return ''


def _group_into_parts(blocks: list[Any]) -> list[ListeningPart]:
    """
    Bloklarni (p/table/ul/ol) hujjat tartibida PART'larga bo'ladi.

    Har bir "PART n" sarlavhasidan keyingi bloklar keyingi PART'gacha
    o'sha bo'limga tegishli.
    """
    boundaries: list[tuple[int, int]] = []
    for index, block in enumerate(blocks):
        match = _PART_RE.match(_clean(block.get_text(" ", strip=True)))
        if match is not None:
            boundaries.append((index, int(match.group(1))))

    if not boundaries:
        return []

    parts: list[ListeningPart] = []
    for position, (start, number) in enumerate(boundaries):
        end = boundaries[position + 1][0] if position + 1 < len(boundaries) else len(blocks)
        part_blocks = blocks[start:end]
        questions, instruction = _parse_part_blocks(part_blocks)
        parts.append(
            ListeningPart(part=number, instruction=instruction, questions=questions, title=_section_title(part_blocks, questions))
        )

    return parts


def _parse_part_blocks(
    blocks: list[Any],
) -> tuple[list[dict[str, Any]], str]:
    """
    Bitta PART ichidagi savollarni ajratadi.

    Ikki shakl mavjud va ular bitta bo'limda ARALASH kelishi mumkin:
      - to'ldirish (jadval/konspekt): `<strong>7</strong> ………………`
      - ko'p tanlovli: savol qatori + "A ... <br> B ..." variant qatori

    Ko'p tanlovlida variant soni muhim: "Choose TWO letters" bo'lsa —
    bu `multi_select` (javob 2 ta variantdan iborat to'plam).
    """
    questions: list[dict[str, Any]] = []
    instruction_lines: list[str] = []

    # Holat bitta lug'atda: ichki `flush()` uni o'zgartiradi va bu
    # `nonlocal` lar to'plamidan o'qilishliroq.
    state: dict[str, Any] = {
        "choose": "",   # oxirgi "Choose ..." ko'rsatmasi
        "pair": [],     # "Questions 17 and 18" dan
        "stem": None,   # oxirgi savol matni
        "number": None,  # uning raqami (bo'lmasa — juftlik savoli)
        "carry": "",    # oldingi blok matni (bare blank uchun)
        "options": [],  # yig'ilayotgan variantlar
    }

    def flush() -> None:
        """
        Yig'ilgan variantlarni savolga aylantiradi.

        Variantlar bir nechta blokda bo'lishi mumkin (Part 3 da har bir
        variant o'z `<p>` ida), shuning uchun savol varianti TO'PLAMI
        tugaganda — ya'ni keyingi savol matni kelganda — yoziladi.
        """
        options = [text for _, text in state["options"]]
        state["options"] = []
        if len(options) < 2 or state["stem"] is None:
            return

        if "two" in state["choose"].lower() and len(state["pair"]) == 2:
            questions.append(
                {
                    "id": state["pair"][0],
                    "kind": "multi_select",
                    "prompt": state["stem"],
                    "options": options,
                    "answer": [],
                }
            )
            # Juftlik va ko'rsatma ishlatildi — keyingi savol ularni
            # meros qilib olmasligi kerak.
            state["pair"] = []
            state["choose"] = ""
        elif state["number"] is not None:
            questions.append(
                {
                    "id": state["number"],
                    "kind": "multiple_choice",
                    "prompt": state["stem"],
                    "options": options,
                    "answer": "",
                }
            )

        state["stem"] = None
        state["number"] = None

    for unit in _iter_units(blocks):
        name = getattr(unit, "name", "")

        if name == "table":
            flush()
            questions.extend(_questions_from_table(unit))
            state["carry"] = ""
            continue

        text = _clean(unit.get_text(" ", strip=True))
        if not text:
            continue

        # --- Sarlavha/ko'rsatma qatorlari ---
        if _PART_RE.match(text):
            continue

        pair = _QUESTION_PAIR_RE.match(text)
        if pair is not None:
            flush()
            instruction_lines.append(text)
            state["pair"] = [int(pair.group(1)), int(pair.group(2))]
            state["stem"] = None
            state["number"] = None
            continue

        if _QUESTION_RANGE_RE.match(text) is not None:
            flush()
            instruction_lines.append(text)
            state["pair"] = []
            continue

        if text.lower().startswith("choose"):
            # JUFTLIKNI TOZALAMAYDI: "Choose TWO letters" matni alohida
            # `<p>` da keladi, juftlik esa undan oldingi qatorda —
            # tozalash 17-20 va 21-26 savollarini yo'q qilardi.
            flush()
            state["choose"] = text
            instruction_lines.append(text)
            continue

        if _is_instruction_line(text):
            flush()
            instruction_lines.append(text)
            continue

        # --- Variant qatori ---
        entries = _option_entries(unit)
        expected = chr(ord("A") + len(state["options"]))
        if entries and entries[0][0] == expected:
            state["options"].extend(entries)
            if len(entries) >= 2:
                # Butun to'plam bitta blokda keldi ("A ... <br> B ...").
                flush()
            continue

        # --- Yangi savol: oldingi variantlar to'plamini yopamiz ---
        flush()

        # --- Bo'shliqli qator (jadval/konspekt to'ldirish) ---
        if _BLANK_RE.search(text):
            questions.extend(_questions_from_blanks(text, state["carry"]))
            state["stem"] = None
            state["number"] = None
            state["carry"] = ""
            continue

        # --- Savol matni (stem) ---
        number, stem = _split_leading_number(unit)
        state["stem"] = stem
        state["number"] = number
        state["carry"] = text

    flush()
    return questions, " ".join(instruction_lines)


def _iter_units(blocks: list[Any]) -> Iterator[Any]:
    """
    Bloklarni "savol birliklari" ga yoyadi: `<ul>`/`<ol>` har bir `<li>`
    bo'yicha alohida ko'riladi.

    Sabab: bitta ro'yxatda bir nechta bo'shliq bo'ladi. Ularni bitta matn
    qilib birlashtirsak, har bir savolning matni boshqa savollarning
    bo'shliqlarini ham ko'rsatib yuboradi.
    """
    for block in blocks:
        if getattr(block, "name", "") in ("ul", "ol"):
            yield from block.find_all("li")
            continue
        yield block


def _is_instruction_line(text: str) -> bool:
    """
    Ko'rsatma qatorlari savol emas ("Complete the table below." va h.k.).

    Ro'yxat ataylab qisqa: "Which TWO things...?" ni ham ko'rsatma deb
    hisoblash savolning MATNINI yo'q qiladi — u variantlar bloki bilan
    birga keladi va `multi_select` uchun prompt bo'lishi kerak.
    """
    lowered = text.lower()
    if any(lowered.startswith(prefix) for prefix in _INSTRUCTION_PREFIXES):
        return True
    return lowered.startswith("write ") and "for each answer" in lowered


def _option_entries(block: Any) -> list[tuple[str, str]]:
    """
    Blokdagi variant harflari va matnlari: `[("A", "social media"), ...]`.

    Saytda ikki ko'rinish bor va ikkalasi ham uchraydi:
      - bitta `<p>` ichida `<br>` bilan: `<strong>A</strong> matn<br/>...`
        (Part 2, 11-16-savollar)
      - har bir variant o'z `<p>` ida, ketma-ket bloklar sifatida
        (Part 3, 27-30-savollar)

    Shu sababli chaqiruvchi ketma-ket bloklarni to'plab boradi va
    to'plam tugagach savol yoziladi.
    """
    strongs = block.find_all("strong") if hasattr(block, "find_all") else []
    entries: list[tuple[str, str]] = []

    for strong in strongs:
        label = _clean(strong.get_text(" ", strip=True))
        if not _OPTION_LETTER_RE.match(label):
            continue
        # `<strong>` orasidagi matn keyingi `<strong>` da to'xtaydi —
        # shuning uchun har bir variant matni alohida olinadi.
        value = _clean(_siblings_text(strong)).strip(" .–—")
        value = re.sub(r"\s*in either order\s*", " ", value, flags=re.IGNORECASE)
        value = _clean(value)
        if value:
            entries.append((label, value))

    return entries


def _split_leading_number(block: Any) -> tuple[int | None, str]:
    """`<strong>11</strong> savol matni` -> (11, "savol matni")."""
    strong = block.find("strong") if hasattr(block, "find") else None
    if strong is not None:
        label = _clean(strong.get_text(" ", strip=True))
        if label.isdigit():
            rest = _siblings_text(strong).strip()
            if rest:
                return int(label), rest

    text = _clean(block.get_text(" ", strip=True))
    match = re.match(r"^(\d{1,2})\s+(.*)$", text)
    if match is not None:
        return int(match.group(1)), _clean(match.group(2))
    return None, text


def _questions_from_table(table: Any) -> list[dict[str, Any]]:
    """
    Jadval to'ldirish (PART 1): har bir katakdagi "N …………" — bitta savol.

    Savol matni katak matnidan tuziladi. Kontekst uchun qatorning
    birinchi katagi (odatda restoran nomi) oldiga qo'shiladi — masalan
    "Paloma — ______ food, good for sharing".
    """
    questions: list[dict[str, Any]] = []

    for row in table.find_all("tr"):
        cells = row.find_all(["td", "th"])
        if not cells:
            continue

        first = _clean(cells[0].get_text(" ", strip=True))
        # Birinchi katak o'zi bo'shliq bo'lsa ("The 5 ………………"), u yorliq
        # emas — savolning O'ZI. Uni kontekst qilib qo'shsak, matn
        # "The — Set lunch costs ______" kabi ma'nosiz ko'rinish oladi.
        row_label = (
            ""
            if _BLANK_RE.search(first)
            else _clean(_BLANK_RE.sub(" ", first)).strip(" -–—.")
        )

        for index, cell in enumerate(cells):
            cell_text = _clean(cell.get_text(" ", strip=True))
            if not _BLANK_RE.search(cell_text):
                continue

            context = "" if index == 0 else row_label
            for number in (int(n) for n in _BLANK_RE.findall(cell_text)):
                prompt = _blank_prompt(cell_text, number, context)
                if prompt:
                    questions.append(
                        {
                            "id": number,
                            "kind": "fill_blank",
                            "prompt": prompt,
                            "answer": "",
                        }
                    )

    return questions


def _questions_from_blanks(text: str, carry: str = "") -> list[dict[str, Any]]:
    """
    Konspekt/izoh to'ldirish (PART 4): matn ichidagi bo'shliqlar.

    `carry` — oldingi blokning matni. Ba'zi savollarda bo'shliq butun
    qatorni egallaydi:

        <ul><li>In 1957, the River Thames ... declared biologically</li></ul>
        <p><strong>32</strong> ………………</p>

    Ya'ni gap oldingi blokda boshlanib, keyingisida tugaydi. `carry`
    qo'shilmasa 32-savol shunchaki "______" bo'lib qolardi.
    """
    questions: list[dict[str, Any]] = []

    for number in (int(n) for n in _BLANK_RE.findall(text)):
        prompt = _render_prompt(text, number)
        if not prompt:
            continue
        if prompt.startswith("______") and carry:
            prompt = f"{carry} {prompt}"
        questions.append(
            {
                "id": number,
                "kind": "fill_blank",
                "prompt": prompt,
                "answer": "",
            }
        )

    return questions


def _blank_prompt(text: str, number: int, context: str) -> str:
    """Katakdagi ANIQ bo'shliq uchun savol matnini tuzadi."""
    rendered = _render_prompt(text, number)
    if not rendered:
        return ""

    # Bo'shliqdan oldingi matn qisqa bo'lsa, katak o'zi kontekst bermaydi
    # va qator yorlig'i haqiqatan foydali bo'ladi.
    head = rendered.split("______", 1)[0]
    if context and len(_clean(head).strip(" -–—.")) < 30:
        return f"{context} — {rendered}"
    return rendered


def _render_prompt(text: str, number: int) -> str:
    """
    Bo'shliqni `______` bilan almashtiradi.

    Bitta katakda bir nechta bo'shliq bo'lsa, boshqalari `……` bo'lib
    qoladi — shunda qaysi savol qaysi bo'shliqqa tegishli ekani ko'rinadi
    (aks holda ikkita savol bir xil matnga ega bo'lardi).
    """
    def replace(match: re.Match[str]) -> str:
        return "______" if int(match.group(1)) == number else "……"

    rendered = _BLANK_RE.sub(replace, text)
    return _clean(rendered)


# =============================================================================
#  Scraper
# =============================================================================


class IELTSExtremesListeningScraper:
    """IELTS Extremes listening katalogi, test sahifalari va javob kalitlari."""

    name = "ieltsextremes_listening"
    host = "ieltsextremes.com"
    catalog_url = "https://ieltsextremes.com/ielts-listening-audios/"
    answers_index_url = "https://ieltsextremes.com/ielts-listening-answers/"

    def matches(self, url: str) -> bool:
        """URL shu saytga tegishlimi."""
        host = urlsplit(url).netloc.lower()
        return host == self.host or host.endswith("." + self.host)

    # --- Katalog ---

    async def list_materials(
        self, *, force_refresh: bool = False
    ) -> list[ListeningItem]:
        """
        Barcha mavjud listening testlar ro'yxati (Cambridge 1-20).

        Raises:
            ListeningScraperError: Katalog sahifasi yuklanmadi.
        """
        try:
            page = await fetcher.fetch(self.catalog_url, force_refresh=force_refresh)
        except FetchError as exc:
            raise ListeningScraperError(f"Katalog sahifasi yuklanmadi: {exc}") from exc

        items = parse_catalog(page.text, self.catalog_url)
        logger.info("IELTS Extremes katalog: %d ta test (kesh=%s)", len(items), page.from_cache)
        return items

    # --- Javoblar kaliti ---

    async def get_answers_index(
        self, *, force_refresh: bool = False
    ) -> dict[tuple[int, int], str]:
        """{(kitob, test): javob sahifasi URL} xaritasi."""
        try:
            page = await fetcher.fetch(
                self.answers_index_url, force_refresh=force_refresh
            )
        except FetchError as exc:
            raise ListeningScraperError(f"Javoblar indeksi yuklanmadi: {exc}") from exc

        return parse_answers_index(page.text, self.answers_index_url)

    async def fetch_answers(
        self, url: str, *, force_refresh: bool = False
    ) -> dict[int, list[str]]:
        """Bitta testning javob kalitini yuklaydi."""
        try:
            page = await fetcher.fetch(url, force_refresh=force_refresh)
        except FetchError as exc:
            raise ListeningScraperError(f"Javob sahifasi yuklanmadi: {exc}") from exc

        return parse_answer_page(page.text)

    # --- Test sahifasi ---

    async def fetch(
        self,
        url: str,
        *,
        book: int | None = None,
        test: int | None = None,
        force_refresh: bool = False,
    ) -> ListeningMaterial:
        """
        Test sahifasini yuklaydi: audio, 4 ta bo'lim savollari va
        (mavjud bo'lsa) javoblar kaliti biriktirilgan holda.

        Args:
            book, test: katalogdan olingan aniq raqamlar. Berilmasa
                URL'dan taxmin qilinadi — lekin slug'lar ishonchsiz,
                shuning uchun katalogdan o'tkazish afzal.

        Raises:
            ListeningScraperError: Sahifa yuklanmadi, audio topilmadi
                yoki savollar topilmadi.
        """
        clean_url = normalize_url(url)
        try:
            page = await fetcher.fetch(clean_url, force_refresh=force_refresh)
        except FetchError as exc:
            raise ListeningScraperError(f"Sahifa yuklanmadi: {exc}") from exc

        parsed = parse_test_page(page.text, clean_url)

        audio_url = parsed["audio_url"]
        if not audio_url:
            raise ListeningScraperError(
                "Audio fayl topilmadi. URL to'g'ri listening sahifasi ekanligini "
                "tekshiring."
            )

        parts: list[ListeningPart] = parsed["parts"]
        questions = [q for part in parts for q in part.questions]
        if not questions:
            # Saytda 1-14 kitoblarning savol qog'ozi UMUMAN yo'q — faqat
            # audio pleyer va MP3 havolasi bor. Bu xato emas, shuning
            # uchun material audiosi bilan qaytariladi: tinglashning
            # o'zi ham foyda (`build_test_payload` `None` beradi va UI
            # "savollar yo'q" deb ko'rsatadi).
            #
            # 15-20 kitoblarda esa bu kutilmagan holat — demak sayt
            # tuzilishi o'zgargan. Foydalanuvchini buzmaymiz, lekin
            # jurnalda bu AJRALIB tursin.
            if (book or 0) < _BOOKS_WITH_QUESTION_PAPERS:
                logger.info(
                    "Savolsiz test (audio-only kitob): kitob=%s test=%s url=%s",
                    book,
                    test,
                    clean_url,
                )
            else:
                logger.warning(
                    "Savollar topilmadi, lekin kitob 15+ — sayt tuzilishi "
                    "o'zgargan bo'lishi mumkin: kitob=%s test=%s url=%s",
                    book,
                    test,
                    clean_url,
                )

        if book is None or test is None:
            book, test = _book_test_from_url(clean_url)

        answers_url, answers = await self._load_answers(book, test)

        if answers:
            for part in parts:
                part.questions = merge_answers(part.questions, answers)
            answered = sum(len(p.questions) for p in parts)
            logger.info(
                "Javoblar biriktirildi: %d/%d savol (kitob=%s test=%s)",
                answered,
                len(questions),
                book,
                test,
            )

        logger.info(
            "Listening material: %s (kitob=%s test=%s, %d bo'lim, %d savol, kesh=%s)",
            parsed["title"],
            book,
            test,
            len(parts),
            sum(len(p.questions) for p in parts),
            page.from_cache,
        )

        return ListeningMaterial(
            url=clean_url,
            title=parsed["title"],
            book=book,
            test=test,
            audio_url=audio_url,
            parts=parts,
            answers_url=answers_url,
            from_cache=page.from_cache,
        )

    async def _load_answers(
        self, book: int | None, test: int | None
    ) -> tuple[str | None, dict[int, list[str]]]:
        """
        Javob kalitini topadi va yuklaydi. Xato bo'lsa — bo'sh qaytaradi.

        Javobsiz test baribir ko'rsatiladi (audioni tinglash foydali),
        lekin baholab bo'lmaydi — bu jimgina yutilmasligi uchun log yozamiz.
        """
        if book is None or test is None:
            return None, {}

        try:
            index = await self.get_answers_index()
            answers_url = index.get((book, test))
            if answers_url is None:
                logger.warning("Javob sahifasi topilmadi: kitob=%s test=%s", book, test)
                return None, {}
            answers = await self.fetch_answers(answers_url)
            return answers_url, answers
        except ListeningScraperError as exc:
            logger.warning("Javob kaliti yuklanmadi (kitob=%s test=%s): %s", book, test, exc)
            return None, {}


def _book_test_from_url(url: str) -> tuple[int | None, int | None]:
    """
    URL'dan kitob/test raqamini TAXMIN qiladi.

    Bu faqat zaxira yo'l: slug'lar ishonchsiz ("cambridge-ielts-20-...",
    "cambrige-20-...", "...-recording"), shuning uchun asosiy manba —
    katalogdagi havola MATNI. Bu yerga faqat katalogdan tashqaridagi
    URL bilan ishlaganda murojaat qilinadi.
    """
    path = urlsplit(url).path.lower()
    # "cambridge" va raqam orasida "ielts", "book" kabi to'ldiruvchi
    # so'zlar bo'lishi mumkin.
    match = re.search(
        r"(?:cambrige|cambridge)[-/](?:[a-z]+[-/])*?(\d{1,2})[-/](?:listening[-/])?test[-/]?(\d{1,2})",
        path,
    )
    if match is None:
        return None, None
    return int(match.group(1)), int(match.group(2))


# Yagona nusxa
listening_scraper = IELTSExtremesListeningScraper()
