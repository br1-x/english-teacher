"""Yandex Images search with cached, attributed thumbnails."""

from __future__ import annotations

import hashlib
import html
import json
import logging
import re
import time
from urllib.parse import urlparse

import httpx

from config import settings

logger = logging.getLogger(__name__)
_CACHE: dict[str, tuple[float, dict]] = {}


def _query_path(word: str):
    digest = hashlib.sha256(word.strip().casefold().encode()).hexdigest()
    return settings.content_cache_dir / "vocabulary_queries" / f"{digest}.json"


def remember_query(word: str, query: str) -> None:
    """AI tanlagan tasvir mavzusini keyingi takrorlashlar uchun saqlaydi."""
    if not query:
        return
    try:
        path = _query_path(word)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"query": query[:200]}), encoding="utf-8")
    except OSError:
        logger.warning("Rasm mavzusini keshlash imkoni bo'lmadi")


def _plain(value: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", value)).strip()[:250]


def select_image(payload: dict) -> dict:
    """Faqat raster suratlar va Wikimedia manba manzillarini qabul qiladi."""
    pages = (payload.get("query") or {}).get("pages") or {}
    for page in sorted(pages.values(), key=lambda row: row.get("index", 999)):
        for info in page.get("imageinfo", []):
            if info.get("mime") not in {"image/jpeg", "image/png", "image/webp"}:
                continue
            url = info.get("thumburl") or info.get("url", "")
            source = info.get("descriptionurl", "")
            if urlparse(url).scheme != "https" or urlparse(url).hostname not in {"upload.wikimedia.org", "thumb.wikimedia.org"}:
                continue
            if urlparse(source).scheme != "https" or urlparse(source).hostname != "commons.wikimedia.org":
                continue
            metadata = info.get("extmetadata") or {}
            author = _plain((metadata.get("Artist") or {}).get("value", "Wikimedia Commons"))
            license_name = _plain((metadata.get("LicenseShortName") or {}).get("value", ""))
            if not license_name:
                continue
            return {"url": url, "source_url": source, "author": author, "license": license_name}
    return {}


def select_yandex_image(markup: str) -> dict:
    """Read Yandex's serialized results; never embed arbitrary remote image HTML."""
    from bs4 import BeautifulSoup
    import ipaddress

    def public_https(value):
        if not isinstance(value, str):
            return False
        parsed = urlparse(value)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
            return False
        if parsed.hostname == "localhost" or parsed.hostname.endswith((".local", ".localhost")):
            return False
        try:
            return ipaddress.ip_address(parsed.hostname).is_global
        except ValueError:
            return "." in parsed.hostname

    def walk(node):
        if isinstance(node, dict):
            thumb = node.get("image")
            if not thumb and isinstance(node.get("thumb"), dict):
                thumb = node["thumb"].get("url")
            snippet = node.get("snippet") or {}
            if isinstance(thumb, str) and thumb.startswith("//"):
                thumb = "https:" + thumb
            source = snippet.get("url") if isinstance(snippet, dict) else None
            if (public_https(thumb) and urlparse(thumb).hostname == "avatars.mds.yandex.net"
                    and public_https(source)):
                return {"url": thumb, "source_url": source, "author": snippet.get("domain"),
                        "license": None, "provider": "Yandex Images"}
            for value in node.values():
                result = walk(value)
                if result:
                    return result
        elif isinstance(node, list):
            for value in node:
                result = walk(value)
                if result:
                    return result
        return {}

    soup = BeautifulSoup(markup, "html.parser")
    for element in soup.select("[data-state], [data-bem]"):
        for attr in ("data-state", "data-bem"):
            try:
                result = walk(json.loads(element.get(attr, "")))
            except (ValueError, TypeError, RecursionError):
                continue
            if result:
                return result
    return {}


async def find_image(word: str) -> dict:
    key = word.strip().casefold()
    cached = _CACHE.get(key)
    if cached and time.monotonic() - cached[0] < 3600:
        return cached[1]
    query = key
    try:
        query = json.loads(_query_path(word).read_text(encoding="utf-8"))["query"]
    except (OSError, ValueError, KeyError):
        pass
    try:
        async with httpx.AsyncClient(timeout=15, follow_redirects=True) as client:
            response = await client.get(
                "https://yandex.com/images/search",
                params={"text": query + " English vocabulary", "family": "yes"},
                headers={"User-Agent": "Mozilla/5.0"},
            )
            response.raise_for_status()
            result = select_yandex_image(response.text)
    except (httpx.HTTPError, ValueError):
        logger.warning("Yandex vocabulary image unavailable: %s", word)
        return {}
    if result:
        if len(_CACHE) >= 128:
            _CACHE.pop(next(iter(_CACHE)))
        _CACHE[key] = (time.monotonic(), result)
    return result
