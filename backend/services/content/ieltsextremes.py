"""
IELTSExtremes scraper adapteri — Phase 2.1.

Adapter `registry` ga MCP-shaklidagi vosita sifatida o'zini tanishtiradi:
nomi, model o'qiydigan izohi va `inputSchema` si bor. Shu sababli
kelajakda uni tashqi MCP klientga ochish uchun qo'shimcha qatlam
yozish shart emas.

Oqim:
    URL -> PoliteFetcher (odob + kesh, 2.3)
        -> extract_article (2 qatlam, 2.2)
        -> ScrapedArticle

DIQQAT (halol eslatma): `RULES` dagi selektorlar jonli saytda
SINALMAGAN. Ular umumiy WordPress tuzilishiga (ieltsextremes.com —
WordPress) qarab yozilgan. Agar 1-qatlam o'tmasa, 2-qatlam
(trafilatura) ishlaydi — ya'ni noto'g'ri selektor funksiyani
o'ldirmaydi, faqat sifatni pasaytiradi. Jonli tekshiruv:
    python -m scripts.check_scraper <url>
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlsplit, urlunsplit

from services.content.extract import (
    ExtractedArticle,
    ExtractionError,
    SelectorRule,
    extract_article,
)
from services.content.politeness import FetchError, fetcher
from services.content.registry import ToolArgumentError, registry

logger = logging.getLogger(__name__)


# -----------------------------------------------------------------------------
#  Saytga xos qoida (2.2, 1-qatlam)
# -----------------------------------------------------------------------------
#  Ro'yxatlardagi har bir nomzod tartib bo'yicha sinaladi. Sayt dizayni
#  o'zgarsa — shu ro'yxatga yangi selektor qo'shish yetarli.

IELTSEXTREMES_RULES = SelectorRule(
    name="ieltsextremes",
    title_selectors=(
        "h1.entry-title",
        "h1.post-title",
        ".entry-header h1",
        "article h1",
        "main h1",
        "h1",
    ),
    body_selectors=(
        "div.entry-content",
        "div.post-content",
        "div.td-post-content",
        "article .entry-content",
        "article",
        "main",
    ),
    # Maqola ichida uchraydigan, lekin o'quvchiga dars matni bo'lmagan
    # bloklar. Bularsiz matnga "Ulashish", "Bog'liq maqolalar" va
    # reklama matni ham qo'shilib ketadi.
    drop_selectors=(
        ".sharedaddy",
        ".jp-relatedposts",
        ".related-posts",
        ".comments-area",
        "#comments",
        ".comment-respond",
        ".entry-meta",
        ".post-navigation",
        ".sidebar",
        "#secondary",
        "aside",
        "footer",
        "nav",
        "form",
        ".adsbygoogle",
    ),
)

IELTSEXTREMES_HOST = "ieltsextremes.com"

# Javoblar kaliti sahifalari — matn emas, ulardan savol tuzib bo'lmaydi.
# Jonli tekshiruv: `.../cambridge-17-reading-test-1-answers/` sayt
# selektorlari bilan MUVAFFAQIYATLI o'qildi (`qatlam: site`), lekin
# mazmuni 179 so'zlik javoblar kaliti edi — ya'ni "ishladi" degani
# "foydali" degani emas. Shuning uchun bunday URL erta to'xtatiladi.
ANSWER_KEY_MARKERS = (
    "-answers",
    "/answers",
    "answer-key",
    "answer_key",
    "-javoblari",
)


def looks_like_answer_key(url: str) -> bool:
    """
    URL javoblar kalitiga o'xshaydimi.

    Faqat URL yo'li tekshiriladi. Bu tez filtr: matn hajmi bo'yicha
    tekshiruv (`content_min_passage_words`) asosiy qo'riqchi, bu esa
    o'quvchiga aniqroq xabar berish uchun.
    """
    path = urlsplit(url).path.lower()
    return any(marker in path for marker in ANSWER_KEY_MARKERS)


class ScraperError(RuntimeError):
    """
    Scraper oqimidagi xatolik: sahifa yuklanmadi yoki matn ajratilmadi.

    Bitta xato turi — router uchun qulay: u buni `HTTPException` ga
    o'giradi va sababni o'quvchiga ko'rsatadi. `ToolArgumentError` dan
    farqi: bu "so'rov noto'g'ri" emas, "tashqi dunyo bilan muammo".
    """


# -----------------------------------------------------------------------------
#  Natija
# -----------------------------------------------------------------------------


@dataclass(slots=True)
class ScrapedArticle:
    """Ajratib olingan maqola + uning kelib chiqishi."""

    url: str
    title: str
    body: str
    word_count: int
    source: str
    extractor: str
    from_cache: bool

    def as_dict(self) -> dict[str, Any]:
        return {
            "url": self.url,
            "title": self.title,
            "body": self.body,
            "word_count": self.word_count,
            "source": self.source,
            "extractor": self.extractor,
            "from_cache": self.from_cache,
        }


def normalize_url(url: str) -> str:
    """
    URL'ni kesh kaliti uchun bir xil ko'rinishga keltiradi.

    Fragment (`#...`) tashlanadi va oxirgi `/` olib tashlanadi — aks holda
    `.../passage` va `.../passage/` ikki xil kesh yozuvi bo'lardi.
    """
    parts = urlsplit(url.strip())
    path = parts.path.rstrip("/") or "/"
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), path, parts.query, ""))


# -----------------------------------------------------------------------------
#  Adapter
# -----------------------------------------------------------------------------


class IELTSExtremesScraper:
    """
    ieltsextremes.com uchun scraper.

    Sinf saytga xos bilimni (qoidalar, domen) bir joyda saqlaydi; umumiy
    ishlar (`PoliteFetcher`, `extract_article`) alohida modullarda —
    shunda yangi sayt qo'shish uchun faqat shunga o'xshash sinf yozish
    kifoya.
    """

    name = "ieltsextremes"
    host = IELTSEXTREMES_HOST
    rules = IELTSEXTREMES_RULES

    def matches(self, url: str) -> bool:
        """URL shu saytga tegishlimi."""
        host = urlsplit(url).netloc.lower()
        # `www.` va subdomenlarni ham qabul qilamiz.
        return host == self.host or host.endswith("." + self.host)

    async def fetch(self, url: str, *, force_refresh: bool = False) -> ScrapedArticle:
        """
        Maqolani yuklaydi va matnini ajratadi.

        Kesh 2.3 dagi `PoliteFetcher` ichida — bu yerda faqat
        ajratish (extract) bilan shug'ullanamiz.
        """
        clean_url = normalize_url(url)
        try:
            page = await fetcher.fetch(clean_url, force_refresh=force_refresh)
        except FetchError as exc:
            raise ScraperError(str(exc)) from exc

        try:
            article = extract_article(page.text, clean_url, self.rules)
        except ExtractionError as exc:
            raise ScraperError(str(exc)) from exc

        return self._to_scraped(article, clean_url, page.from_cache)

    def scrape_html(self, html: str, url: str) -> ScrapedArticle:
        """
        Tayyor HTML'dan ajratadi (tarmoqsiz).

        Testlar va keshdagi nusxani qayta ishlash uchun.
        """
        clean_url = normalize_url(url)
        try:
            article = extract_article(html, clean_url, self.rules)
        except ExtractionError as exc:
            raise ScraperError(str(exc)) from exc
        return self._to_scraped(article, clean_url, from_cache=True)

    def _to_scraped(
        self,
        article: ExtractedArticle,
        url: str,
        from_cache: bool,
    ) -> ScrapedArticle:
        return ScrapedArticle(
            url=url,
            title=article.title,
            body=article.body,
            word_count=article.word_count,
            source=self.name,
            extractor=article.extractor,
            from_cache=from_cache,
        )


# Yagona nusxa.
ieltsextremes = IELTSExtremesScraper()


# -----------------------------------------------------------------------------
#  Reyestrga ro'yxatdan o'tkazish (2.1)
# -----------------------------------------------------------------------------
#
#  `description` — model o'qiydigan matn. Shuning uchun "nima qaytaradi"
#  va "qachon ishlatiladi" aniq yozilgan, "funksiya nima qiladi" emas.

FETCH_ARTICLE_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "url": {
            "type": "string",
            "description": "To'liq URL, masalan https://ieltsextremes.com/reading/...",
        },
        "force_refresh": {
            "type": "boolean",
            "description": "true bo'lsa kesh chetlab o'tiladi va sahifa qayta yuklanadi.",
        },
    },
    "required": ["url"],
}


@registry.tool(
    name="ieltsextremes.fetch_article",
    description=(
        "ieltsextremes.com saytidan IELTS READING MATNINI (passage) yuklaydi "
        "va tozalangan holda qaytaradi (sarlavha, matn, so'z soni). "
        "FAQAT passage sahifalarini bering — javoblar kaliti "
        "('...-answers', 'answer-key') sahifalaridan savol tuzib bo'lmaydi. "
        "Ishonch belgisi: word_count 700-900 atrofida bo'lishi kerak; "
        "200 dan kam bo'lsa noto'g'ri sahifa olingan. "
        "Matn keshdan olinishi mumkin — 'from_cache' maydoni shuni ko'rsatadi. "
        "Natijani savol tuzish uchun ishlating."
    ),
    input_schema=FETCH_ARTICLE_SCHEMA,
)
async def _fetch_article_tool(args: dict[str, Any]) -> dict[str, Any]:
    url = str(args["url"])
    if not ieltsextremes.matches(url):
        raise ToolArgumentError(
            f"Bu vosita faqat {IELTSEXTREMES_HOST} uchun. Berilgan URL: {url}"
        )
    article = await ieltsextremes.fetch(url, force_refresh=bool(args.get("force_refresh")))
    return article.as_dict()
