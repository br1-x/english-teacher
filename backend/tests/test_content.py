"""
Kontent moduli testlari (Phase 2).

Nima tekshiriladi:
  1. Reyestr — MCP shakli va argument validatsiyasi (2.1).
  2. Odoblilik — single-flight, >=1 req/s, kesh (2.3).
  3. Ikki qatlamli ajratish (2.2) — kutubxona o'rnatilgan bo'lsa.
  4. **Prompt shartnomasi validatordan o'tadimi (2.6)** — eng muhimi.

Tarmoqqa CHIQILMAYDI: `PoliteFetcher._request` har testda
almashtiriladi. Kutubxonalar (`beautifulsoup4`, `trafilatura`) hali
o'rnatilmagan bo'lsa, tegishli testlar `skip` bo'ladi — bu
muvaffaqiyatsizlik emas, konteyner qayta yig'ilmagan degani.

DIQQAT: testlar sinxron, lekin ichida `asyncio.run()` bor.
`pytest-asyncio` o'rnatilmagan (requirements.txt da yo'q), va uni
qo'shish butun to'plam uchun yangi sozlamani talab qilardi.
"""

from __future__ import annotations

import asyncio
import json
import time

import pytest

from config import settings
from prompts import parse_test_json
from services.content import extract
from services.content.extract import ExtractionError, SelectorRule, extract_article
from services.content.ieltsextremes import (
    IELTSEXTREMES_RULES,
    ieltsextremes,
    looks_like_answer_key,
    normalize_url,
)
from services.content.politeness import PoliteFetcher
from services.content.registry import (
    ContentTool,
    ToolArgumentError,
    ToolNotFound,
    ToolRegistry,
    validate_arguments,
)

requires_bs4 = pytest.mark.skipif(
    extract.BeautifulSoup is None, reason="beautifulsoup4 o'rnatilmagan"
)
requires_trafilatura = pytest.mark.skipif(
    extract.trafilatura is None, reason="trafilatura o'rnatilmagan"
)


# =============================================================================
#  1) Reyestr (2.1)
# =============================================================================


class TestRegistry:
    def test_descriptor_uses_mcp_camel_case(self) -> None:
        # MCP `inputSchema` ni talab qiladi (snake_case emas).
        reg = ToolRegistry()

        @reg.tool(name="t", description="d", input_schema={"type": "object"})
        async def handler(args: dict) -> dict:
            return {"ok": True}

        descriptor = reg.descriptors()[0]
        assert descriptor["name"] == "t"
        assert "inputSchema" in descriptor
        assert "input_schema" not in descriptor

    def test_duplicate_registration_rejected(self) -> None:
        reg = ToolRegistry()
        reg.register(
            ContentTool("x", "d", {"type": "object"}, handler=_noop)
        )
        with pytest.raises(ValueError):
            reg.register(ContentTool("x", "d", {"type": "object"}, handler=_noop))

    def test_missing_required_argument(self) -> None:
        schema = {
            "type": "object",
            "properties": {"url": {"type": "string"}},
            "required": ["url"],
        }
        with pytest.raises(ToolArgumentError):
            validate_arguments(schema, {})

    def test_wrong_type_rejected(self) -> None:
        schema = {"type": "object", "properties": {"n": {"type": "integer"}}}
        with pytest.raises(ToolArgumentError):
            validate_arguments(schema, {"n": "besh"})

    def test_bool_is_not_an_integer(self) -> None:
        # `isinstance(True, int)` — True. Lekin JSON'da bu xato.
        schema = {"type": "object", "properties": {"n": {"type": "integer"}}}
        with pytest.raises(ToolArgumentError):
            validate_arguments(schema, {"n": True})

    def test_enum_enforced(self) -> None:
        schema = {
            "type": "object",
            "properties": {"level": {"type": "string", "enum": ["B1", "B2"]}},
        }
        with pytest.raises(ToolArgumentError):
            validate_arguments(schema, {"level": "C9"})

    def test_unknown_key_is_allowed(self) -> None:
        # Sxemada yo'q qo'shimcha maydon — xato emas.
        validate_arguments({"type": "object", "properties": {}}, {"extra": 1})

    def test_unknown_tool_raises(self) -> None:
        with pytest.raises(ToolNotFound):
            ToolRegistry().get("yoq")

    def test_call_returns_mcp_envelope(self) -> None:
        reg = ToolRegistry()

        @reg.tool(name="echo", description="d", input_schema={"type": "object"})
        async def handler(args: dict) -> dict:
            return {"salom": "dunyo"}

        result = asyncio.run(reg.call("echo", {}))
        assert result["content"][0]["type"] == "text"
        assert json.loads(result["content"][0]["text"]) == {"salom": "dunyo"}
        assert "isError" not in result

    def test_handler_exception_becomes_is_error(self) -> None:
        """
        Xato ham NATIJA bo'lib qaytadi — istisno tashlanmaydi.

        Sabab: MCP'da model xatoni o'qib boshqa yo'l tanlashi mumkin.
        """
        reg = ToolRegistry()

        @reg.tool(name="boom", description="d", input_schema={"type": "object"})
        async def handler(args: dict) -> dict:
            raise RuntimeError("ichki xato")

        result = asyncio.run(reg.call("boom", {}))
        assert result.get("isError") is True
        assert "ichki xato" in result["content"][0]["text"]

    def test_ieltsextremes_tool_is_registered(self) -> None:
        # `services.content` import qilinganda adapter o'zini ro'yxatga oladi.
        from services.content.registry import registry

        assert "ieltsextremes.fetch_article" in registry.names()


