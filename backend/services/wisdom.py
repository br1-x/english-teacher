"""Wisdom dictionary enrichment for words selected by the tutor.

Search + detail JSON share the application's disk cache and request throttle.
Only exact headwords are accepted: a partial search hit must not change the
word the tutor selected. Remote HTML is converted to text before returning it.
"""
from __future__ import annotations

import json
import logging
import re
import time
from urllib.parse import urlencode, urljoin, urlparse

from bs4 import BeautifulSoup

from services.content.politeness import FetchError, PoliteFetcher

logger = logging.getLogger(__name__)
ORIGIN = 'https://new-api.wisdomedu.uz'
API = ORIGIN + '/api/v1'


class WisdomFetcher(PoliteFetcher):
    def headers(self, *, binary: bool = False) -> dict[str, str]:
        return {**super().headers(binary=binary), 'Accept': 'application/json',
                'Origin': 'https://wisdomlugati.uz', 'Referer': 'https://wisdomlugati.uz/'}


fetcher = WisdomFetcher(timeout=10)
_retry_after = 0.0


def plain(value) -> str:
    if not isinstance(value, str):
        return ''
    soup = BeautifulSoup(value, 'html.parser')
    for tag in soup(['script', 'style']):
        tag.decompose()
    return ' '.join(soup.get_text(' ', strip=True).split())


def media_url(value) -> str:
    if not isinstance(value, str) or not value:
        return ''
    url = urljoin(ORIGIN, value)
    parsed = urlparse(url)
    if (parsed.scheme != 'https' or parsed.netloc != 'new-api.wisdomedu.uz'
            or not parsed.path.startswith('/uploads/')):
        return ''
    return url


def parse_entry(data: dict) -> dict:
    word = data.get('word') or {}
    if not isinstance(word, dict) or not plain(word.get('word')):
        raise ValueError('Missing Wisdom headword')
    translations = list(dict.fromkeys(plain(row.get('word')) for row in data.get('translations', [])
                                     if isinstance(row, dict) and plain(row.get('word'))))
    examples = [plain(value).lstrip('• ').strip() for value in word.get('source_examples') or []
                if plain(value)]
    if not examples:
        for markup in word.get('examples') or []:
            if not isinstance(markup, str):
                continue
            soup = BeautifulSoup(markup, 'html.parser')
            for tag in soup(['i', 'b', 'script', 'style']):
                tag.decompose()
            examples.extend(line.strip().lstrip('• ').strip() for line in soup.get_text('\n').splitlines()
                            if line.strip().lstrip('• ').strip())
    phonetic = plain(word.get('word_class_body'))
    ipa = re.search(r'/[^/]+/', phonetic)
    word_class = word.get('word_class') or {}
    return dict(word=plain(word['word']), translation_uz='; '.join(translations),
                definition_en=plain(word.get('definition')),
                example_en=next((line for line in examples if len(line.split()) >= 3
                                 and line.endswith(('.', '?', '!'))), examples[0] if examples else ''),
                examples=examples, phonetic=ipa.group() if ipa else '',
                usage_uz='\n'.join(plain(row.get('body')) for row in data.get('grammars') or []
                                   if isinstance(row, dict)),
                word_class=plain(word_class.get('word_class')) if isinstance(word_class, dict) else '',
                image_url=media_url(word.get('image')), br_audio=media_url(word.get('br_audio')),
                us_audio=media_url(word.get('us_audio')),
                source_url='https://wisdomlugati.uz/', provider='Wisdom')


async def lookup(word: str) -> dict | None:
    """Return an exact dictionary entry; outages/misses preserve tutor data."""
    global _retry_after
    query = ' '.join(word.split())
    if not query or len(query) > 120 or time.monotonic() < _retry_after:
        return None
    try:
        url = API + '/catalogue/search?' + urlencode(dict(page=1, per_page=100, search=query, order='asc'))
        payload = json.loads((await fetcher.fetch(url)).text)
        items = payload['data']['items']
        if not isinstance(items, list):
            raise ValueError('Invalid Wisdom search response')
        match = next((row for row in items if isinstance(row, dict)
                      and isinstance(row.get('word'), str)
                      and ' '.join(row['word'].split()).casefold() == query.casefold()), None)
        if not match:
            return None
        identifier = match.get('id', '')
        if not isinstance(identifier, str) or not re.fullmatch(r'[a-f0-9]{24}', identifier):
            raise ValueError('Invalid Wisdom word ID')
        detail = json.loads((await fetcher.fetch(API + f'/words/{identifier}/view')).text)
        entry = parse_entry(detail['data'])
        if entry['word'].casefold() != query.casefold():
            return None
        return entry
    except (FetchError, ValueError, KeyError, TypeError, AttributeError):
        logger.warning('Wisdom lug‘ati vaqtincha mavjud emas: %s', query)
        _retry_after = time.monotonic() + 60
        return None


def enrich(item: dict, entry: dict | None) -> dict:
    """Keep the tutor's chosen word and any fields absent from the dictionary."""
    if not entry:
        return item
    return {**item, **{key: value for key, value in entry.items()
                      if value and key != 'word'}}
