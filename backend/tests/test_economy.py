"""Game economy rules: owned streak freezes, the daily chest, hearts, the XP shop and the pair streak."""
import asyncio
import datetime as dt
import json
import uuid

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select

from models import DailyChest, LearningAttempt, StreakFreeze, TestResult, User, XpEvent, XpSpend
from routers import grammar
from services import economy, engagement, grammar_levels, pair_streak, xp
from services.economy import EconomyError, NoHearts
from tests.test_auth import clients, register
from tests.test_engagement import TODAY, at, scenario
from tests.test_grammar_drills import lesson_with_drills, mock_generation
from test_daily_vocabulary import database_scenario


def day(offset: int) -> dt.date:
    return TODAY - dt.timedelta(days=offset)


def study(user, *offsets):
    return [TestResult(user_id=user.id, skill="reading", correct_count=1, created_at=at(day(o))) for o in offsets]


async def give_xp(session, user, amount, ref="seed"):
    await xp.award(session, user.id, "game", ref, amount, TODAY)
    await session.commit()


class Pick:
    """A deterministic stand-in for random.SystemRandom: always draws `kind`."""

    def __init__(self, kind):
        self.kind = kind

    def choices(self, table, weights):
        return [next(item for item in table if item[0] == self.kind)]


# ── Streak freezes ───────────────────────────────────────────────────────────

def test_owned_freezes_save_the_streak_once_and_are_consumed_automatically():
    async def check(session, user, other):
        # Sun + Mon studied; Tue, Wed, Thu missed; today (Fri) still open.
        session.add_all(study(user, 5, 4))
        session.add_all([StreakFreeze(user_id=user.id, source="shop", acquired_day=day(6)) for _ in range(2)])
        session.add(StreakFreeze(user_id=other.id, source="shop", acquired_day=day(6)))
        await session.commit()
        first = await engagement.activity_summary(session, user, TODAY)
        # The weekly free freeze bridges Tue; the two owned ones cover Wed and Thu.
        assert first["streak_days"] == 2 and first["freezes_held"] == 0
        assert first["freeze_saved_days"] == [day(2).isoformat(), day(1).isoformat()]
        assert {day(3).isoformat(), day(2).isoformat(), day(1).isoformat()} <= set(first["frozen_days"])
        assert [row["frozen"] for row in first["week"][-4:]] == [True, True, True, False]
        again = await engagement.activity_summary(session, user, TODAY)
        assert again["streak_days"] == 2 and again["freeze_saved_days"] == [] and again["freezes_held"] == 0
        # Another learner's freeze is never touched.
        assert await economy.held_freezes(session, other.id) == 1
        # Studying today continues the saved streak.
        session.add_all(study(user, 0))
        await session.commit()
        assert (await engagement.activity_summary(session, user, TODAY))["streak_days"] == 3
    asyncio.run(scenario(check))


def test_freezes_do_not_rescue_a_gap_retroactively_or_one_that_is_too_long():
    async def check(session, user, other):
        session.add_all(study(user, 5, 4) + study(other, 9))
        # Bought today, after the missed days: no retroactive rescue.
        session.add_all([StreakFreeze(user_id=user.id, source="shop", acquired_day=TODAY) for _ in range(2)])
        session.add(StreakFreeze(user_id=other.id, source="shop", acquired_day=day(10)))
        await session.commit()
        result = await engagement.activity_summary(session, user, TODAY)
        assert result["streak_days"] == 0 and result["freezes_held"] == 2
        # Eight missed days are more than one freeze can cover: it is kept for later.
        other_result = await engagement.activity_summary(session, other, TODAY)
        assert other_result["streak_days"] == 0 and other_result["freezes_held"] == 1
    asyncio.run(scenario(check))


