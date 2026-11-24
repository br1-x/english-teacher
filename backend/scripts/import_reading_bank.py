"""Build data/reading/bank.json from saved IELTS Reading practice pages (ieltsmaterials.uz).

Used with the permission of the material's owner; every test keeps its source name and URL,
and the app shows them above the passage. The bank is downloaded content, so it lives in the
data directory and is never committed.

Each page holds one passage (or a full test with three) and its questions as HTML; the answer
key and explanations come from the page's `reading-answer-explanations-*.js` file. Pages
without a key are skipped. The question HTML is reduced to a small allowlist of tags and
attributes, and drag-and-drop gaps become <select> lists, so the client renders it safely
and the answers can only be checked on the server.

    python scripts/import_reading_bank.py <pages dir> <scripts dir> [-o data/reading/bank.json]
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

from bs4 import BeautifulSoup, Comment, NavigableString, Tag

SOURCE_NAME = "ieltsmaterials.uz (IELTSwithJurabek)"
SOURCE_SITE = "https://ieltsmaterials.uz/reading"
ALLOWED_TAGS = {
    "p", "h2", "h3", "h4", "h5", "strong", "b", "em", "i", "u", "br", "ul", "ol", "li", "table", "thead",
    "tbody", "tr", "th", "td", "div", "span", "label", "input", "select", "option", "sup", "sub", "blockquote",
}
ALLOWED_ATTRS = {"name", "value", "type", "placeholder", "colspan", "rowspan", "data-question", "data-limit", "class"}
KEEP_CLASSES = {
    "question-group", "question-group-title", "question", "question-text", "options", "notes-picture",
    "notes-center-title", "notes-head", "notes-bullets", "multi-select-question", "drag-options", "drag-item",
    "summary-box", "table-wrapper", "drop-paragraph", "rb-select", "rb-input", "rb-list",
}
INPUT_TYPES = {"radio", "checkbox", "text"}
QNAME = re.compile(r"^q\d+(?:_\d+)*$")


def load_explanations(script: Path) -> dict | None:
    match = re.search(r"=\s*(\{.*\})\s*;?\s*$", script.read_text(encoding="utf-8"), re.S)
    if not match:
        return None
    data = json.loads(match.group(1))
    items = data.get("items") or {}
    return items if items and all(str(v.get("answer") or "").strip() for v in items.values()) else None


def drag_options(soup: BeautifulSoup) -> dict[str, list[tuple[str, str]]]:
    groups: dict[str, list[tuple[str, str]]] = {}
    for index, box in enumerate(soup.select(".drag-options")):
        for item in box.select(".drag-item"):
            if not item.get("data-group"):
                item["data-group"] = f"list-{index}"
    for item in soup.select(".drag-item"):
        group, answer = item.get("data-group"), item.get("data-answer")
        if group and answer:
            groups.setdefault(group, []).append((answer, " ".join(item.get_text(" ").split())))
    return groups


def replace_drop_zones(root: Tag, soup: BeautifulSoup, groups: dict[str, list[tuple[str, str]]]) -> None:
    for zone in root.select(".drop-zone"):
        target, group = zone.get("data-target"), zone.get("data-group")
        if not group:
            # Some pages leave the group off: use the option list that comes just before the gap.
            # (A heading gap in the passage comes before its list in the questions panel.)
            near = zone.find_previous(class_="drag-item") or zone.find_next(class_="drag-item")
            group = near.get("data-group") if near else None
        options = groups.get(group or "")
        if not target or not options:
            zone.decompose()
            continue
        number = target[1:]
        select = soup.new_tag("select", attrs={"name": target, "class": "rb-select"})
        blank = soup.new_tag("option", attrs={"value": ""})
        blank.string = number
        select.append(blank)
        for value, label in options:
            option = soup.new_tag("option", attrs={"value": value})
            option.string = label
            select.append(option)
        zone.replace_with(select)
    # The hidden text inputs that carried the drop-zone value are now duplicates of the selects.
    names = {select.get("name") for select in root.find_all("select")}
    for field in root.find_all("input"):
        if field.get("name") in names or "display:none" in (field.get("style") or "").replace(" ", ""):
            field.decompose()


RANGE_CHOICE = re.compile(r"^q(\d+)_(\d+)_choice$")
DRAG_HINT = re.compile(r"\bDrag (?:each|the|an?)\b[^.<]*\.", re.I)


def normalize_names(root: Tag) -> None:
    """'q5_7_choice' (questions 5 to 7 share one tick list) -> 'q5_6_7'."""
    for field in root.find_all("input"):
        match = RANGE_CHOICE.match(field.get("name") or "")
        if match:
            first, last = int(match.group(1)), int(match.group(2))
            field["name"] = "q" + "_".join(str(n) for n in range(first, last + 1))


def sanitize(root: Tag) -> str:
    normalize_names(root)
    for text in root.find_all(string=DRAG_HINT):
        text.replace_with(DRAG_HINT.sub("Choose the answer from the list in each gap.", str(text)))
    for node in root.find_all(string=lambda text: isinstance(text, Comment)):
        node.extract()
    for node in root.select(".question-anchor, script, style, button, svg, img, iframe, noscript"):
        node.decompose()
    for node in list(root.find_all(True)):
        if node.name not in ALLOWED_TAGS:
            node.unwrap()
            continue
        if node.name == "input":
            kind = (node.get("type") or "text").lower()
            if kind not in INPUT_TYPES or not QNAME.match(node.get("name") or "") or \
                    "display:none" in (node.get("style") or "").replace(" ", ""):
                node.decompose()
                continue
        for attr in list(node.attrs):
            if attr not in ALLOWED_ATTRS:
                del node.attrs[attr]
        classes = [c for c in node.get("class") or [] if c in KEEP_CLASSES]
        if node.name == "input" and node.get("type", "text") == "text":
            classes = ["rb-input"]
            node["autocomplete"] = "off"
            node["placeholder"] = node["name"][1:].replace("_", "–")
        if node.name == "div" and "drag-item" in (node.get("class") or []):
            node.name = "li"
        if node.name == "div" and "drag-options" in (node.get("class") or []):
            node.name = "ul"
            classes = ["rb-list"]
        if classes:
            node["class"] = classes
        elif "class" in node.attrs:
            del node.attrs["class"]
    html = str(root.decode_contents())
    return re.sub(r"\n\s*\n+", "\n", html).strip()


def strip_heading(passage: Tag) -> None:
    """Drop the 'PASSAGE 1' line that repeats the panel title."""
    first = passage.find("p")
    if first and re.fullmatch(r"\s*PASSAGE\s*\d\s*", first.get_text() or "", re.I):
        first.decompose()


def question_names(html: str) -> set[str]:
    return set(re.findall(r'name="(q\d+(?:_\d+)*)"', html))


def parse_page(page: Path, scripts: Path, rel_url: str) -> dict | None:
    raw = page.read_text(encoding="utf-8")
    key_script = next((m for m in re.findall(r"reading-answer-explanations-([A-Za-z0-9-]+)\.js", raw)), None)
    explanations = load_explanations(scripts / f"reading-answer-explanations-{key_script}.js") if key_script else None
    if not explanations:
        return None
    soup = BeautifulSoup(raw, "html.parser")
    groups = drag_options(soup)
    parts = []
    for index in (1, 2, 3):
        passage_panel = soup.find(id=f"p{index}_passagePanel")
        questions_panel = soup.find(id=f"p{index}_questionsPanel")
        if passage_panel is None or questions_panel is None:
            continue
        passage = passage_panel.select_one(".passage-content") or passage_panel
        title_tag = passage.find(["h3", "h2"])
        title = " ".join(title_tag.get_text(" ").split()) if title_tag else f"Passage {index}"
        strip_heading(passage)
        replace_drop_zones(passage, soup, groups)
        replace_drop_zones(questions_panel, soup, groups)
        for heading in questions_panel.select("h2.section-title"):
            heading.decompose()
        passage_html, questions_html = sanitize(passage), sanitize(questions_panel)
        numbers = sorted({int(n) for name in question_names(passage_html + questions_html)
                          for n in name[1:].split("_")})
        parts.append({"number": index, "title": title, "passage_html": passage_html,
                      "questions_html": questions_html, "questions": numbers})
    if not parts:
        return None
    answers = {str(k): " ".join(str(v["answer"]).split()) for k, v in explanations.items()}
    reachable = {n for part in parts for n in part["questions"]}
    missing = [k for k in answers if int(k) not in reachable]
    if missing:
        print(f"skip {page.name}: no input for questions {missing}", file=sys.stderr)
        return None
    title_match = re.search(r"<title>([^<|]+)", raw)
    label = " ".join(title_match.group(1).split()) if title_match else page.stem
    full = len(parts) > 1
    number = re.search(r"(\d+)(?:\.(\d+))?\.html$", page.name)
    test_id = (f"full-{number.group(1)}" if full else f"p{number.group(1)}-{number.group(2)}") if number \
        else re.sub(r"\W+", "-", page.stem).lower()
    return {
        "id": test_id[:48],
        "kind": "full" if full else "passage",
        "label": label.replace("Reading Full", "Full test") if full else f"Passage {number.group(1)}.{number.group(2)}"
        if number else label,
        "title": " · ".join(part["title"] for part in parts),
        "minutes": 60 if full else 20,
        "source_name": SOURCE_NAME,
        "source_url": "https://ieltsmaterials.uz" + quote(rel_url),
        "parts": parts,
        "question_count": len(answers),
        "answers": answers,
        "explanations": {str(k): {f: str(v.get(f) or "").strip() for f in ("location", "evidence", "why", "others")}
                         for k, v in explanations.items()},
    }


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("pages", help="directory of saved pages, named like 'Passage_1s__Passage_1.33.html'")
    parser.add_argument("scripts", help="directory of the pages' reading-answer-explanations-*.js files")
    parser.add_argument("-o", "--out", default="data/reading/bank.json")
    args = parser.parse_args(argv)
    tests, skipped = [], []
    for page in sorted(Path(args.pages).glob("*.html")):
        rel = "/Reading/" + page.name.replace("__", "/").replace("_", " ")
        test = parse_page(page, Path(args.scripts), rel)
        (tests if test else skipped).append(test or page.name)

    def order(test: dict) -> tuple:
        digits = [int(n) for n in re.findall(r"\d+", test["id"])]
        return (test["kind"] != "full", digits)

    tests.sort(key=order)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"version": 1, "source": {"name": SOURCE_NAME, "url": SOURCE_SITE}, "tests": tests},
                              ensure_ascii=False), encoding="utf-8")
    kinds = {kind: sum(1 for t in tests if t["kind"] == kind) for kind in ("full", "passage")}
    print(f"wrote {out}: {kinds['full']} full tests, {kinds['passage']} passages, "
          f"{sum(t['question_count'] for t in tests)} questions; skipped {len(skipped)} without an answer key")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
