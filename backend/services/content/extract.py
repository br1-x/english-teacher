"""
Ikki qatlamli matn ajratib olish — Phase 2.2.

**Nega ikki qatlam?** Sayt dizayni o'zgaradi. Agar faqat CSS selektorlarga
tayansak, bitta redesign butun funksiyani o'ldiradi. Agar faqat umumiy
heuristikaga tayansak, saytga xos kerakli qismni (masalan, reklamani ham)
qo'shib yuboramiz. Shuning uchun:

    1-qatlam (saytga xos)  — aniq selektorlar. Tez va toza natija beradi,
                             lekin dizayn o'zgarsa buziladi.
    2-qatlam (trafilatura) — umumiy heuristika. Dizayn o'zgarsa ham
                             ishlashda davom etadi, natija biroz "xom"roq.

1-qatlam natijasi juda qisqa bo'lsa (`content_min_body_chars`), u
muvaffaqiyatsiz deb hisoblanadi va 2-qatlamga o'tamiz. Shunday qilib
redesign ilovani sindirmaydi — shunchaki sifat biroz tushadi.

MUHIM: ikkala kutubxona ham "yumshoq" import qilinadi. Ular
`requirements.txt` da bor, lekin konteyner qayta yig'ilmaguncha
o'rnatilmagan bo'ladi. Qattiq import qilsak, butun ilova ishga
tushmay qolardi — bu qabul qilib bo'lmaydigan narx.
"""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass, field
from typing import Any

from config import settings

logger = logging.getLogger(__name__)

# --- Yumshoq (guarded) importlar -------------------------------------------
# 1-qatlam: selektorlar uchun HTML parser.
try:
    from bs4 import BeautifulSoup
except ImportError:  # pragma: no cover — konteyner qayta yig'ilmagan holat
    BeautifulSoup = None  # type: ignore[assignment]

# 2-qatlam: umumiy heuristika.
try:
    import trafilatura
except ImportError:  # pragma: no cover
    trafilatura = None  # type: ignore[assignment]


class ExtractionError(RuntimeError):
    """Matnni ajratib bo'lmadi — ikkala qatlam ham muvaffaqiyatsiz."""


@dataclass(slots=True)
class ExtractedArticle:
    """Ajratib olingan maqola."""

    title: str
    body: str
    word_count: int
    extractor: str  # "site" | "trafilatura" | "site+fallback"

    def as_dict(self) -> dict[str, Any]:
        return {
            "title": self.title,
            "body": self.body,
            "word_count": self.word_count,
            "extractor": self.extractor,
        }


@dataclass(frozen=True, slots=True)
class SelectorRule:
    """
    Bitta sayt uchun ajratib olish qoidasi.

    Har bir ro'yxatda bir nechta nomzod bor va ular TARTIB bo'yicha
    sinaladi. Sabab: sayt dizayni o'zgarganda eski selektor ishlamay
    qoladi, lekin yangisini qo'shish uchun kodni qayta yozish shart emas —
    ro'yxatga qo'shsak yetarli.
    """

    name: str
    title_selectors: tuple[str, ...]
    body_selectors: tuple[str, ...]
    # Maqola ichida uchraydigan, lekin matnga kirmasligi kerak bo'lgan
    # bloklar (ulashish tugmalari, reklama, izohlar...).
    drop_selectors: tuple[str, ...] = field(default=())


# -----------------------------------------------------------------------------
#  Matn tozalash
# -----------------------------------------------------------------------------

# Ketma-ket bo'sh qatorlar va ortiqcha bo'shliqlar.
_MULTI_BLANK = re.compile(r"\n{3,}")
_MULTI_SPACE = re.compile(r"[ \t ]{2,}")


def _clean_text(raw: str) -> str:
    """Ortiqcha bo'shliqni yo'qotadi, qatorlarni tekislaydi."""
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    lines = [_MULTI_SPACE.sub(" ", line).strip() for line in text.split("\n")]
    text = "\n".join(lines)
    text = _MULTI_BLANK.sub("\n\n", text)
    return text.strip()


def _word_count(text: str) -> int:
    """So'zlar soni (IELTS matni hajmini taxmin qilish uchun)."""
    return len(text.split())


# -----------------------------------------------------------------------------
#  1-qatlam — saytga xos selektorlar
# -----------------------------------------------------------------------------


def _pick(soup: Any, selectors: tuple[str, ...]) -> Any | None:
    """Selektorlarni tartib bo'yicha sinab, birinchi topilganini qaytaradi."""
    for selector in selectors:
        try:
            found = soup.select_one(selector)
        except Exception as exc:  # noqa: BLE001 — buzuq selektor butun oqimni to'xtatmasin
            logger.warning("Selektor ishlamadi (%s): %s", selector, exc)
            continue
        if found is not None:
            return found
    return None


def _title_from_head(soup: Any) -> str:
    """
    `<title>` tegidan sarlavha oladi — oxirgi himoya qatlami.

    Har qanday sahifada `<title>` bor, `<h1>` esa yo'q bo'lishi mumkin
    (jonli tekshiruvda answer-key sahifasida `h1` umuman yo'q edi va
    sarlavha bo'sh qaytdi). Sayt nomi ko'pincha "... | Sayt nomi"
    ko'rinishida qo'shiladi — shu qism olib tashlanadi.

    DIQQAT: ajratuvchilar ro'yxatiga " - " ATAYIN kiritilmagan. U
    sarlavhaning o'zida ham uchraydi ("Cambridge 17 - Reading Test 1")
    va uni kesib tashlash sarlavhani buzardi.
    """
    node = soup.select_one("title")
    if node is None:
        return ""
    title = _clean_text(node.get_text(" ", strip=True))
    for separator in (" | ", " – ", " — ", " · "):
        if separator in title:
            head = title.split(separator)[0].strip()
            if head:
                title = head
            break
    return title