def test_buying_freezes_spends_xp_up_to_two_held():
    async def check(session, user, _other):
        with pytest.raises(EconomyError) as exc:
            await economy.buy_freeze(session, user, "req-00001", TODAY)
        assert exc.value.code == "not_enough_xp"
        await give_xp(session, user, 350)
        first = await economy.buy_freeze(session, user, "req-00001", TODAY)
        retried = await economy.buy_freeze(session, user, "req-00001", TODAY)  # a retried request
        assert first["freezes"]["held"] == retried["freezes"]["held"] == 1 and retried["spendable_xp"] == 250
        await economy.buy_freeze(session, user, "req-00002", TODAY)
        with pytest.raises(EconomyError) as exc:
            await economy.buy_freeze(session, user, "req-00003", TODAY)
        assert exc.value.code == "freeze_max"
        assert (await economy.summary(session, user))["spendable_xp"] == 150
    asyncio.run(scenario(check))


# ── Daily chest ──────────────────────────────────────────────────────────────

def test_daily_chest_opens_once_per_day_after_the_goal():
    async def check(session, user, _other):
        user.daily_study_minutes = 5
        await session.commit()
        status = await economy.chest_status(session, user, TODAY)
        assert status["ready"] is False and status["opened"] is False
        with pytest.raises(EconomyError) as exc:
            await economy.open_chest(session, user, TODAY, rng=Pick("xp"))
        assert exc.value.code == "chest_locked"
        session.add_all(study(user, 0))  # five estimated minutes meet the goal
        await session.commit()
        opened = await economy.open_chest(session, user, TODAY, rng=Pick("xp"))
        assert opened["opened_now"] and opened["reward"] == {"kind": "xp", "amount": 15}
        repeat = await economy.open_chest(session, user, TODAY, rng=Pick("coin"))
        assert not repeat["opened_now"] and repeat["reward"] == opened["reward"]
        assert await session.scalar(select(func.count(DailyChest.id)).where(DailyChest.user_id == user.id)) == 1
        assert await session.scalar(select(func.sum(XpEvent.amount)).where(
            XpEvent.user_id == user.id, XpEvent.source == "chest")) == 15
        # Tomorrow is a new chest, which needs tomorrow's goal.
        assert (await economy.chest_status(session, user, TODAY + dt.timedelta(days=1)))["opened"] is False
    asyncio.run(scenario(check))


def test_chest_coin_and_freeze_rewards_and_full_freezes_turn_into_xp():
    async def check(session, user, other):
        user.daily_study_minutes = other.daily_study_minutes = 5
        session.add_all(study(user, 0, 1) + study(other, 0))
        await session.commit()
        assert (await economy.open_chest(session, user, day(1), rng=Pick("coin")))["reward"]["kind"] == "coin"
        assert (await economy.summary(session, user))["coins"] == 1
        assert (await economy.open_chest(session, user, TODAY, rng=Pick("freeze")))["reward"]["kind"] == "freeze"
        assert await economy.held_freezes(session, user.id) == 1
        session.add_all([StreakFreeze(user_id=other.id, source="shop", acquired_day=TODAY) for _ in range(2)])
        await session.commit()
        full = await economy.open_chest(session, other, TODAY, rng=Pick("freeze"))
        assert full["reward"] == {"kind": "xp", "amount": economy.CHEST_FALLBACK_XP}
        assert await economy.held_freezes(session, other.id) == 2
    asyncio.run(scenario(check))


# ── Hearts ───────────────────────────────────────────────────────────────────

