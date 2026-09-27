"""
Scraper'ni jonli saytda tekshirish (Phase 2.2).

Ishlatilishi (backend/ papkasidan):

    python scripts/check_scraper.py https://ieltsextremes.com/reading/...
    # yoki konteynerda:
    docker compose exec backend python scripts/check_scraper.py <url>

Nima uchun alohida skript?  Scraper selektorlari jonli saytda
SINALMAGAN — ular WordPress tuzilishiga qarab yozilgan. Selektor
eskirganini bilish uchun butun ilovani ishga tushirish shart emas:
shu skript yetarli.

Chiqish:
    qatlam     — "site" (1-qatlam ishladi) yoki "trafilatura" (2-qatlam)
    so'z soni  — matn hajmi
    birinchi   — matnning boshi (ko'z bilan tekshirish uchun)

Agar qatlam DOIM "trafilatura" bo'lib chiqsa — 1-qatlam selektorlari
eskirgan, `IELTSEXTREMES_RULES` ni yangilash kerak.
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

# Skriptni to'g'ridan-to'g'ri (`python scripts/check_scraper.py`) ishga
# tushirganda ham `backend/` import yo'lida bo'lishi uchun.
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from services.content.ieltsextremes import (  # noqa: E402
    IELTSEXTREMES_HOST,
    ScraperError,
    ieltsextremes,
)


async def check(url: str) -> int:
    """Bitta URL ni tekshiradi. Chiqish kodi: 0 — muvaffaqiyat."""
    print(f"URL       : {url}")
    print(f"Tegishlimi: {ieltsextremes.matches(url)}")
    if not ieltsextremes.matches(url):
        print(f"OGOHLANTIRISH: bu URL {IELTSEXTREMES_HOST} domeniga tegishli emas.")

    try:
        article = await ieltsextremes.fetch(url)
    except ScraperError as exc:
        print(f"XATO      : {exc}")
        return 1

    print(f"Qatlam    : {article.extractor}")
    print(f"Keshdan   : {article.from_cache}")
    print(f"Sarlavha  : {article.title or '(topilmadi)'}")
    print(f"So'z soni : {article.word_count}")
    print("-" * 60)
    print(article.body[:800])
    print("-" * 60)

    if article.extractor != "site":
        print(
            "\nDIQQAT: 1-qatlam (saytga xos selektorlar) ishlamadi — "
            "matn trafilatura orqali olindi.\n"
            "Selektorlarni yangilash kerak bo'lishi mumkin: "
            "services/content/ieltsextremes.py -> IELTSEXTREMES_RULES"
        )
    return 0


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    return asyncio.run(check(sys.argv[1]))


if __name__ == "__main__":
    raise SystemExit(main())