async def _noop(args: dict) -> dict:
    return {}


# =============================================================================
#  2) Odoblilik (2.3)
# =============================================================================


class TestPoliteness:
    def _fetcher(self, tmp_path, monkeypatch, **kwargs) -> PoliteFetcher:
        # Keshni vaqtinchalik papkaga yo'naltiramiz — haqiqiy `data/` ga
        # tegmaymiz (u yerda o'quvchi ma'lumotlari bor).
        monkeypatch.setattr(settings, "content_cache_dir", tmp_path)
        return PoliteFetcher(**kwargs)

    def test_single_flight_shares_one_request(self, tmp_path, monkeypatch) -> None:
        """Bir xil URL uchun 5 ta parallel so'rov -> 1 ta tarmoq chaqiruvi."""
        fetcher = self._fetcher(tmp_path, monkeypatch, min_interval=0.0)
        calls: list[str] = []

        async def fake_request(url: str) -> tuple[int, str]:
            calls.append(url)
            await asyncio.sleep(0.05)  # tarmoq kechikishini taqlid qilamiz
            return 200, "<html>salom</html>"

        fetcher._request = fake_request  # type: ignore[method-assign]

        async def run() -> list:
            return await asyncio.gather(
                *(fetcher.fetch("https://x.test/a") for _ in range(5))
            )

        results = asyncio.run(run())
        assert len(calls) == 1, f"kutilgan 1 chaqiruv, bo'ldi {len(calls)}"
        assert all(r.text == "<html>salom</html>" for r in results)

    def test_rate_limit_enforced_between_requests(self, tmp_path, monkeypatch) -> None:
        """>=1 so'rov/sekund: ikki xil URL orasida pauza bo'lishi shart."""
        fetcher = self._fetcher(tmp_path, monkeypatch, min_interval=0.2)

        async def fake_request(url: str) -> tuple[int, str]:
            return 200, "<html>ok</html>"

        fetcher._request = fake_request  # type: ignore[method-assign]

        async def run() -> None:
            await fetcher.fetch("https://x.test/a")
            await fetcher.fetch("https://x.test/b")

        started = time.monotonic()
        asyncio.run(run())
        elapsed = time.monotonic() - started

        # Ikkinchi so'rov pauzani kutishi kerak. Kichik tolerantlik —
        # taymer aniqligi uchun.
        assert elapsed >= 0.18, f"pauza qo'llanilmadi (o'tdi: {elapsed:.3f}s)"

    def test_cache_first_skips_network(self, tmp_path, monkeypatch) -> None:
        """Ikkinchi `fetch()` tarmoqqa umuman chiqmasligi kerak."""
        fetcher = self._fetcher(tmp_path, monkeypatch, min_interval=0.0)
        calls: list[str] = []

        async def fake_request(url: str) -> tuple[int, str]:
            calls.append(url)
            return 200, "<html>kesh</html>"

        fetcher._request = fake_request  # type: ignore[method-assign]

        async def run() -> tuple:
            first = await fetcher.fetch("https://x.test/a")
            second = await fetcher.fetch("https://x.test/a")
            return first, second

        first, second = asyncio.run(run())
        assert first.from_cache is False
        assert second.from_cache is True
        assert len(calls) == 1

    def test_force_refresh_bypasses_cache(self, tmp_path, monkeypatch) -> None:
        fetcher = self._fetcher(tmp_path, monkeypatch, min_interval=0.0)
        calls: list[str] = []

        async def fake_request(url: str) -> tuple[int, str]:
            calls.append(url)
            return 200, "<html>yangi</html>"

        fetcher._request = fake_request  # type: ignore[method-assign]

        async def run() -> None:
            await fetcher.fetch("https://x.test/a")
            await fetcher.fetch("https://x.test/a", force_refresh=True)

        asyncio.run(run())
        assert len(calls) == 2

    def test_http_error_raises(self, tmp_path, monkeypatch) -> None:
        from services.content.politeness import FetchError

        fetcher = self._fetcher(tmp_path, monkeypatch, min_interval=0.0)

        async def fake_request(url: str) -> tuple[int, str]:
            return 404, "yo'q"

        fetcher._request = fake_request  # type: ignore[method-assign]
        with pytest.raises(FetchError):
            asyncio.run(fetcher.fetch("https://x.test/yoq"))

    def test_expired_cache_is_ignored(self, tmp_path, monkeypatch) -> None:
        """TTL o'tgan kesh ishlatilmaydi (ttl=0 -> darhol eskirgan)."""
        fetcher = self._fetcher(tmp_path, monkeypatch, min_interval=0.0)
        calls: list[str] = []

        async def fake_request(url: str) -> tuple[int, str]:
            calls.append(url)
            return 200, "<html>a</html>"

        fetcher._request = fake_request  # type: ignore[method-assign]

        async def run() -> None:
            await fetcher.fetch("https://x.test/a")
            fetcher.cache_ttl_seconds = 0  # hammasi eskirgan
            await fetcher.fetch("https://x.test/a")

        asyncio.run(run())
        assert len(calls) == 2