def test_hearts_drop_regenerate_every_four_hours_and_refill_with_xp():
    async def check(session, user, _other):
        start = dt.datetime(2026, 11, 20, 8, 0)
        assert (await economy.hearts_state(session, user.id, start))["hearts"] == 5
        for expected in (4, 3, 2, 1, 0, 0):
            assert (await economy.lose_heart(session, user.id, start))["hearts"] == expected
        await session.commit()
        with pytest.raises(NoHearts):
            await economy.require_heart(session, user.id, start)
        later = await economy.hearts_state(session, user.id, start + dt.timedelta(hours=4, minutes=1))
        assert later["hearts"] == 1 and later["seconds_to_next"] == (4 * 60 - 1) * 60
        assert (await economy.hearts_state(session, user.id, start + dt.timedelta(hours=21)))["hearts"] == 5
        # Losing a heart after a partial regen keeps the earned hearts and the running timer.
        after = await economy.lose_heart(session, user.id, start + dt.timedelta(hours=9))
        assert after["hearts"] == 1 and after["next_heart_at"] == (start + dt.timedelta(hours=12)).isoformat() + "Z"
        await session.commit()
        with pytest.raises(EconomyError):
            await economy.refill_hearts(session, user.id, "refill-0001", start + dt.timedelta(hours=9))
        await give_xp(session, user, 60)
        full = await economy.refill_hearts(session, user.id, "refill-0001", start + dt.timedelta(hours=9))
        assert full["hearts"] == 5
        again = await economy.refill_hearts(session, user.id, "refill-0001", start + dt.timedelta(hours=9))
        assert again["hearts"] == 5
        assert (await economy.balance(session, user.id))["spendable_xp"] == 10
        with pytest.raises(EconomyError) as exc:
            await economy.refill_hearts(session, user.id, "refill-0002", start + dt.timedelta(hours=9))
        assert exc.value.code == "hearts_full"
    asyncio.run(scenario(check))


def test_wrong_drill_answers_cost_one_heart_each_and_zero_hearts_blocks_new_answers(monkeypatch):
    mock_generation(monkeypatch, lesson_with_drills())

    async def check(session, user):
        lesson = await grammar.lesson("a1-be", grammar.LessonRequest(), user, session)
        attempt = lesson["attempt_id"]
        wrong = await grammar.drill("a1-be", grammar.DrillRequest(attempt_id=attempt, drill_id=3, answer="I is a student"), user, session)
        assert wrong["hearts"]["hearts"] == 4
        again = await grammar.drill("a1-be", grammar.DrillRequest(attempt_id=attempt, drill_id=3, answer="I is a student"), user, session)
        assert again == wrong  # a cached answer never costs a second heart
        right = await grammar.drill("a1-be", grammar.DrillRequest(attempt_id=attempt, drill_id=3, answer="I am a student"), user, session)
        assert right["correct"] and right["hearts"]["hearts"] == 4
        row = await economy.wallet(session, user.id)
        row.hearts = 0
        await session.commit()
        with pytest.raises(HTTPException) as exc:
            await grammar.drill("a1-be", grammar.DrillRequest(attempt_id=attempt, drill_id=5, answer="is"), user, session)
        assert exc.value.status_code == 409
        # Already-graded answers and the lesson (its rules) stay open.
        assert (await grammar.drill("a1-be", grammar.DrillRequest(attempt_id=attempt, drill_id=3, answer="I am a student"), user, session))["correct"]
        assert (await grammar.lesson("a1-be", grammar.LessonRequest(), user, session))["attempt_id"] == attempt
    asyncio.run(database_scenario(check))


def level_questions():
    return [dict(id=index, kind="multiple_choice", prompt=f"Question {index}", options=["right", "wrong"],
                 answer="right", explanation_uz="Izoh", level="A1", topic_id=None) for index in range(1, 6)]


