"""Reading bank extras: question-type drills, skimming, the weekly championship and friend challenges."""
from __future__ import annotations

import asyncio
import datetime as dt
import importlib.util
import json
import random
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base, get_session
from deps import get_current_user
from models import BotMarker, ReadingBankAttempt, ReadingSkimSet, User, XpEvent
from routers import reading_bank as bank_router
from routers import reading_extras as router
from services import bot_growth, reading_bank, reading_drills, reading_weekly, skimming

PAGE = """<!DOCTYPE html><html><head><title>Passage 1.9 | IELTS</title></head><body>
<div id="p1_passagePanel"><div class="passage-content"><h3>The Secret Life of Bees</h3>
<p><span class="drop-zone" data-target="q1" data-group="h">1</span><strong>A</strong> Bees make honey in summer.</p>
<p><span class="drop-zone" data-target="q2" data-group="h">2</span><strong>B</strong> A hive can hold many bees.</p></div></div>
<div id="p1_questionsPanel">
<div class="question-group"><div class="question-group-title">Questions 1-2</div>
<p>Choose the correct heading for each paragraph from the list of headings below.</p>
<div class="drag-options"><div class="drag-item" data-group="h" data-answer="I">i Home sweet home</div>
<div class="drag-item" data-group="h" data-answer="II">ii A sweet product</div></div></div>
<div class="question-group"><div class="question-group-title">Questions 3-4</div>
<p>Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.</p>
<div class="question"><div class="question-text">3 Bees make honey.</div><div class="options">
<label><input type="radio" name="q3" value="TRUE"> TRUE</label><label><input type="radio" name="q3" value="FALSE"> FALSE</label>
<label><input type="radio" name="q3" value="NOT GIVEN"> NOT GIVEN</label></div></div>
<div class="question"><div class="question-text">4 Bees like rain.</div><div class="options">
<label><input type="radio" name="q4" value="TRUE"> TRUE</label><label><input type="radio" name="q4" value="FALSE"> FALSE</label>
<label><input type="radio" name="q4" value="NOT GIVEN"> NOT GIVEN</label></div></div></div>
<div class="question-group"><div class="question-group-title">Questions 5-6</div>
<p>Complete the summary below. Choose ONE WORD ONLY from the passage.</p>
<p>Bees make <input type="text" name="q5"> and live in a <input type="text" name="q6">.</p></div>
<div class="question-group"><div class="question-group-title">Question 7</div><p>Choose the correct letter, A, B, C or D.</p>
<div class="question"><div class="question-text">7 The passage is mainly about</div><div class="options">
<label><input type="radio" name="q7" value="A"> A rain</label><label><input type="radio" name="q7" value="B"> B bees</label>
<label><input type="radio" name="q7" value="C"> C honey prices</label><label><input type="radio" name="q7" value="D"> D farms</label></div></div></div>
</div><script src="x/reading-answer-explanations-p1-9.js"></script></body></html>"""
KEY = {"items": {"1": {"answer": "II", "why": "A — asal haqida."}, "2": {"answer": "I"}, "3": {"answer": "TRUE"},
                 "4": {"answer": "NOT GIVEN"}, "5": {"answer": "honey"}, "6": {"answer": "hive"}, "7": {"answer": "B"}}}
SKIM_JSON = {"questions": [
    {"question": "What is the passage mainly about?", "options": ["Bees and honey", "Rain", "Cars", "Prices"],
     "answer": 0, "explanation_uz": "Matn asalarilar haqida."},
    {"question": "What is the writer's main purpose?", "options": ["To describe bees", "To sell honey",
                                                                   "To warn farmers", "To compare insects"],
     "answer": 0, "explanation_uz": "Tasvirlaydi."},
    {"question": "Which title best fits the passage?", "options": ["Busy bees", "Rainy days", "City life", "Old farms"],
     "answer": 0, "explanation_uz": "Sarlavha."},
]}


