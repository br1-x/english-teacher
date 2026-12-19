"""SEO guard: the sitemap lists only public pages; admin, login and API paths are never indexed."""
from __future__ import annotations

import re
from pathlib import Path

PUBLIC = Path(__file__).resolve().parents[2] / "web" / "public"
FORBIDDEN = ("/db", "/api", "/admin", "/login", "/register", "/settings", "/profile")


def test_sitemap_lists_no_private_paths():
    xml = (PUBLIC / "sitemap.xml").read_text(encoding="utf-8")
    locs = re.findall(r"<loc>(.*?)</loc>", xml)
    assert locs and locs[0] == "https://selfeng.app/"
    for loc in locs:
        path = loc.removeprefix("https://selfeng.app")
        for bad in FORBIDDEN:
            assert not (path == bad or path.startswith(bad + "/")), f"{loc} must not be indexed"


def test_robots_blocks_admin_and_api():
    robots = (PUBLIC / "robots.txt").read_text(encoding="utf-8")
    for path in ("/api/", "/db", "/login", "/register"):
        assert f"Disallow: {path}" in robots
    assert "Sitemap: https://selfeng.app/sitemap.xml" in robots