# =============================================================================
#  3) URL normalizatsiyasi va adapter
# =============================================================================


class TestUrlHandling:
    def test_normalize_strips_fragment_and_trailing_slash(self) -> None:
        assert (
            normalize_url("HTTPS://IELTSExtremes.com/reading/x/#javob")
            == "https://ieltsextremes.com/reading/x"
        )

    def test_normalize_keeps_query(self) -> None:
        assert normalize_url("https://a.test/p?page=2") == "https://a.test/p?page=2"

    def test_matches_host_and_subdomain(self) -> None:
        assert ieltsextremes.matches("https://ieltsextremes.com/reading/x")
        assert ieltsextremes.matches("https://www.ieltsextremes.com/reading/x")

    def test_does_not_match_other_hosts(self) -> None:
        assert not ieltsextremes.matches("https://example.com/reading/x")
        # Tuzoq: "notieltsextremes.com" aslida boshqa domen.
        assert not ieltsextremes.matches("https://notieltsextremes.com/x")


# =============================================================================
#  4) Ikki qatlamli ajratish (2.2)
# =============================================================================


_LONG_BODY = " ".join(
    f"Urban bee populations have declined sharply in region {i}." for i in range(30)
)


@requires_bs4
class TestSiteLayer:
    def test_extracts_from_entry_content(self) -> None:
        html = f"""<html><head><title>Sahifa</title></head><body>
          <nav>Menyu matni</nav>
          <div class="entry-content">
            <h1 class="entry-title">The Decline of Urban Bees</h1>
            <p>{_LONG_BODY}</p>
          </div>
          <footer>Mualliflik huquqi</footer>
        </body></html>"""

        article = extract_article(html, "https://ieltsextremes.com/x", IELTSEXTREMES_RULES)
        assert article.extractor == "site"
        assert article.title == "The Decline of Urban Bees"
        assert article.word_count > 100
        # Nav/footer matni tushib qolmasligi kerak.
        assert "Menyu matni" not in article.body
        assert "Mualliflik huquqi" not in article.body

    def test_short_body_falls_through_to_none(self) -> None:
        """Juda qisqa natija muvaffaqiyatsiz hisoblanadi — keyingi qatlam."""
        html = '<html><body><div class="entry-content"><p>Qisqa.</p></div></body></html>'
        rule = IELTSEXTREMES_RULES
        # 1-qatlam o'zi `None` qaytaradi (2-qatlam chaqirilmaydi, chunki
        # bu yerda uni to'g'ridan-to'g'ri sinaymiz).
        assert extract.extract_with_selectors(html, rule) is None

    def test_drop_selectors_removed(self) -> None:
        html = f"""<html><body>
          <div class="entry-content">
            <p>{_LONG_BODY}</p>
            <div class="sharedaddy">Ulashish tugmalari</div>
          </div>
        </body></html>"""
        article = extract_article(html, "https://ieltsextremes.com/x", IELTSEXTREMES_RULES)
        assert "Ulashish tugmalari" not in article.body


