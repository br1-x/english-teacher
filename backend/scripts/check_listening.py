"""
Listening scraper'ni tekshirish skripti.

Ishlatilishi (backend/ papkasidan):

    # Katalogni tekshirish — 20 kitob, 80 test bo'lishi kerak
    python scripts/check_listening.py catalog

    # Bitta testni tekshirish (audio + 4 bo'lim + javoblar)
    python scripts/check_listening.py https://ieltsextremes.com/cambrige-20-listening-test-1

    # Docker container ichida:
    docker compose exec backend python scripts/check_listening.py catalog

Vazifasi:
    - Katalog sahifasidan barcha Cambridge listening testlarini topadi
    - Test sahifasidan audio, 4 ta bo'lim savollari va javob kalitini ajratadi
    - Natijalarni ekranga chiqaradi (debugging uchun)

Chiqish:
    testlar soni     — katalogda topilgan testlar (80 bo'lishi kerak)
    savollar soni    — bo'limlar bo'yicha (1: 10 ta, 4: 10 ta)
    javobsiz savol   — baholab bo'lmaydigan savollar soni (0 bo'lishi kerak)
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

# Skriptni to'g'ridan-to'g'ri ishga tushirganda import yo'lini sozlash
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from services.content.ieltsextremes_listening import (  # noqa: E402
    ListeningScraperError,
    listening_scraper,
)

EXPECTED_BOOKS = 20
EXPECTED_TESTS = 80


async def check_catalog() -> int:
    """Katalogni tekshiradi: har bir kitobda qancha test bor."""
    print("=" * 70)
    print("🎧 IELTS Extremes Listening — Katalog Tekshiruvi")
    print("=" * 70)

    try:
        items = await listening_scraper.list_materials()
    except ListeningScraperError as exc:
        print(f"❌ XATO: {exc}")
        return 1

    by_book: dict[int, list[int]] = {}
    for item in items:
        by_book.setdefault(item.book, []).append(item.test)

    print(f"\n✅ Topildi: {len(items)} ta test, {len(by_book)} ta kitob")
    for book in sorted(by_book):
        print(f"   Cambridge {book:>2}: test {sorted(by_book[book])}")

    ok = True
    if len(by_book) != EXPECTED_BOOKS:
        print(f"\n⚠️  Kitoblar soni kutilganidan farq qiladi "
              f"({len(by_book)} != {EXPECTED_BOOKS})")
        ok = False
    if len(items) != EXPECTED_TESTS:
        print(f"⚠️  Testlar soni kutilganidan farq qiladi "
              f"({len(items)} != {EXPECTED_TESTS})")
        ok = False
    duplicates = len(items) - len({(i.book, i.test) for i in items})
    if duplicates:
        print(f"⚠️  Takrorlangan (kitob, test) juftliklari: {duplicates}")
        ok = False

    print("\n" + ("✅ Katalog to'g'ri." if ok else "❌ Katalogda muammo bor."))
    return 0 if ok else 1


async def check_material(url: str) -> int:
    """Bitta testni to'liq tekshiradi."""
    print("=" * 70)
    print("🎵 Listening Test Tekshiruvi")
    print("=" * 70)
    print(f"\nURL          : {url}")
    print(f"Tegishlimi   : {listening_scraper.matches(url)}")

    if not listening_scraper.matches(url):
        print(f"\n❌ XATO: URL {listening_scraper.host} domeniga tegishli emas.")
        return 1

    try:
        material = await listening_scraper.fetch(url)
    except ListeningScraperError as exc:
        print(f"\n❌ XATO: {exc}")
        return 1

    print(f"Sarlavha     : {material.title}")
    print(f"Kitob/Test   : {material.book} / {material.test}")
    print(f"Audio        : {material.audio_url}")
    print(f"Javoblar     : {material.answers_url}")
    print(f"Keshdan      : {material.from_cache}")

    print(f"\nBo'limlar:")
    for part in material.parts:
        print(f"   PART {part.part}: {len(part.questions):>2} ta savol")
        print(f"      {part.instruction[:80]}")

    answered = sum(1 for q in material.questions if q["answer"])
    print(f"\nJami savol   : {len(material.questions)}")
    print(f"Javobli      : {answered}")

    print(f"\nNamuna:")
    for question in material.questions[:3] + material.questions[-2:]:
        answer = repr(question["answer"])[:60] if question["answer"] else "—"
        print(f"   {question['id']:>2}. [{question['kind']}] "
              f"{question['prompt'][:52]} => {answer}")

    ok = bool(material.parts) and bool(material.questions)
    if not ok:
        print("\n❌ Savollar topilmadi — sahifa tuzilishi o'zgargan bo'lishi mumkin.")
        return 1
    if answered != len(material.questions):
        print(f"\n⚠️  {len(material.questions) - answered} ta savolda javob yo'q — "
              "ular baholab bo'lmaydi va UI'da ko'rsatilmaydi.")
        return 1

    print("\n✅ Material to'g'ri ajratildi.")
    return 0


def main() -> int:
    """Asosiy funksiya."""
    if len(sys.argv) < 2:
        print(__doc__)
        print("\nMisollar:")
        print("  python scripts/check_listening.py catalog")
        print("  python scripts/check_listening.py "
              "https://ieltsextremes.com/cambrige-20-listening-test-1")
        return 2

    arg = sys.argv[1]

    if arg.lower() == "catalog":
        return asyncio.run(check_catalog())
    if arg.startswith("http"):
        return asyncio.run(check_material(arg))

    print(f"❌ Noto'g'ri argument: {arg}")
    print("   'catalog' yoki to'liq URL kiriting")
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
