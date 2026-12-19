"""The offline shadowing bundle mirrors the curated sets and carries no learner or secret data."""
import importlib.util
import json
from pathlib import Path

import pytest

from services.shadowing import SETS

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'export_offline_shadowing.py'
spec = importlib.util.spec_from_file_location('export_offline_shadowing', SCRIPT)
exporter = importlib.util.module_from_spec(spec)
spec.loader.exec_module(exporter)

EXPECTED_SET_COUNT = 27
FORBIDDEN_KEYS = {'answer', 'answers', 'score', 'scores', 'accuracy', 'user_id', 'recording', 'transcript', 'password', 'token'}


@pytest.fixture(scope='module')
def exported(tmp_path_factory):
    out_dir = tmp_path_factory.mktemp('offline_shadowing')
    return out_dir, exporter.export(out_dir)


def test_export_runs_and_has_expected_count(exported):
    out_dir, index = exported
    assert len(SETS) == EXPECTED_SET_COUNT
    assert len(index) == EXPECTED_SET_COUNT
    written = json.loads((out_dir / 'index.json').read_text(encoding='utf-8'))
    assert written == index
    assert {row['id'] for row in written} == {s['id'] for s in SETS}
    assert sorted(row['order'] for row in written) == list(range(1, EXPECTED_SET_COUNT + 1))
    for row in written:
        assert set(row) == {'id', 'level', 'title', 'emoji', 'order', 'count'}
        assert (out_dir / f"{row['id']}.json").is_file()


def test_each_set_file_matches_curated_sentences(exported):
    out_dir, _ = exported
    for raw in SETS:
        data = json.loads((out_dir / f"{raw['id']}.json").read_text(encoding='utf-8'))
        assert data['sentences'] == list(raw['sentences'])
        assert data['level'] == raw['level']
        assert data['title'] == raw['title']
        assert set(data) == {'id', 'level', 'title', 'emoji', 'sentences'}


def test_no_secret_or_answer_keys_are_exported(exported):
    out_dir, _ = exported
    for path in out_dir.glob('*.json'):
        data = json.loads(path.read_text(encoding='utf-8'))
        stack = [data]
        while stack:
            value = stack.pop()
            if isinstance(value, dict):
                assert not (FORBIDDEN_KEYS & set(value)), path.name
                stack.extend(value.values())
            elif isinstance(value, list):
                stack.extend(value)