def build(tmp_path, monkeypatch):
    spec = importlib.util.spec_from_file_location("import_reading_bank", "scripts/import_reading_bank.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    pages, scripts = tmp_path / "pages", tmp_path / "scripts"
    pages.mkdir(), scripts.mkdir()
    (pages / "Passage_1s__Passage_1.9.html").write_text(PAGE, encoding="utf-8")
    (scripts / "reading-answer-explanations-p1-9.js").write_text("window.X = " + json.dumps(KEY) + ";", encoding="utf-8")
    out = tmp_path / "bank.json"
    assert module.main([str(pages), str(scripts), "-o", str(out)]) == 0
    monkeypatch.setattr(reading_bank, "BANK_PATH", out)
    reading_bank.reload_bank()


@asynccontextmanager
async def client_for(tmp_path, monkeypatch):
    build(tmp_path, monkeypatch)
    engine = create_async_engine("sqlite+aiosqlite:///" + str(tmp_path / "extras.db"))
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with factory() as session:
        session.add_all([User(name="Reader"), User(name="Friend"), User(name="Third")])
        await session.commit()
    app = FastAPI()
    app.include_router(router.router)
    app.include_router(bank_router.router)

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


# --------------------------------------------------------------------------- drills

def test_question_groups_are_classified_by_type(tmp_path, monkeypatch):
    build(tmp_path, monkeypatch)
    found = {d["kind"]: d["numbers"] for d in reading_drills.drills()}
    assert found == {"headings": ["1", "2"], "tfng": ["3", "4"], "gap_fill": ["5", "6"], "multiple_choice": ["7"]}
    assert reading_drills.kind_counts()["headings"] == 1


def test_classifier_reads_instructions_and_fields():
    from bs4 import BeautifulSoup
    fields = lambda html: BeautifulSoup(html, "html.parser").find_all(["input", "select"])  # noqa: E731
    radio_yes = fields('<input type="radio" name="q1" value="YES">')
    assert reading_drills.classify("Questions 1-3 Write YES, NO or NOT GIVEN", radio_yes, False) == "ynng"
    select = fields('<select name="q2"><option value="A">A</option></select>')
    assert reading_drills.classify("Which paragraph contains the following information?", select, False) == \
        "matching_information"
    assert reading_drills.classify("Complete each sentence with the correct ending, A-F.", select, False) == \
        "sentence_endings"
    assert reading_drills.classify("Match each statement with the correct researcher.", select, False) == \
        "matching_features"
    text = fields('<input type="text" name="q3">')
    assert reading_drills.classify("Answer the questions below. NO MORE THAN TWO WORDS", text, False) == "short_answer"
    assert reading_drills.classify("Complete the notes below.", text, False) == "gap_fill"


def test_drill_hides_keys_and_other_gaps_then_grades_on_server(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory):
            kinds = (await client.get("/api/reading-drills")).json()["kinds"]
            assert [k["kind"] for k in kinds] == ["tfng", "headings", "multiple_choice", "gap_fill"]
            drill = (await client.get("/api/reading-drills/kind/gap_fill/next")).json()
            text = json.dumps(drill)
            assert "honey</" not in drill["questions_html"] and '"hive"' not in text and "explanation" not in text
            # Heading gaps belong to another drill, so they are removed from this passage.
            assert 'name="q1"' not in drill["passage_html"] and drill["questions"] == [5, 6]
            headings = (await client.get("/api/reading-drills/kind/headings/next")).json()
            assert 'name="q1"' in headings["passage_html"] and 'name="q2"' in headings["passage_html"]

            body = {"attempt": "drill-0001", "answers": {"5": " Honey ", "6": "nest", "1": "II"}, "duration_seconds": 40}
            first = (await client.post(f"/api/reading-drills/{drill['id']}/submit", json=body)).json()
            assert first["correct"] == 1 and first["total"] == 2 and first["xp_awarded"] == reading_drills.XP
            assert first["results"]["6"]["expected"] == "hive" and "1" not in first["answers"]
            again = (await client.post(f"/api/reading-drills/{drill['id']}/submit", json=body)).json()
            assert again["id"] == first["id"] and again["xp_awarded"] == 0
            second = (await client.post(f"/api/reading-drills/{drill['id']}/submit",
                                        json={**body, "attempt": "drill-0002"})).json()
            assert second["xp_awarded"] == 0
            wrong = await client.post(f"/api/reading-drills/{headings['id']}/submit", json=body)
            assert wrong.status_code == 409
            heading = (await client.post(f"/api/reading-drills/{headings['id']}/submit",
                                         json={"attempt": "drill-0003", "answers": {"1": "II", "2": "I"}})).json()
            assert heading["correct"] == 2 and heading["results"]["1"]["explanation"]["why"] == "A — asal haqida."
            kinds = {k["kind"]: k for k in (await client.get("/api/reading-drills")).json()["kinds"]}
            assert kinds["gap_fill"]["done"] == 1 and kinds["gap_fill"]["correct"] == 2
            # Another learner sees none of this progress.
            other = {k["kind"]: k for k in (await client.get("/api/reading-drills", headers={"X-User": "2"})).json()["kinds"]}
            assert other["gap_fill"]["done"] == 0
            assert (await client.get("/api/reading-drills/kind/nope/next")).status_code == 404
            async with factory() as session:
                assert await session.scalar(select(func.sum(XpEvent.amount))) == 2 * reading_drills.XP
    asyncio.run(run())


# --------------------------------------------------------------------------- skimming

def test_skimming_caches_ai_questions_and_hides_passage_after_the_window(tmp_path, monkeypatch):
    calls = []

    async def fake_chat(messages, **kwargs):
        calls.append(messages)
        return json.dumps(SKIM_JSON)

    monkeypatch.setattr(skimming.ollama, "chat", fake_chat)

    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory):
            state = (await client.post("/api/skimming/start", json={"session": "skim-0001"})).json()
            assert state["read_seconds"] == 60 and "passage_html" in state and "Secret Life" not in state["passage_html"]
            assert "answer" not in json.dumps(state["questions"]) and len(state["questions"]) == 3
            assert "explanation" not in json.dumps(state)
            assert (await client.post("/api/skimming/start", json={"session": "skim-0001"})).json()["session"] == "skim-0001"
            await client.post("/api/skimming/start", json={"session": "skim-0002"}, headers={"X-User": "2"})
            assert len(calls) == 1  # the second learner reuses the cached set
            async with factory() as session:
                assert await session.scalar(select(func.count(ReadingSkimSet.id))) == 1
            # After the reading window the passage is no longer served.
            monkeypatch.setattr(skimming, "now_utc", lambda: dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
                                + dt.timedelta(seconds=120))
            hidden = (await client.get("/api/skimming/skim-0001")).json()
            assert "passage_html" not in hidden and hidden["seconds_left"] == 0
            picks = [q["options"].index(next(o for o in q["options"] if o in ("Bees and honey", "To describe bees",
                                                                                "Busy bees"))) for q in hidden["questions"]]
            result = (await client.post("/api/skimming/skim-0001/submit", json={"picks": picks[:2] + [None]})).json()
            assert result["correct"] == 2 and result["xp_awarded"] == skimming.XP and "passage_html" in result
            assert result["title"] == "The Secret Life of Bees" and result["results"][2]["pick"] is None
            again = (await client.post("/api/skimming/skim-0001/submit", json={"picks": picks})).json()
            assert again["correct"] == 2
            assert (await client.get("/api/skimming/skim-0001", headers={"X-User": "2"})).status_code == 404
    asyncio.run(run())


