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


def test_guest_lesson_pages_have_own_canonical_and_title():
    import main  # noqa: PLC0415 - heavy import, only needed here

    home = main._seo_index_html("")
    assert 'rel="canonical" href="https://selfeng.app/"' in home

    lesson = main._seo_index_html("free/a1-be")
    assert 'rel="canonical" href="https://selfeng.app/free/a1-be"' in lesson
    assert 'property="og:url" content="https://selfeng.app/free/a1-be"' in lesson
    topic = main._guest_topic_titles()["a1-be"]
    assert f"<title>{topic} — SelfENG</title>" in lesson
