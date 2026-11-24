"""Imported Reading tests: the importer's sanitizing, keys staying on the server, grading and XP."""
from __future__ import annotations

import asyncio
import importlib.util
import json
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base, get_session
from deps import get_current_user
from models import ReadingBankAttempt, User, XpEvent
from routers import reading_bank as router
from services import reading_bank

PAGE = """<!DOCTYPE html><html><head><title>Passage 1.7 | IELTS</title></head><body>
<div class="passage-container" id="p1_passagePanel"><div class="passage-content">
<p><strong>PASSAGE 1</strong></p><h3>Bees</h3>
<p class="drop-paragraph"><span class="question-anchor"></span><span class="drop-zone" data-target="q4">4</span>
<input type="text" name="q4" style="display:none"><strong>A</strong> Bees make honey.<img src="x.png" onerror="alert(1)"></p>
<script>alert(1)</script></div></div>
<div class="questions-container" id="p1_questionsPanel"><h2 class="section-title">Questions 1-6</h2>
<div class="question-group"><div class="question-group-title">Questions 1-2</div>
<div class="question" data-question="1"><div class="question-text" onclick="steal()">1 Bees make honey.</div>
<div class="options"><label><input type="radio" name="q1" value="TRUE"> TRUE</label><label><input type="radio" name="q1" value="FALSE"> FALSE</label><label><input type="radio" name="q1" value="NOT GIVEN"> NOT GIVEN</label></div></div>
<p>Bees live in a <strong>2</strong><input type="text" name="q2" class="note-inline" style="color:red">.</p></div>
<div class="question-group"><p>Drag each heading to the correct paragraph.</p><div class="drag-options">
<div class="drag-item" draggable="true" data-answer="I">i Sweet work</div><div class="drag-item" draggable="true" data-answer="II">ii Danger</div></div></div>
<div class="question-group"><div class="question multi-select-question"><label><input type="checkbox" name="q3_5" value="A"> A</label>
<label><input type="checkbox" name="q3_5" value="B"> B</label><label><input type="checkbox" name="q3_5" value="C"> C</label>
<label><input type="checkbox" name="q3_5" value="D"> D</label></div></div>
</div><script src="../../assets/reading-answer-explanations-p1-7.js"></script></body></html>"""
KEY = {"test": "p1-7", "items": {
    "1": {"answer": "TRUE", "location": "Paragraph A", "evidence": "Bees make honey.", "why": "Matn aytadi.", "others": ""},
    "2": {"answer": "HIVE", "why": "w"}, "3": {"answer": "A"}, "4": {"answer": "I"}, "5": {"answer": "C"},
}}
# Questions 3 and 5 share one tick list (q3_5); question 4 is a heading gap in the passage.