def test_skimming_without_ai_falls_back_or_reports(tmp_path, monkeypatch):
    async def broken(messages, **kwargs):
        raise skimming.OllamaError("down")

    monkeypatch.setattr(skimming.ollama, "chat", broken)

    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, _):
            # One passage only: a title question needs three other titles, so the round cannot start.
            response = await client.post("/api/skimming/start", json={"session": "skim-0009"})
            assert response.status_code == 503
    asyncio.run(run())
    part = {"title": "Bees", "number": 1}
    others = [({"id": f"t{i}"}, {"title": f"Title {i}", "number": 1}) for i in range(4)]
    monkeypatch.setattr(skimming, "passages", lambda: [({"id": "t"}, part), *others])
    question = skimming.title_question({"id": "t"}, part, random.Random(3))[0]
    assert question["options"][question["answer"]] == "Bees" and len(set(question["options"])) == 4
    shuffled = skimming.shuffled([question], random.Random(5))[0]
    assert shuffled["options"][shuffled["answer"]] == "Bees"
    for bad in ({"questions": []}, {"questions": [{"question": "What is it?", "options": ["a", "a", "b", "c"],
                                                   "answer": 0}] * 3}):
        try:
            skimming.validate(bad)
        except ValueError:
            continue
        raise AssertionError(bad)


# --------------------------------------------------------------------------- weekly championship

def test_week_test_is_stable_for_the_whole_week(tmp_path, monkeypatch):
    build(tmp_path, monkeypatch)
    monday = dt.date(2026, 11, 23)
    assert all(reading_weekly.week_test(monday + dt.timedelta(days=i))["id"] == "p1-9" for i in range(7))
    assert reading_weekly.week_label(monday) == "2026-W48"


