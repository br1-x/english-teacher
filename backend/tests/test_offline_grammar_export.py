"""Leak test: the offline grammar bundle must never ship answer keys or drills."""
import importlib.util
import json
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'export_offline_grammar.py'
SOURCE_DIR = Path(__file__).resolve().parents[1] / 'curriculum' / 'grammar_lessons'
spec = importlib.util.spec_from_file_location('export_offline_grammar', SCRIPT)
exporter = importlib.util.module_from_spec(spec)
spec.loader.exec_module(exporter)

FORBIDDEN_KEYS = {
    'answer', 'drills', 'alternatives', 'correction', 'wrong_index', 'questions',
    'discovery', 'guided',
}


def _keys(value):
    if isinstance(value, dict):
        for key, child in value.items():
            yield key
            yield from _keys(child)
    elif isinstance(value, list):
        for child in value:
            yield from _keys(child)


@pytest.fixture(scope='module')
def exported(tmp_path_factory):
    out_dir = tmp_path_factory.mktemp('offline_grammar')
    index = exporter.export(out_dir)
    return out_dir, index


def test_no_exported_file_contains_answer_keys(exported):
    out_dir, _ = exported
    files = sorted(out_dir.glob('*.json'))
    assert files, 'exporter wrote no files'
    for path in files:
        data = json.loads(path.read_text(encoding='utf-8'))
        leaked = FORBIDDEN_KEYS & set(_keys(data))
        assert not leaked, f'{path.name} leaks keys: {sorted(leaked)}'


def test_every_topic_is_exported(exported):
    out_dir, index = exported
    source_ids = {p.stem for p in SOURCE_DIR.glob('*.json')}
    index_ids = {row['id'] for row in index}
    assert index_ids == source_ids
    assert len(index) == len(source_ids) == 101
    for topic_id in source_ids:
        assert (out_dir / f'{topic_id}.json').is_file(), topic_id
    written = json.loads((out_dir / 'index.json').read_text(encoding='utf-8'))
    assert {row['id'] for row in written} == source_ids
    for row in written:
        assert set(row) == {'id', 'level', 'title', 'order'}
    assert sorted(row['order'] for row in written) == list(range(1, len(written) + 1))


def test_teaching_content_is_kept(exported):
    out_dir, _ = exported
    lesson = json.loads((out_dir / 'a1-adjectives.json').read_text(encoding='utf-8'))
    assert lesson['title']
    assert lesson['teaching']['explanation_uz']
    assert lesson['teaching']['forms']
    assert lesson['teaching']['mistakes']
