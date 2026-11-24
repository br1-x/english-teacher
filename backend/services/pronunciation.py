"""Word-level speech checks shared by Speaking, the Speaking mock, shadowing and picture description.

`services/stt.transcribe(..., words=True)` returns every recognised word with a confidence:
the local faster-whisper model gives a real per-word probability, Groq only a per-segment
one. A low confidence means the recogniser was unsure what it heard, which often (not
always) points at an unclear or mispronounced word, so the UI calls these words
"noaniq eshitilgan" and never "wrong".
"""
from __future__ import annotations

import re
from typing import Any

# Below these the recogniser was unsure. Segment confidence is coarser, so it needs a lower bar.
WORD_THRESHOLD = 0.5
SEGMENT_THRESHOLD = 0.55
MAX_UNCLEAR = 8

# Short function words are rarely a pronunciation problem worth practising on their own.
STOPWORDS = frozenset(
    "a an the of to in on at by for and or but so if is am are was were be been it its i you he she we they "
    "me him her us them my your his our their this that these those do does did not no yes".split()
)

CONTRACTIONS = {
    "i'm": "i am", "it's": "it is", "that's": "that is", "there's": "there is", "he's": "he is",
    "she's": "she is", "what's": "what is", "don't": "do not", "doesn't": "does not", "didn't": "did not",
    "can't": "cannot", "won't": "will not", "isn't": "is not", "aren't": "are not", "wasn't": "was not",
    "i've": "i have", "we've": "we have", "they've": "they have", "you're": "you are", "we're": "we are",
    "they're": "they are", "i'll": "i will", "we'll": "we will", "i'd": "i would", "let's": "let us",
}
_EDGE_PUNCTUATION = re.compile(r"^[^\w']+|[^\w']+$")


def normalize(token: str) -> str:
    """Lowercase word without surrounding punctuation; curly apostrophes become straight ones."""
    return _EDGE_PUNCTUATION.sub("", token.replace("’", "'").replace("ʼ", "'").lower()).strip("'")


def tokens(text: str) -> list[str]:
    """Normalised words with common contractions expanded ("it's" and "it is" compare equal)."""
    out: list[str] = []
    for raw in text.split():
        word = normalize(raw)
        if word:
            out += CONTRACTIONS.get(word, word).split()
    return out


def analyse(words: list[dict[str, Any]] | None, source: str | None) -> dict[str, Any] | None:
    """Transcript words with confidence and an `unclear` flag; None without word data."""
    if not words:
        return None
    threshold = WORD_THRESHOLD if source == "word" else SEGMENT_THRESHOLD
    shown: list[dict[str, Any]] = []
    weakest: dict[str, float] = {}
    for item in words:
        text = str(item.get("word") or "").strip()
        if not text:
            continue
        confidence = float(item.get("confidence") or 0.0)
        key = normalize(text)
        unclear = bool(key) and key not in STOPWORDS and len(key) > 2 and confidence < threshold
        if unclear:
            weakest[key] = min(confidence, weakest.get(key, 1.0))
        shown.append({"text": text, "confidence": round(confidence, 2), "unclear": unclear})
    unclear_words = sorted(weakest, key=lambda word: weakest[word])[:MAX_UNCLEAR]
    keep = set(unclear_words)
    for item in shown:
        item["unclear"] = item["unclear"] and normalize(item["text"]) in keep
    return {"source": "word" if source == "word" else "segment", "words": shown, "unclear": unclear_words, "tips": {}}


def attach_tips(analysis: dict[str, Any] | None, tips: list[dict[str, str]]) -> None:
    """Adds the model's IPA and Uzbek hint to the unclear words it was asked about."""
    if not analysis:
        return
    wanted = set(analysis["unclear"])
    for tip in tips:
        word = normalize(tip.get("word") or "")
        if word in wanted:
            analysis["tips"][word] = {"ipa": tip.get("ipa") or "", "tip_uz": tip.get("tip_uz") or ""}


def compare(reference: str, heard: str) -> dict[str, Any]:
    """Word diff of a model sentence against what the learner said (shadowing).

    Every reference word is `ok` when it appears in order in the transcript (longest common
    subsequence over normalised words); `extra` lists words the learner added.
    """
    ref_raw = [raw for raw in reference.split() if normalize(raw)]
    # Expanded contractions are compared word by word, but shown as the original token.
    a: list[str] = []
    units_of: list[range] = []
    for raw in ref_raw:
        parts = CONTRACTIONS.get(normalize(raw), normalize(raw)).split()
        units_of.append(range(len(a), len(a) + len(parts)))
        a += parts
    b = tokens(heard)
    lcs = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a) - 1, -1, -1):
        for j in range(len(b) - 1, -1, -1):
            lcs[i][j] = lcs[i + 1][j + 1] + 1 if a[i] == b[j] else max(lcs[i + 1][j], lcs[i][j + 1])
    matched_units: set[int] = set()
    extra: list[str] = []
    i = j = 0
    while i < len(a) and j < len(b):
        if a[i] == b[j]:
            matched_units.add(i)
            i += 1
            j += 1
        elif lcs[i + 1][j] >= lcs[i][j + 1]:
            i += 1
        else:
            extra.append(b[j])
            j += 1
    extra += b[j:]
    ok_tokens = [all(unit in matched_units for unit in units) for units in units_of]
    total = len(ref_raw) or 1
    hits = sum(ok_tokens)
    return {
        "words": [{"text": raw, "ok": ok} for raw, ok in zip(ref_raw, ok_tokens)],
        "missed": [normalize(raw) for raw, ok in zip(ref_raw, ok_tokens) if not ok],
        "extra": extra[:12],
        "accuracy": round(100 * hits / total),
    }
