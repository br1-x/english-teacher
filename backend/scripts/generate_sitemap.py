"""Writes web/public/sitemap.xml from the public, indexable pages only.

Included: home, /download/, and the public guest lesson pages (grammar topics and shadowing sets).
Never included: admin pages (/db), login/register, API routes, learner-only pages.

Run before the web build:  python3 backend/scripts/generate_sitemap.py
"""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "web" / "public"
BASE = "https://selfeng.app"


def _ids(index_path: Path) -> list[str]:
    data = json.loads(index_path.read_text(encoding="utf-8"))
    rows = data if isinstance(data, list) else data.get("lessons") or data.get("sets") or data.get("items") or []
    return [row["id"] for row in rows if isinstance(row, dict) and row.get("id")]


def main() -> None:
    today = dt.date.today().isoformat()
    urls: list[tuple[str, str]] = [(f"{BASE}/", "1.0"), (f"{BASE}/download/", "0.9")]
    for topic in _ids(PUBLIC / "offline" / "grammar" / "index.json"):
        urls.append((f"{BASE}/free/{topic}", "0.7"))
    for set_id in _ids(PUBLIC / "offline" / "shadowing" / "index.json"):
        urls.append((f"{BASE}/free/shadow-{set_id}", "0.6"))
    body = "\n".join(
        f"  <url><loc>{escape(loc)}</loc><lastmod>{today}</lastmod><priority>{prio}</priority></url>"
        for loc, prio in urls
    )
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
           f"{body}\n</urlset>\n")
    (PUBLIC / "sitemap.xml").write_text(xml, encoding="utf-8")
    print(f"sitemap.xml: {len(urls)} URLs")


if __name__ == "__main__":
    main()