def extract_with_selectors(html: str, rule: SelectorRule) -> ExtractedArticle | None:
    """
    Saytga xos selektorlar bilan ajratadi. Muvaffaqiyatsiz bo'lsa — `None`.

    `None` qaytarish "xato" emas, "keyingi qatlamga o't" degani.
    """
    if BeautifulSoup is None:
        logger.info("beautifulsoup4 o'rnatilmagan — 1-qatlam o'tkazib yuborildi.")
        return None

    soup = BeautifulSoup(html, "html.parser")

    # --- Keraksiz bloklarni olib tashlaymiz (matn iflos bo'lmasin) ---
    for selector in ("script", "style", "noscript", "template") + rule.drop_selectors:
        for node in soup.select(selector):
            node.decompose()

    title_node = _pick(soup, rule.title_selectors)
    title = _clean_text(title_node.get_text(" ", strip=True)) if title_node else ""
    if not title:
        # Selektorlar o'tmadi — `<title>` tegi bilan urinib ko'ramiz.
        title = _title_from_head(soup)

    body_node = _pick(soup, rule.body_selectors)
    if body_node is None:
        logger.info("1-qatlam: matn bloki topilmadi (%s).", rule.name)
        return None

    # Bloklar orasida qator tashlaymiz — aks holda paragraflar
    # qo'shilib ketadi va o'qib bo'lmaydigan matn chiqadi.
    for tag in body_node.find_all(["p", "div", "br", "li", "h1", "h2", "h3", "h4", "tr"]):
        tag.insert_after("\n")

    body = _clean_text(body_node.get_text(" ", strip=True))

    if len(body) < settings.content_min_body_chars:
        logger.info(
            "1-qatlam natijasi juda qisqa (%d belgi < %d) — 2-qatlamga o'tamiz.",
            len(body),
            settings.content_min_body_chars,
        )
        return None

    return ExtractedArticle(
        title=title,
        body=body,
        word_count=_word_count(body),
        extractor="site",
    )


# -----------------------------------------------------------------------------
#  2-qatlam — trafilatura (umumiy heuristika)
# -----------------------------------------------------------------------------


def extract_with_trafilatura(html: str, url: str = "") -> ExtractedArticle | None:
    """trafilatura bilan ajratadi. O'rnatilmagan yoki bo'sh bo'lsa — `None`."""
    if trafilatura is None:
        logger.warning(
            "trafilatura o'rnatilmagan — 2-qatlam ishlamaydi. "
            "O'rnatish: pip install trafilatura (yoki `docker compose up -d --build backend`)."
        )
        return None

    try:
        body = trafilatura.extract(
            html,
            url=url or None,
            include_comments=False,
            include_tables=True,
            favor_precision=True,
        )
    except Exception as exc:  # noqa: BLE001 — trafilatura har xil xato beradi
        logger.warning("trafilatura xatosi: %s", exc)
        return None

    body = _clean_text(body or "")
    if len(body) < settings.content_min_body_chars:
        return None

    title = ""
    try:
        metadata = trafilatura.extract_metadata(html, default_url=url or None)
        if metadata is not None:
            title = _clean_text(getattr(metadata, "title", "") or "")
    except Exception as exc:  # noqa: BLE001
        logger.debug("trafilatura sarlavhani ola olmadi: %s", exc)

    return ExtractedArticle(
        title=title,
        body=body,
        word_count=_word_count(body),
        extractor="trafilatura",
    )


# -----------------------------------------------------------------------------
#  Umumiy kirish nuqtasi
# -----------------------------------------------------------------------------


def extract_article(
    html: str,
    url: str = "",
    rule: SelectorRule | None = None,
) -> ExtractedArticle:
    """
    Ikki qatlamni tartib bilan sinaydi va eng yaxshi natijani qaytaradi.

    Tartib: saytga xos selektorlar -> trafilatura.
    Ikkalasi ham ishlamasa — `ExtractionError`.
    """
    if not html or not html.strip():
        raise ExtractionError("Bo'sh HTML — ajratib bo'lmaydi.")

    result = extract_with_selectors(html, rule) if rule is not None else None
    if result is not None:
        return result

    result = extract_with_trafilatura(html, url)
    if result is not None:
        return result

    # DIQQAT: bu yerda f-string ICHIDA ifoda ishlatilmaydi. Python 3.11
    # (konteynerdagi interpretator) f-string ifoda qismida teskari
    # chiziqcha (`\`) bo'lishiga ruxsat bermaydi — bu cheklov faqat
    # 3.12'da olib tashlangan. Shuning uchun qiymatni oldin hisoblaymiz.
    label = url or "(noma'lum)"
    raise ExtractionError(
        "Matnni ajratib bo'lmadi — sayt dizayni o'zgargan bo'lishi mumkin. "
        f"URL: {label}"
    )