class TestExtractionErrors:
    def test_empty_html_raises(self) -> None:
        with pytest.raises(ExtractionError):
            extract_article("", "https://x.test/a", IELTSEXTREMES_RULES)

    def test_unmatched_html_raises_when_no_layer_works(self) -> None:
        # Na selektorga mos blok, na trafilatura uchun yetarli matn.
        with pytest.raises(ExtractionError):
            extract_article("<html><body><p>yo'q</p></body></html>", "https://x.test/a", None)

    def test_rule_is_optional(self) -> None:
        # Qoida berilmasa, faqat 2-qatlam ishlaydi.
        with pytest.raises(ExtractionError):
            extract_article("<html></html>", "https://x.test/a")


@requires_trafilatura
class TestFallbackLayer:
    def test_trafilatura_used_when_rule_is_none(self) -> None:
        html = f"""<html><head><title>Maqola</title></head><body>
          <article><p>{_LONG_BODY}</p></article>
        </body></html>"""
        article = extract_article(html, "https://example.com/x", None)
        assert article.extractor == "trafilatura"
        assert article.word_count > 100


# =============================================================================
#  5) PROMPT SHARTNOMASI <-> VALIDATOR (2.6)
# =============================================================================
#  Bu eng muhim sinov: `generate.py` dagi prompt modeldan qanday shakl
#  so'rasa, o'sha shakl `_validate_payload` dan O'TISHI SHART. Aks holda
#  model to'g'ri javob bersa ham savol jimgina tashlab yuborilardi.


class TestPromptContractMatchesValidator:
    """Promptda ko'rsatilgan har bir shakl haqiqatan qabul qilinishi kerak."""

    def test_true_false_not_given_shape_survives(self) -> None:
        payload = parse_test_json(
            json.dumps(
                {
                    "questions": [
                        {
                            "id": 1,
                            "kind": "true_false_not_given",
                            "prompt": "The author believes the scheme failed.",
                            "answer": "Not Given",
                            "explanation_uz": "Matnda bu haqda gap yo'q.",
                        }
                    ]
                }
            )
        )
        assert payload is not None
        assert payload["questions"][0]["kind"] == "true_false_not_given"
        assert payload["questions"][0]["answer"] == "Not Given"

    def test_matching_headings_shape_survives(self) -> None:
        payload = parse_test_json(
            json.dumps(
                {
                    "questions": [
                        {
                            "id": 2,
                            "kind": "matching_headings",
                            "prompt": "Match each paragraph with the correct heading.",
                            "items": ["Paragraph A", "Paragraph B"],
                            "targets": ["i. Urban growth", "ii. Decline of bees"],
                            "answer": {
                                "Paragraph A": "i. Urban growth",
                                "Paragraph B": "ii. Decline of bees",
                            },
                            "explanation_uz": "A paragraf shahar o'sishi haqida.",
                        }
                    ]
                }
            )
        )
        assert payload is not None
        question = payload["questions"][0]
        assert question["kind"] == "matching_headings"
        assert question["answer"]["Paragraph A"] == "i. Urban growth"

    def test_multiple_choice_shape_survives(self) -> None:
        payload = parse_test_json(
            json.dumps(
                {
                    "questions": [
                        {
                            "id": 1,
                            "kind": "multiple_choice",
                            "prompt": "She has lived here ___ 2019.",
                            "options": ["for", "since", "from"],
                            "answer": "since",
                            "explanation_uz": "'since' — aniq vaqt nuqtasidan.",
                        }
                    ]
                }
            )
        )
        assert payload is not None
        assert payload["questions"][0]["answer"] == "since"

    def test_prompt_documents_the_markers_it_uses(self) -> None:
        # Promptdagi marker matni haqiqiy markerlar bilan bir xil bo'lishi
        # shart — aks holda model noto'g'ri belgi yozadi.
        from prompts import QUIZ_CLOSE, QUIZ_OPEN
        from services.content.generate import quiz_contract

        contract = quiz_contract()
        assert QUIZ_OPEN in contract
        assert QUIZ_CLOSE in contract

    def test_prompt_requests_all_three_required_matching_fields(self) -> None:
        from services.content.generate import quiz_contract

        contract = quiz_contract()
        # Uchtasi ham bo'lmasa `_validate_payload` savolni tashlab yuboradi.
        for field in ("items", "targets", "answer"):
            assert f'"{field}"' in contract


