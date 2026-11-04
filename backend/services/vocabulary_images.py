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
    from services.wisdom import lookup
    entry = await lookup(word)
    if entry and entry.get('image_url'):
        return dict(url=entry['image_url'], source_url=entry['source_url'],
                    author='Wisdom', provider='Wisdom', license=None)
    import asyncio
    from services import semantic_images as semantic
    key = hashlib.sha256((word.strip().casefold() + '|' + meaning.strip().casefold()).encode()).hexdigest()
    cache_path = semantic.image_dir() / (key + '.json')
    try:
        cached = json.loads(cache_path.read_text())
        if time.time() - cached['saved_at'] < 7 * 86400:
            image_name = cached['result']['url'].rsplit('/', 1)[-1]
            if (semantic.image_dir() / image_name).is_file():
                return cached['result']
    except (OSError, ValueError, KeyError):
        pass
    if not semantic.ready():
        return {'status': 'error' if semantic.failed() else 'loading', 'provider': 'CLIP semantic search'}
    query = word.strip()
    if meaning.strip():
        query += ' ' + meaning.strip()[:180]
    else:
        try:
            query = json.loads(_query_path(word).read_text(encoding='utf-8'))['query']
        except (OSError, ValueError, KeyError):
            query = {'apple': 'apple fruit', 'orange': 'orange fruit', 'bank': 'bank building'}.get(word.casefold(), query)
    candidates = []
    try:
        async with httpx.AsyncClient(timeout=15, follow_redirects=True) as client:
            response = await client.get('https://yandex.com/images/search',
                params={'text': query + ' photo', 'family': 'yes'}, headers={'User-Agent': 'Mozilla/5.0'})
            response.raise_for_status()
            candidates = yandex_candidates(response.text)
    except (httpx.HTTPError, ValueError):
        logger.warning('Rasm nomzodlarini qidirib bo‘lmadi: %s', word)
    async def download(candidate):
        try:
            async with httpx.AsyncClient(timeout=12, follow_redirects=False) as client:
                async with client.stream('GET', candidate['url']) as response:
                    response.raise_for_status()
                    data = bytearray()
                    async for chunk in response.aiter_bytes():
                        data.extend(chunk)
                        if len(data) > 5_000_000:
                            return None
            path = await asyncio.to_thread(semantic.save_image, bytes(data))
            return {**candidate, 'path': path}
        except (httpx.HTTPError, OSError, ValueError):
            return None
    downloaded = [item for item in await asyncio.gather(*(download(c) for c in candidates)) if item]
    dataset = settings.data_dir / 'vocabulary_dataset'
    if dataset.is_dir():
        for path in list(dataset.iterdir())[:100]:
            if path.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp') and path.is_file():
                try:
                    cached_path = await asyncio.to_thread(semantic.save_image, path.read_bytes())
                    downloaded.append(dict(path=cached_path, source_url=None, author='Mahalliy rasmlar', license=None))
                except (OSError, ValueError):
                    continue
    result = await semantic.rank_images('a photograph of ' + query, downloaded) if downloaded else {}
    if result:
        cache_path.write_text(json.dumps({'saved_at': time.time(), 'result': result}), encoding='utf-8')
        return result
    return {'status': 'unavailable', 'provider': 'CLIP semantic search'}