def test_weekly_ranks_first_attempts_by_score_then_time_and_posts_on_sunday(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory):
            day = dt.date(2026, 11, 25)
            monkeypatch.setattr(router, "study_day", lambda: day)
            _, begin, _ = reading_weekly.week_window(day)
            async with factory() as session:
                def attempt(user_id, correct, seconds, hours, session_key):
                    return ReadingBankAttempt(user_id=user_id, session=session_key, test_id="p1-9", answers={},
                                              correct=correct, total=7, band=None, duration_seconds=seconds,
                                              created_at=begin + dt.timedelta(hours=hours))
                session.add_all([
                    attempt(1, 5, 600, 1, "a1"), attempt(1, 7, 300, 2, "a2"),  # only the first one counts
                    attempt(2, 5, 500, 3, "b1"), attempt(3, 6, 900, 4, "c1"),
                    attempt(3, 7, 100, -30, "old"),  # last week
                ])
                await session.commit()
            board = (await client.get("/api/reading-weekly")).json()
            assert [(r["name"], r["correct"]) for r in board["rows"]] == [("Third", 6), ("Friend", 5), ("Reader", 5)]
            assert board["me"]["rank"] == 3 and board["me"]["is_me"] and board["test"]["id"] == "p1-9"
            assert board["participants"] == 3 and "user_id" not in board["rows"][0]

            class Api:
                def __init__(self):
                    self.calls = []

                async def call(self, method, **params):
                    self.calls.append((method, params))

            api = Api()
            monkeypatch.setattr(bot_growth.settings, "telegram_channel_top_enabled", True)
            monkeypatch.setattr(bot_growth.settings, "telegram_weekly_report_enabled", False)
            monkeypatch.setattr(bot_growth.settings, "telegram_reminders_enabled", False)
            monkeypatch.setattr(bot_growth.settings, "telegram_channel_word_enabled", False)
            scheduler = bot_growth.GrowthScheduler(api, factory, site_url="https://selfeng.test", channel="@ch")
            sunday = dt.date(2026, 11, 29)
            assert await scheduler.post_reading_top(sunday)
            assert not await scheduler.post_reading_top(sunday)  # claimed once per week
            text = api.calls[0][1]["text"]
            assert "🥇 Third — <b>6/7</b>" in text and "Reader" in text and "/practise/reading-weekly" in json.dumps(
                api.calls[0][1]["reply_markup"])
            async with factory() as session:
                assert await session.get(BotMarker, "reading-top:2026-W48") is not None
    asyncio.run(run())


# --------------------------------------------------------------------------- friend challenges

def test_friend_challenge_compares_first_attempts_and_rewards_the_winner_once(tmp_path, monkeypatch):
    async def run():
        async with client_for(tmp_path, monkeypatch) as (client, factory):
            mine = (await client.post("/api/reading-bank/p1-9/submit", json={
                "attempt": "creator-01", "answers": {"3": "TRUE", "5": "honey"}, "duration_seconds": 400})).json()
            assert (await client.post("/api/reading-challenges", json={"attempt_id": mine["id"]},
                                      headers={"X-User": "2"})).status_code == 404
            challenge = (await client.post("/api/reading-challenges", json={"attempt_id": mine["id"]})).json()
            same = (await client.post("/api/reading-challenges", json={"attempt_id": mine["id"]})).json()
            assert same["id"] == challenge["id"] and challenge["role"] == "creator"
            path = f"/api/reading-challenges/{challenge['id']}"
            guest = (await client.get(path, headers={"X-User": "2"})).json()
            assert guest["role"] == "guest" and guest["rivals"][0]["correct"] == 2 and "questions" not in guest["rivals"][0]
            joined = (await client.post(path + "/join", headers={"X-User": "2"})).json()
            assert joined["role"] == "friend" and not joined["me"]["finished"]
            await client.post("/api/reading-bank/p1-9/submit", headers={"X-User": "2"}, json={
                "attempt": "friend-01", "answers": {"3": "TRUE", "5": "honey", "6": "hive"}, "duration_seconds": 500})
            await client.post("/api/reading-bank/p1-9/submit", headers={"X-User": "2"}, json={
                "attempt": "friend-02", "answers": {k: v["answer"] for k, v in KEY["items"].items()}})
            friend = (await client.get(path, headers={"X-User": "2"})).json()
            assert friend["me"]["correct"] == 3  # the first attempt after joining, not the best
            assert friend["me"]["questions"]["6"] and not friend["rivals"][0]["questions"]["6"]
            creator = (await client.get(path)).json()
            assert creator["friends"] == 1 and creator["rivals"][0]["name"] == "Friend"
            assert creator["rivals"][0]["questions"]["3"]
            listed = (await client.get("/api/reading-challenges", headers={"X-User": "2"})).json()["challenges"]
            assert [c["id"] for c in listed] == [challenge["id"]]
            assert (await client.get("/api/reading-challenges", headers={"X-User": "3"})).json()["challenges"] == []
            async with factory() as session:
                events = (await session.execute(select(XpEvent.user_id, XpEvent.amount)
                                                .where(XpEvent.source == "reading_challenge"))).all()
            assert events == [(2, 15)]
            assert (await client.get("/api/reading-challenges/missing")).status_code == 404
    asyncio.run(run())
