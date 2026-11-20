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


def public_https(value):
    import ipaddress
    if not isinstance(value, str):
        return False
    parsed = urlparse(value)
    if parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.password:
        return False
    if parsed.hostname == 'localhost' or parsed.hostname.endswith(('.local', '.localhost')):
        return False
    try:
        return ipaddress.ip_address(parsed.hostname).is_global
    except ValueError:
        return '.' in parsed.hostname


def yandex_candidates(markup: str, limit: int = 12) -> list[dict]:
    """Birinchi rasmni emas, CLIP saralashi uchun bir nechta nomzodni oladi."""
    from bs4 import BeautifulSoup
    result, seen = [], set()
    soup = BeautifulSoup(markup, 'html.parser')
    stack = []
    for element in soup.select('[data-state], [data-bem]'):
        for attr in ('data-state', 'data-bem'):
            try:
                stack.append(json.loads(element.get(attr, '')))
            except (ValueError, TypeError):
                continue
    while stack and len(result) < limit:
        node = stack.pop()
        if isinstance(node, dict):
            thumb = node.get('image')
            if not thumb and isinstance(node.get('thumb'), dict):
                thumb = node['thumb'].get('url')
            if isinstance(thumb, str) and thumb.startswith('//'):
                thumb = 'https:' + thumb
            snippet = node.get('snippet') or {}
            source = snippet.get('url') if isinstance(snippet, dict) else None
            if (public_https(thumb) and urlparse(thumb).hostname == 'avatars.mds.yandex.net'
                    and public_https(source) and thumb not in seen):
                seen.add(thumb)
                result.append(dict(url=thumb, source_url=source, author=snippet.get('domain'),
                                   license=None, provider='Yandex Images'))
            stack.extend(reversed(list(node.values())))
        elif isinstance(node, list):
            stack.extend(reversed(node))
    return result


def select_yandex_image(markup: str) -> dict:
    items = yandex_candidates(markup, 1)
    return items[0] if items else {}


async def find_image(word: str, meaning: str = '') -> dict:
    """Wisdom first, then simple Yandex fallback."""
    from services.wisdom import lookup
    entry = await lookup(word)
    if entry and entry.get('image_url'):
        return dict(url=entry['image_url'], source_url='https://wisdomlugati.uz/',
                    author='Wisdom', provider='Wisdom', license=None)
    query = word.strip()
    if meaning.strip():
        query += ' ' + meaning.strip()[:100]
    try:
        async with httpx.AsyncClient(timeout=12, follow_redirects=True) as client:
            response = await client.get(
                'https://yandex.com/images/search',
                params={'text': query + ' photo', 'family': 'yes'},
                headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'})
            response.raise_for_status()
            candidates = yandex_candidates(response.text, limit=3)
            if candidates:
                return candidates[0]
    except Exception:
        logger.warning('Yandex fallback failed: %s', word)
    return {'status': 'unavailable', 'provider': 'Wisdom+Yandex', 'url': None}
