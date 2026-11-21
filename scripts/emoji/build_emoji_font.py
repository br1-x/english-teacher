#!/usr/bin/env python3
"""Builds the SelfEmoji colour fonts (Apple-style images) used across the web app and APK.

Two CBDT fonts share one family, split by unicode-range:
  * core: every emoji the app's own code uses (small, always ready);
  * full: the remaining emoji, for AI replies and user text (web loads it only when needed).

Usage (from the repo root):
    npm pack emoji-datasource-apple@15.1.2 && tar xzf emoji-datasource-apple-15.1.2.tgz -C <dir>
    python3 scripts/emoji/build_emoji_font.py <dir>/package

Requires Docker; nanoemoji runs in a python:3.11 container (image selfeng-nanoemoji:local,
created on first run). Apple emoji artwork is © Apple Inc.; see third_party/apple-emoji/NOTICE.md.
"""
from __future__ import annotations

import base64
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FONT_DIR = ROOT / "web/public/fonts"
CSS_FILE = ROOT / "web/src/emoji-font.css"
SW_FILE = ROOT / "web/public/sw.js"
IMAGE = "selfeng-nanoemoji:local"

# Used as plain UI glyphs (play, checkmarks, arrows), never as colour emoji.
TEXT_GLYPHS = {0x2194, 0x2197, 0x23F9, 0x25B2, 0x25B6, 0x25BA, 0x25BC, 0x25C9, 0x2713, 0x2715, 0x2717}
EMOJI = re.compile(
    "(?:[\U0001F1E6-\U0001F1FF]{2}|[⌚-⏿Ⓜ▪-➿⤴⤵⬅-⭕〰〽"
    "㊗㊙\U0001F000-\U0001FAFF]️?(?:[\U0001F3FB-\U0001F3FF])?"
    "(?:‍[☀-➿\U0001F000-\U0001FAFF]️?)*)")


def sequence(text: str) -> tuple[int, ...]:
    return tuple(ord(c) for c in text if c != "️")


def used_in_app() -> set[tuple[int, ...]]:
    found: set[tuple[int, ...]] = set()
    files = [*ROOT.glob("web/src/**/*.ts"), *ROOT.glob("web/src/**/*.tsx"), *ROOT.glob("backend/**/*.py")]
    for path in files:
        if "/tests/" in str(path) or "node_modules" in str(path):
            continue
        for match in EMOJI.findall(path.read_text(encoding="utf-8")):
            found.add(sequence(match))
    return found


def allowed(seq: tuple[int, ...]) -> bool:
    # Keycaps and ©/®/™ would turn ordinary digits, '#' and symbols into pictures.
    if any(cp < 0x2190 and cp not in (0x200D, 0x20E3) for cp in seq) or 0x20E3 in seq:
        return False
    return not (len(seq) == 1 and seq[0] in TEXT_GLYPHS)


def catalogue(package: Path) -> tuple[dict[tuple[int, ...], Path], set[tuple[int, ...]]]:
    """Every Apple image by codepoint sequence, plus the text-default singles (✈, ❄ …)."""
    images_dir = package / "img/apple/64"
    images: dict[tuple[int, ...], Path] = {}
    text_default: set[tuple[int, ...]] = set()
    for entry in json.loads((package / "emoji.json").read_text(encoding="utf-8")):
        png = images_dir / entry["image"]
        if not entry.get("has_img_apple") or not png.exists():
            continue
        parts = entry["unified"].upper().split("-")
        seq = tuple(int(part, 16) for part in parts if part != "FE0F")
        images[seq] = png
        if len(parts) == 2 and parts[1] == "FE0F":
            text_default.add(seq)
    return images, text_default