def test_level_test_check_costs_hearts_locks_answers_and_submit_uses_them(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, _b, factory):
            me = (await register(a)).json()
            attempt_id = str(uuid.uuid4())
            async with factory() as session:
                session.add(LearningAttempt(id=attempt_id, user_id=me["id"], kind=grammar_levels.ATTEMPT_KIND, level="A2",
                                            payload=dict(target_level="A2", covers=["A1"], questions=level_questions())))
                await session.commit()
            url = f"/api/grammar/level-test/{attempt_id}"
            first = (await a.post(f"{url}/check", json={"question_id": 1, "answer": "wrong"})).json()
            assert first["correct"] is False and first["answer"] == "right" and first["hearts"]["hearts"] == 4
            # The first answer is final: changing it later neither regrades nor costs a heart.
            retry = (await a.post(f"{url}/check", json={"question_id": 1, "answer": "right"})).json()
            assert retry["correct"] is False and retry["given"] == "wrong" and retry["hearts"]["hearts"] == 4
            for qid in (2, 3, 4, 5):
                checked = (await a.post(f"{url}/check", json={"question_id": qid, "answer": "right"})).json()
            assert checked["correct_count"] == 4 and checked["checked"] == 5
            assert (await a.post(f"{url}/check", json={"question_id": 2, "answer": "maybe"})).status_code == 422
            # The submit contract is unchanged; locked answers win over what the client sends.
            result = (await a.post(f"{url}/submit", json={"answers": {str(i): "right" for i in range(1, 6)}})).json()
            assert result["correct"] == 4 and result["percent"] == 80.0 and result["passed"] is True
            assert (await a.post(f"{url}/check", json={"question_id": 1, "answer": "right"})).status_code == 409
            wallet = (await a.get("/api/economy")).json()
            assert wallet["hearts"]["hearts"] == 4 and json.dumps(wallet).count("seconds_to_next") == 1
    asyncio.run(run())


def test_zero_hearts_block_level_test_start_and_checks(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, _b, factory):
            me = (await register(a)).json()
            attempt_id = str(uuid.uuid4())
            async with factory() as session:
                session.add(LearningAttempt(id=attempt_id, user_id=me["id"], kind=grammar_levels.ATTEMPT_KIND, level="A2",
                                            payload=dict(target_level="A2", covers=["A1"], questions=level_questions())))
                (await economy.wallet(session, me["id"])).hearts = 0
                (await economy.wallet(session, me["id"])).hearts_at = economy.utcnow()
                await session.commit()
            assert (await a.post("/api/grammar/level-test", json={"target_level": "A2"})).status_code == 409
            blocked = await a.post(f"/api/grammar/level-test/{attempt_id}/check", json={"question_id": 1, "answer": "right"})
            assert blocked.status_code == 409 and "Yuraklar" in blocked.json()["detail"]
            # The handbook (rules) never needs hearts.
            assert (await a.get("/api/economy/hearts")).json()["hearts"] == 0
    asyncio.run(run())


# ── Shop and outfits ─────────────────────────────────────────────────────────

def test_outfits_spend_xp_without_touching_league_or_level_xp():
    async def check(session, user, _other):
        await give_xp(session, user, 400)
        before = await xp.league(session, user, TODAY)
        with pytest.raises(EconomyError) as exc:
            await economy.equip_outfit(session, user, "doppi")
        assert exc.value.code == "not_owned"
        bought = await economy.buy_outfit(session, user, "doppi", "xp")
        assert bought["outfit"] == "doppi" and bought["spendable_xp"] == 150 and bought["earned_xp"] == 400
        again = await economy.buy_outfit(session, user, "doppi", "xp")  # never charged twice
        assert again["spendable_xp"] == 150
        with pytest.raises(EconomyError) as exc:
            await economy.buy_outfit(session, user, "ielts_cap", "xp")
        assert exc.value.code == "not_enough_xp"
        with pytest.raises(EconomyError) as exc:
            await economy.buy_outfit(session, user, "glasses", "coin")
        assert exc.value.code == "no_coins"
        (await economy.wallet(session, user.id)).coins = 1
        await session.commit()
        coin = await economy.buy_outfit(session, user, "ielts_cap", "coin")
        assert coin["coins"] == 0 and coin["outfit"] == "ielts_cap" and coin["spendable_xp"] == 150
        assert (await economy.equip_outfit(session, user, None))["outfit"] is None
        assert (await economy.equip_outfit(session, user, "doppi"))["outfit"] == "doppi"
        with pytest.raises(EconomyError):
            await economy.buy_outfit(session, user, "crown_of_everything", "xp")
        after = await xp.league(session, user, TODAY)
        assert after["me"] == before["me"]
        assert (await xp.xp_summary(session, user, TODAY))["total_xp"] == 400
        assert await session.scalar(select(func.sum(XpSpend.amount)).where(XpSpend.user_id == user.id)) == 250
    asyncio.run(scenario(check))