def build(tmp_path, monkeypatch):
    spec = importlib.util.spec_from_file_location("import_reading_bank", "scripts/import_reading_bank.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    pages, scripts = tmp_path / "pages", tmp_path / "scripts"
    pages.mkdir(), scripts.mkdir()
    page = PAGE.replace('name="q3_5"', 'name="q3_5_choice_x"')  # placeholder, fixed below
    page = page.replace('name="q3_5_choice_x"', 'name="q3_5"')
    (pages / "Passage_1s__Passage_1.7.html").write_text(page, encoding="utf-8")
    (scripts / "reading-answer-explanations-p1-7.js").write_text(
        "window.READING_ANSWER_EXPLANATIONS = " + json.dumps(KEY) + ";", encoding="utf-8")
    out = tmp_path / "reading" / "bank.json"
    assert module.main([str(pages), str(scripts), "-o", str(out)]) == 0
    monkeypatch.setattr(reading_bank, "BANK_PATH", out)
    reading_bank.reload_bank()
    return json.loads(out.read_text(encoding="utf-8"))


def test_importer_sanitizes_and_converts_drag_gaps(tmp_path, monkeypatch):
    data = build(tmp_path, monkeypatch)
    test = data["tests"][0]
    assert test["id"] == "p1-7" and test["label"] == "Passage 1.7" and test["kind"] == "passage"
    assert test["source_url"].startswith("https://ieltsmaterials.uz/Reading/Passage%201s/")
    part = test["parts"][0]
    html = part["passage_html"] + part["questions_html"]
    for bad in ("<script", "onerror", "onclick", "<img", "style=", "draggable", "PASSAGE 1</strong>", "Drag each"):
        assert bad not in html, bad
    assert '<select class="rb-select" name="q4">' in part["passage_html"] and 'value="II"' in part["passage_html"]
    assert html.count('name="q4"') == 1
    assert 'class="rb-input"' in html and part["questions"] == [1, 2, 3, 4, 5]


@asynccontextmanager
async def client_for(tmp_path, monkeypatch):
    build(tmp_path, monkeypatch)
    engine = create_async_engine("sqlite+aiosqlite:///" + str(tmp_path / "rb.db"))
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with factory() as session:
        session.add_all([User(name="Reader"), User(name="Other")])
        await session.commit()
    app = FastAPI()
    app.include_router(router.router)

    async def session_dependency():
        async with factory() as session:
            yield session

    async def current_user(request: Request):
        async with factory() as session:
            return await session.get(User, int(request.headers.get("X-User", "1")))

    app.dependency_overrides[get_session] = session_dependency
    app.dependency_overrides[get_current_user] = current_user
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        try:
            yield client, factory
        finally:
            await engine.dispose()


def test_keys_stay_on_server_and_submit_grades_idempotently(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory):
            listed = (await client.get("/api/reading-bank")).json()
            assert listed["tests"][0]["id"] == "p1-7" and listed["tests"][0]["best"] is None
            detail = (await client.get("/api/reading-bank/p1-7")).json()
            assert "answers" not in detail and "explanations" not in detail and "HIVE" not in json.dumps(detail)
            body = {"attempt": "attempt-0001", "duration_seconds": 300,
                    "answers": {"1": "true", "2": " hive ", "3_5": ["C", "B"], "4": "II", "99": "x", "2_bad": ["A"]}}
            first = (await client.post("/api/reading-bank/p1-7/submit", json=body)).json()
            results = first["results"]
            assert first["correct"] == 3 and first["total"] == 5 and first["xp_awarded"] == 20
            assert results["1"]["correct"] and results["2"]["correct"] and not results["4"]["correct"]
            # The tick list: C is right (fills question 3), B is wrong (question 5, expected A).
            assert results["3"] == {**results["3"], "given": "C", "correct": True}
            assert results["5"]["given"] == "B" and not results["5"]["correct"] and results["5"]["expected"] == "A"
            assert results["1"]["explanation"]["evidence"] == "Bees make honey."
            assert "99" not in first["answers"] and "2_bad" not in first["answers"]
            again = (await client.post("/api/reading-bank/p1-7/submit", json=body)).json()
            assert again["id"] == first["id"] and again["xp_awarded"] == 0
            # A second attempt on the same day earns no more XP.
            second = (await client.post("/api/reading-bank/p1-7/submit", json={**body, "attempt": "attempt-0002"})).json()
            assert second["xp_awarded"] == 0
            async with factory() as session:
                assert await session.scalar(select(func.count(ReadingBankAttempt.id))) == 2
                assert await session.scalar(select(func.sum(XpEvent.amount))) == 20
            listed = (await client.get("/api/reading-bank")).json()
            assert listed["tests"][0]["best"]["correct"] == 3 and listed["tests"][0]["best"]["attempts"] == 2
            # Review is private to its learner.
            assert (await client.get(f"/api/reading-bank/attempts/{first['id']}", headers={"X-User": "2"})).status_code == 404
            assert (await client.get(f"/api/reading-bank/attempts/{first['id']}")).json()["correct"] == 3
            assert (await client.get("/api/reading-bank/nope")).status_code == 404
    asyncio.run(run())


def test_blank_submit_earns_no_xp(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory):
            data = (await client.post("/api/reading-bank/p1-7/submit", json={"attempt": "attempt-blank"})).json()
            assert data["correct"] == 0 and data["xp_awarded"] == 0 and data["band"] == 0.0
    asyncio.run(run())


def test_missing_bank_lists_nothing(tmp_path, monkeypatch):
    monkeypatch.setattr(reading_bank, "BANK_PATH", tmp_path / "none.json")
    reading_bank.reload_bank()
    assert reading_bank.bank()["tests"] == []
