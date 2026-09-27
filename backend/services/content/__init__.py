"""
Kontent moduli — tashqi manbalardan o'quv materiali olish (Phase 2).

Bo'limlar:
    registry.py      — MCP shaklidagi vositalar reyestri (2.1)
    politeness.py    — odobli yuklash: single-flight, >=1 req/s, kesh (2.3)
    extract.py       — ikki qatlamli matn ajratish (2.2)
    ieltsextremes.py — ieltsextremes.com adapteri (2.1)

Modul import qilinganda `ieltsextremes` ham yuklanadi — shunda vositalar
reyestrga avtomatik ro'yxatdan o'tadi va `registry.descriptors()` ularni
ko'rsatadi.
"""

from __future__ import annotations

from services.content import ieltsextremes  # noqa: F401 — ro'yxatdan o'tish uchun
from services.content.extract import (
    ExtractedArticle,
    ExtractionError,
    SelectorRule,
    extract_article,
)
from services.content.ieltsextremes import ScrapedArticle, ieltsextremes as scraper
from services.content.politeness import FetchError, FetchResult, fetcher
from services.content.registry import (
    ContentTool,
    ToolArgumentError,
    ToolError,
    ToolNotFound,
    registry,
)

__all__ = [
    "ContentTool",
    "ExtractedArticle",
    "ExtractionError",
    "FetchError",
    "FetchResult",
    "ScrapedArticle",
    "SelectorRule",
    "ToolArgumentError",
    "ToolError",
    "ToolNotFound",
    "extract_article",
    "fetcher",
    "ieltsextremes",
    "registry",
    "scraper",
]
