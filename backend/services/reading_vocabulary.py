"""Select useful passage vocabulary while preserving its contextual meaning."""
from __future__ import annotations

import re

from services.vocabulary import build_vocabulary_prompt, parse_vocabulary


def build_reading_vocabulary_prompt(passage: str, difficulty: str) -> tuple[str, str]:
    system, prompt = build_vocabulary_prompt(passage, 'vocabulary', difficulty, count=12)
    system = system.replace('Return exactly 12', 'Return up to 12')
    system += (
        ' This is a READING PASSAGE analysis. Select up to 12 useful words or short '
        'collocations the student should learn to understand this passage at their level. '
        'Each word must be copied EXACTLY from the passage, keeping its inflected form; '
        'do not suggest absent synonyms, headings, proper names or entire sentences. '
        'Use at most 6 words per item. Explain the meaning used IN THIS PASSAGE, '
        'especially for words with multiple meanings. Translate that specific sense '
        'into Uzbek, not every dictionary sense. Copy example_en from the passage. '
        'usage_uz should briefly explain how the word is used here. '
        'Do not answer comprehension questions. If fewer useful items occur, return fewer.'
    )
    return system, prompt


def term_pattern(word: str) -> re.Pattern:
    return re.compile(r'(?<!\w)' + r'\s+'.join(re.escape(part) for part in word.split()) + r'(?!\w)', re.I)


def parse_reading_vocabulary(raw: str, passage: str) -> list[dict]:
    items = []
    paragraphs = re.split(r'\n{2,}', passage)
    sentences = re.split(r'(?<=[.!?])\s+|\n{2,}', passage)
    for item in parse_vocabulary(raw, limit=24):
        if len(item['word'].split()) > 6:
            continue
        pattern = term_pattern(item['word'])
        if not any(pattern.search(paragraph) for paragraph in paragraphs):
            continue
        # Save an actual passage excerpt, even if the model invented an example.
        sentence = next((text.strip() for text in sentences if pattern.search(text)), '')
        if sentence:
            match = pattern.search(sentence)
            start = max(0, match.start() - 180) if len(sentence) > 1500 else 0
            item['example_en'] = sentence[start:start + 1500]
        items.append(item)
        if len(items) == 12:
            break
    return items