def write_svgs(selection: dict[tuple[int, ...], Path], folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for seq, png in selection.items():
        data = base64.b64encode(png.read_bytes()).decode()
        name = "_".join(f"{cp:04x}" for cp in seq)
        (folder / f"emoji_u{name}.svg").write_text(
            '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
            f'viewBox="0 0 64 64" width="64" height="64"><image width="64" height="64" '
            f'xlink:href="data:image/png;base64,{data}"/></svg>')


def build(folder: Path, family: str, output: Path) -> None:
    if not subprocess.run(["docker", "image", "inspect", IMAGE], capture_output=True).returncode == 0:
        subprocess.run(["docker", "run", "--name", "nanoemoji-build", "python:3.11-slim", "pip", "install", "-q", "nanoemoji"], check=True)
        subprocess.run(["docker", "commit", "nanoemoji-build", IMAGE], check=True)
        subprocess.run(["docker", "rm", "nanoemoji-build"], check=True)
    # Square 1.17em glyphs on a 1024 upem, like Noto Color Emoji; bitmaps at the source size.
    subprocess.run(["docker", "run", "--rm", "-v", f"{folder.parent}:/w", "-w", "/w", IMAGE, "sh", "-c",
                    f"nanoemoji --color_format cbdt --family {family} --upem 1024 --width 1200 "
                    f"--ascender 950 --descender -250 --bitmap_resolution 64 "
                    f"--output_file {output.name} {folder.name}/*.svg >/dev/null 2>&1 && "
                    f"cp build/{output.name} /w/{output.name} && chown {_uid()} /w/{output.name}; rm -rf build"], check=True)
    shutil.move(folder.parent / output.name, output)


def _uid() -> str:
    import os
    return f"{os.getuid()}:{os.getgid()}"


def ranges(codepoints: set[int]) -> str:
    spans, ordered = [], sorted(codepoints)
    start = prev = ordered[0]
    for cp in ordered[1:] + [None]:
        if cp is not None and cp == prev + 1:
            prev = cp
            continue
        spans.append(f"U+{start:X}" if start == prev else f"U+{start:X}-{prev:X}")
        if cp is not None:
            start = prev = cp
    return ", ".join(spans)


def main(package: Path) -> None:
    images, text_default = catalogue(package)
    images = {seq: path for seq, path in images.items() if allowed(seq)}
    in_app = {seq for seq in used_in_app() if seq in images}
    app_cps = {seq[0] for seq in in_app if len(seq) == 1}
    # Sequences starting with an app emoji live in the core font too, or they would render in pieces.
    core = {seq: images[seq] for seq in images if seq in in_app or (len(seq) > 1 and seq[0] in app_cps)}
    # Text-default symbols (✈, ❄ …) become colour only where the app itself uses them as emoji.
    full = {seq: path for seq, path in images.items() if seq not in core and seq not in text_default}
    core_cps = {cp for seq in core for cp in seq if cp != 0x200D}
    full_cps = {cp for seq in full for cp in seq if cp != 0x200D} - core_cps

    names: dict[str, str] = {}
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        for name, selection in (("core", core), ("full", full)):
            write_svgs(selection, work / name)
            built = work / f"selfemoji-{name}.ttf"
            build(work / name, f"SelfEmoji{name.title()}", built)
            # Content-hashed names: the service worker caches fonts by URL, so a rebuilt
            # font must get a new URL or offline users keep the old one forever.
            digest = hashlib.sha256(built.read_bytes()).hexdigest()[:8]
            names[name] = f"selfemoji-{name}-{digest}.ttf"
            for old in FONT_DIR.glob(f"selfemoji-{name}*.ttf"):
                old.unlink()
            shutil.copy(built, FONT_DIR / names[name])

    CSS_FILE.write_text(
        "/* Generated by scripts/emoji/build_emoji_font.py — Apple-style colour emoji everywhere. */\n"
        "@font-face {\n  font-family: 'SelfEmoji';\n  font-display: swap;\n"
        f"  src: url('/fonts/{names['core']}') format('truetype');\n"
        f"  unicode-range: {ranges(core_cps)};\n}}\n"
        "@font-face {\n  font-family: 'SelfEmoji';\n  font-display: swap;\n"
        f"  src: url('/fonts/{names['full']}') format('truetype');\n"
        f"  unicode-range: {ranges(full_cps)};\n}}\n", encoding="utf-8")
    sw = SW_FILE.read_text(encoding="utf-8")
    sw = re.sub(r'"/fonts/selfemoji-core[^"]*\.ttf"', f'"/fonts/{names["core"]}"', sw)
    SW_FILE.write_text(sw, encoding="utf-8")
    for name in ("core", "full"):
        size = (FONT_DIR / names[name]).stat().st_size
        print(f"{names[name]}: {len(core if name == 'core' else full)} emoji, {size / 1024:.0f} KB")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