# =============================================================================
#  5) Jonli tekshiruvdan keyingi tuzatishlar
# =============================================================================
#  Manba: `scripts/check_scraper.py` jonli saytda ishga tushirilganda
#  `.../cambridge-17-reading-test-1-answers/` sahifasi `qatlam: site`
#  bilan o'qildi, lekin (a) sarlavha bo'sh qaytdi (sahifada `h1` yo'q),
#  (b) matn 179 so'zlik javoblar kaliti edi. Quyidagilar shu ikki
#  holatning qaytmasligini kafolatlaydi.


@requires_bs4
class TestTitleFallback:
    def test_title_tag_used_when_no_h1(self) -> None:
        # Jonli sahifada `h1` umuman yo'q edi — oxirgi himoya `<title>`.
        html = f"""<html><head>
          <title>Cambridge 17 Reading Test 1 | IELTS Extremes</title>
        </head><body>
          <div class="entry-content"><p>{_LONG_BODY}</p></div>
        </body></html>"""

        article = extract_article(html, "https://ieltsextremes.com/x", IELTSEXTREMES_RULES)
        assert article.title == "Cambridge 17 Reading Test 1"

    def test_h1_still_wins_over_title_tag(self) -> None:
        html = f"""<html><head><title>Sayt nomi</title></head><body>
          <div class="entry-content">
            <h1 class="entry-title">Haqiqiy sarlavha</h1>
            <p>{_LONG_BODY}</p>
          </div>
        </body></html>"""

        article = extract_article(html, "https://ieltsextremes.com/x", IELTSEXTREMES_RULES)
        assert article.title == "Haqiqiy sarlavha"

    def test_internal_dash_is_not_treated_as_separator(self) -> None:
        # " - " ajratuvchilar ro'yxatida ATAYIN yo'q: IELTS sarlavhalarida
        # u tez-tez uchraydi va kesilsa sarlavha ma'nosiz bo'lib qolardi.
        html = f"""<html><head>
          <title>Cambridge 17 - Reading Test 1</title>
        </head><body>
          <div class="entry-content"><p>{_LONG_BODY}</p></div>
        </body></html>"""

        article = extract_article(html, "https://ieltsextremes.com/x", IELTSEXTREMES_RULES)
        assert article.title == "Cambridge 17 - Reading Test 1"


class TestAnswerKeyGuard:
    def test_live_answer_key_url_is_detected(self) -> None:
        # check_scraper.py ga berilgan aynan shu URL.
        assert looks_like_answer_key(
            "https://ieltsextremes.com/cambridge-17-reading-test-1-answers/"
        )

    def test_answer_key_variants_are_detected(self) -> None:
        for url in (
            "https://ieltsextremes.com/reading/answer-key/",
            "https://ieltsextremes.com/x/answer_key/",
            "https://ieltsextremes.com/x/answers/",
        ):
            assert looks_like_answer_key(url), url

    def test_passage_url_is_not_detected(self) -> None:
        assert not looks_like_answer_key(
            "https://ieltsextremes.com/cambridge-17-reading-test-1/"
        )

    def test_short_page_is_rejected(self) -> None:
        from fastapi import HTTPException

        from routers.content import _ensure_passage

        # 179 — jonli tekshiruvdagi haqiqiy so'z soni. Ajratish muvaffaqiyatli
        # bo'lgan (`qatlam: site`), lekin matn passage emas.
        with pytest.raises(HTTPException) as exc:
            _ensure_passage(179)
        assert exc.value.status_code == 422

    def test_real_passage_is_accepted(self) -> None:
        from routers.content import _ensure_passage

        _ensure_passage(settings.content_min_passage_words)
        _ensure_passage(820)  # tipik IELTS passage hajmi