def test_economy_endpoints_are_per_learner(tmp_path):
    async def run():
        async with clients(tmp_path) as (a, b, factory):
            await register(a)
            await register(b, "bob")
            async with factory() as session:
                alice = await session.scalar(select(User).where(User.username == "alice"))
                await xp.award(session, alice.id, "game", "seed", 200, TODAY)
                await session.commit()
            assert (await a.post("/api/economy/outfits/buy", json={"outfit": "glasses"})).json()["outfit"] == "glasses"
            mine, theirs = (await a.get("/api/economy")).json(), (await b.get("/api/economy")).json()
            assert mine["spendable_xp"] == 50 and theirs["spendable_xp"] == 0 and theirs["outfit"] is None
            assert (await b.post("/api/economy/outfits/equip", json={"outfit": "glasses"})).status_code == 409
            assert (await b.post("/api/economy/freeze", json={"request_id": "abcdefgh1"})).status_code == 409
            assert (await a.get("/api/economy")).status_code == 200
    asyncio.run(run())


# ── Pair streak ──────────────────────────────────────────────────────────────

def test_shared_streak_counts_only_days_both_studied():
    both = {day(3), day(2), day(1)}
    assert pair_streak.shared_streak(both | {day(0)}, both, day(10), TODAY) == 3
    assert pair_streak.shared_streak(both | {day(0)}, both | {day(0)}, day(10), TODAY) == 4
    assert pair_streak.shared_streak({day(1), day(3)}, {day(1), day(2), day(3)}, day(10), TODAY) == 1
    # Days before the pair began do not count.
    assert pair_streak.shared_streak(both, both, day(2), TODAY) == 2


def test_pair_invite_accept_and_leave_by_login():
    async def check(session, user, other):
        user.username, other.username = "alice", "bob"
        third = User(name="Third", username="carol")
        session.add(third)
        await session.commit()
        with pytest.raises(EconomyError):
            await pair_streak.invite(session, user, "nobody")
        with pytest.raises(EconomyError):
            await pair_streak.invite(session, user, "alice")
        sent = await pair_streak.invite(session, user, "@Bob")
        assert sent["outgoing"]["name"] == "Other" and sent["pair"] is None
        await pair_streak.invite(session, third, "bob")
        incoming = await pair_streak.summary(session, other, TODAY)
        assert [row["name"] for row in incoming["incoming"]] == ["Learner", "Third"]
        pair_id = incoming["incoming"][0]["id"]
        with pytest.raises(EconomyError):  # only the invitee answers
            await pair_streak.respond(session, user, pair_id, True)
        accepted = await pair_streak.respond(session, other, pair_id, True, today=day(3))
        assert accepted["pair"]["partner_name"] == "Learner" and accepted["incoming"] == []
        # Carol's competing invitation was closed; busy partners cannot be invited.
        assert (await pair_streak.summary(session, third, TODAY))["outgoing"] is None
        with pytest.raises(EconomyError):
            await pair_streak.invite(session, third, "alice")
        session.add_all(study(user, 3, 2, 1, 0) + study(other, 4, 3, 2, 1))
        await session.commit()
        mine = await pair_streak.summary(session, user, TODAY)
        assert mine["pair"]["streak_days"] == 3 and mine["pair"]["me_today"] and not mine["pair"]["partner_today"]
        assert [row["both"] for row in mine["pair"]["week"]][-5:] == [False, True, True, True, False]
        assert "bob" not in json.dumps(mine) and "alice" not in json.dumps(await pair_streak.summary(session, other, TODAY))
        left = await pair_streak.leave(session, other, pair_id)
        assert left["pair"] is None and (await pair_streak.summary(session, user, TODAY))["pair"] is None
    asyncio.run(scenario(check))
