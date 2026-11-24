"""Game economy: spendable XP, hearts, owned streak freezes, the daily chest and Selfi outfits.

Spending XP never touches `xp_events`. Levels and the weekly league keep summing earned XP,
so buying an outfit cannot drop a learner in the ranking. The spendable balance is
`earned XP - sum(xp_spends.amount)`, an append-only ledger. A ledger (not a stored balance)
cannot drift from the evidence, and its unique `ref` makes retried purchases harmless.
"""
from __future__ import annotations

import datetime as dt
import random
from typing import Any

from sqlalchemy import func, select, update
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from models import DailyChest, LearnerOutfit, LearnerWallet, StreakFreeze, User, XpEvent, XpSpend
from services.engagement import daily_minutes, frozen_days
from services.study_clock import study_day

HEARTS_MAX = 5
HEART_REGEN = dt.timedelta(hours=4)
HEART_REFILL_XP = 50
FREEZE_PRICE_XP = 100
FREEZE_MAX = 2
# Selfi outfits and their XP price; an outfit coin from the chest buys any one of them.
OUTFITS: dict[str, int] = {
    "glasses": 150, "bowtie": 120, "scarf": 200, "headphones": 200, "doppi": 250, "ielts_cap": 300,
}
# Chest rewards (kind, amount, weight). A freeze turns into XP when two are already held.
CHEST_TABLE = (("xp", 15, 22), ("xp", 25, 22), ("xp", 40, 11), ("freeze", 1, 25), ("coin", 1, 20))
CHEST_FALLBACK_XP = 30


class EconomyError(Exception):
    """A rule the learner hit; `status` is the HTTP status the router returns."""

    def __init__(self, message: str, status: int = 409, code: str = "economy"):
        super().__init__(message)
        self.status, self.code = status, code


class NoHearts(EconomyError):
    def __init__(self) -> None:
        super().__init__("Yuraklar tugadi. Biroz kuting yoki XP evaziga toʼldiring — qoidalarni oʼqish doim ochiq.",
                         409, "no_hearts")


def utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


async def wallet(session: AsyncSession, user_id: int) -> LearnerWallet:
    await session.execute(insert(LearnerWallet).values(user_id=user_id, hearts=HEARTS_MAX, coins=0)
                          .on_conflict_do_nothing())
    return await session.get(LearnerWallet, user_id)


# ── Spendable XP ─────────────────────────────────────────────────────────────

async def balance(session: AsyncSession, user_id: int) -> dict[str, int]:
    from services.xp import sync_xp
    await sync_xp(session, user_id)
    earned = int(await session.scalar(select(func.coalesce(func.sum(XpEvent.amount), 0))
                                      .where(XpEvent.user_id == user_id)) or 0)
    spent = int(await session.scalar(select(func.coalesce(func.sum(XpSpend.amount), 0))
                                     .where(XpSpend.user_id == user_id)) or 0)
    return {"earned_xp": earned, "spent_xp": spent, "spendable_xp": max(0, earned - spent)}


async def _spent(session: AsyncSession, user_id: int, ref: str) -> bool:
    return await session.scalar(select(XpSpend.id).where(XpSpend.user_id == user_id, XpSpend.ref == ref)) is not None


async def _spend(session: AsyncSession, user_id: int, kind: str, item: str, ref: str, amount: int) -> None:
    if (await balance(session, user_id))["spendable_xp"] < amount:
        raise EconomyError(f"XP yetarli emas: {amount} XP kerak.", 409, "not_enough_xp")
    session.add(XpSpend(user_id=user_id, kind=kind, item=item, ref=ref[:64], amount=amount))
    await session.flush()


# ── Hearts ───────────────────────────────────────────────────────────────────

def _regen(row: LearnerWallet, now: dt.datetime) -> tuple[int, dt.datetime | None]:
    """Live heart count and when the next heart arrives (None when full)."""
    hearts = max(0, min(HEARTS_MAX, row.hearts if row.hearts is not None else HEARTS_MAX))
    if hearts >= HEARTS_MAX or row.hearts_at is None:
        return HEARTS_MAX if row.hearts_at is None else hearts, None
    gained = max(0, int((now - row.hearts_at) / HEART_REGEN))
    hearts = min(HEARTS_MAX, hearts + gained)
    return hearts, None if hearts >= HEARTS_MAX else row.hearts_at + HEART_REGEN * (gained + 1)


def _settle(row: LearnerWallet, now: dt.datetime) -> None:
    hearts, following = _regen(row, now)
    row.hearts = hearts
    row.hearts_at = None if following is None else following - HEART_REGEN


def hearts_view(row: LearnerWallet, now: dt.datetime | None = None) -> dict[str, Any]:
    now = now or utcnow()
    hearts, following = _regen(row, now)
    return {"hearts": hearts, "max": HEARTS_MAX, "refill_xp": HEART_REFILL_XP,
            "regen_minutes": int(HEART_REGEN.total_seconds() // 60),
            "next_heart_at": following.isoformat() + "Z" if following else None,
            "seconds_to_next": max(0, int((following - now).total_seconds())) if following else None}


async def hearts_state(session: AsyncSession, user_id: int, now: dt.datetime | None = None,
                       compact: bool = False) -> dict[str, Any]:
    """`compact` drops the ticking countdown so cached lesson answers stay byte-identical on retry."""
    view = hearts_view(await wallet(session, user_id), now)
    return {key: view[key] for key in ("hearts", "max", "next_heart_at")} if compact else view


async def require_heart(session: AsyncSession, user_id: int, now: dt.datetime | None = None) -> None:
    if (await hearts_state(session, user_id, now))["hearts"] <= 0:
        raise NoHearts()


async def lose_heart(session: AsyncSession, user_id: int, now: dt.datetime | None = None) -> dict[str, Any]:
    """A wrong answer in a grammar path lesson or level test. The caller commits."""
    now = now or utcnow()
    row = await wallet(session, user_id)
    _settle(row, now)
    if row.hearts > 0:
        if row.hearts >= HEARTS_MAX:
            row.hearts_at = now
        row.hearts -= 1
    await session.flush()
    return hearts_view(row, now)


async def refill_hearts(session: AsyncSession, user_id: int, request_id: str, now: dt.datetime | None = None) -> dict[str, Any]:
    now = now or utcnow()
    row = await wallet(session, user_id)
    ref = f"hearts:{request_id}"
    if not await _spent(session, user_id, ref):
        if hearts_view(row, now)["hearts"] >= HEARTS_MAX:
            raise EconomyError("Yuraklar allaqachon toʼla.", 409, "hearts_full")
        await _spend(session, user_id, "hearts", "refill", ref, HEART_REFILL_XP)
        row.hearts, row.hearts_at = HEARTS_MAX, None
    await session.commit()
    return hearts_view(row, now)


# ── Streak freezes ───────────────────────────────────────────────────────────

async def held_freezes(session: AsyncSession, user_id: int) -> int:
    return int(await session.scalar(select(func.count(StreakFreeze.id)).where(
        StreakFreeze.user_id == user_id, StreakFreeze.used_day.is_(None))) or 0)


async def buy_freeze(session: AsyncSession, user: User, request_id: str, today: dt.date | None = None) -> dict[str, Any]:
    today = today or study_day()
    ref = f"freeze:{request_id}"
    if not await _spent(session, user.id, ref):
        if await held_freezes(session, user.id) >= FREEZE_MAX:
            raise EconomyError(f"Koʼpi bilan {FREEZE_MAX} ta muzlatish saqlash mumkin.", 409, "freeze_max")
        await _spend(session, user.id, "freeze", "streak_freeze", ref, FREEZE_PRICE_XP)
        session.add(StreakFreeze(user_id=user.id, source="shop", acquired_day=today))
    await session.commit()
    return await summary(session, user, today)


def _assign(days: list[dt.date], held: list[StreakFreeze]) -> list[tuple[StreakFreeze, dt.date]] | None:
    """Each day needs its own freeze acquired on or before it (no retroactive rescue)."""
    free, pairs = list(held), []
    for day in sorted(days):
        match = next((row for row in free if row.acquired_day <= day), None)
        if match is None:
            return None
        free.remove(match)
        pairs.append((match, day))
    return pairs


async def apply_owned_freezes(session: AsyncSession, user_id: int, active: set[dt.date],
                              today: dt.date) -> tuple[set[dt.date], list[dt.date]]:
    """Consume held freezes for the missed days right before today, only when they save the streak.

    Returns (all days covered by owned freezes, days covered just now). Today is never
    covered: the learner can still study. The weekly free freeze (engagement.frozen_days) is
    used first; a gap longer than the held freezes breaks the streak and keeps the freezes.
    """
    used = set(await session.scalars(select(StreakFreeze.used_day).where(
        StreakFreeze.user_id == user_id, StreakFreeze.used_day.is_not(None))))
    if not active:
        return used, []
    base = active | used
    covered = base | frozen_days(base, today)
    gap: list[dt.date] = []
    day = today - dt.timedelta(days=1)
    while day not in covered and day >= min(active):
        gap.append(day)
        day -= dt.timedelta(days=1)
    if not gap or day < min(active):
        return used, []
    gap.sort()
    held = list((await session.scalars(select(StreakFreeze).where(
        StreakFreeze.user_id == user_id, StreakFreeze.used_day.is_(None))
        .order_by(StreakFreeze.acquired_day, StreakFreeze.id))).all())
    # Let the weekly free freeze bridge the oldest missed day when owned ones cover the rest.
    plans = [gap[1:], gap] if gap[0] in frozen_days(base | set(gap[1:]), today) else [gap]
    pairs = next((found for plan in plans if (found := _assign(plan, held)) is not None), None)
    if not pairs:
        return used, []
    try:
        for row, missed in pairs:
            await session.execute(update(StreakFreeze).where(StreakFreeze.id == row.id, StreakFreeze.used_day.is_(None))
                                  .values(used_day=missed))
        await session.commit()
    except IntegrityError:
        # A parallel request consumed them first; its result is the truth.
        await session.rollback()
        fresh = set(await session.scalars(select(StreakFreeze.used_day).where(
            StreakFreeze.user_id == user_id, StreakFreeze.used_day.is_not(None))))
        return fresh, []
    return used | {missed for _row, missed in pairs}, sorted(missed for _row, missed in pairs)


# ── Daily chest ──────────────────────────────────────────────────────────────

async def _chest_ready(session: AsyncSession, user: User, today: dt.date) -> dict[str, Any]:
    """The chest opens when today's quests are all done or the daily minutes goal is met."""
    from services import quests
    rows = await quests.ensure_quests(session, user, today)
    done = 0
    for quest in rows:
        done += quest.completed_at is not None or await quests._progress(session, user, quest, today) >= quest.target
    minutes = (await daily_minutes(session, user.id, today)).get(today, 0)
    goal = user.daily_study_minutes or 0
    return {"quests_done": done, "quests_total": len(rows), "minutes": minutes, "goal_minutes": goal,
            "ready": (bool(rows) and done == len(rows)) or (goal > 0 and minutes >= goal)}


def _chest_view(row: DailyChest | None, ready: dict[str, Any]) -> dict[str, Any]:
    return {**ready, "opened": row is not None,
            "reward": {"kind": row.reward, "amount": row.amount} if row else None}


async def chest_status(session: AsyncSession, user: User, today: dt.date | None = None) -> dict[str, Any]:
    today = today or study_day()
    row = await session.scalar(select(DailyChest).where(DailyChest.user_id == user.id, DailyChest.day == today))
    return _chest_view(row, await _chest_ready(session, user, today))


async def open_chest(session: AsyncSession, user: User, today: dt.date | None = None,
                     rng: random.Random | None = None) -> dict[str, Any]:
    """Once per study day. The reward is drawn and stored on the server; repeats return the stored one."""
    today = today or study_day()
    row = await session.scalar(select(DailyChest).where(DailyChest.user_id == user.id, DailyChest.day == today))
    ready = await _chest_ready(session, user, today)
    if row is not None:
        return {**_chest_view(row, ready), "opened_now": False}
    if not ready["ready"]:
        raise EconomyError("Sandiq bugungi maqsad yoki vazifalar bajarilganda ochiladi.", 409, "chest_locked")
    rng = rng or random.SystemRandom()
    kind, amount, _weight = rng.choices(CHEST_TABLE, weights=[item[2] for item in CHEST_TABLE])[0]
    if kind == "freeze" and await held_freezes(session, user.id) >= FREEZE_MAX:
        kind, amount = "xp", CHEST_FALLBACK_XP
    inserted = await session.execute(insert(DailyChest).values(user_id=user.id, day=today, reward=kind, amount=amount)
                                     .on_conflict_do_nothing())
    if inserted.rowcount:
        from services.xp import award
        if kind == "xp":
            await award(session, user.id, "chest", today.isoformat(), amount, today)
        elif kind == "freeze":
            session.add(StreakFreeze(user_id=user.id, source="chest", acquired_day=today))
        else:
            (await wallet(session, user.id)).coins += amount
    await session.commit()
    row = await session.scalar(select(DailyChest).where(DailyChest.user_id == user.id, DailyChest.day == today))
    return {**_chest_view(row, ready), "opened_now": bool(inserted.rowcount)}


# ── Outfits ──────────────────────────────────────────────────────────────────

async def owned_outfits(session: AsyncSession, user_id: int) -> list[str]:
    return list(await session.scalars(select(LearnerOutfit.outfit).where(LearnerOutfit.user_id == user_id)
                                      .order_by(LearnerOutfit.id)))


async def buy_outfit(session: AsyncSession, user: User, outfit: str, pay: str) -> dict[str, Any]:
    if outfit not in OUTFITS:
        raise EconomyError("Bunday kiyim yoʼq.", 404, "unknown_outfit")
    if outfit not in await owned_outfits(session, user.id):
        row = await wallet(session, user.id)
        if pay == "coin":
            if row.coins < 1:
                raise EconomyError("Kiyim tangasi yoʼq. Uni kunlik sandiqdan yutib olish mumkin.", 409, "no_coins")
            row.coins -= 1
        else:
            # One XP charge per outfit: the ref is the outfit itself.
            await _spend(session, user.id, "outfit", outfit, f"outfit:{outfit}", OUTFITS[outfit])
        session.add(LearnerOutfit(user_id=user.id, outfit=outfit, paid_with=pay))
        row.outfit = outfit
    await session.commit()
    return await summary(session, user)


async def equip_outfit(session: AsyncSession, user: User, outfit: str | None) -> dict[str, Any]:
    if outfit is not None and outfit not in await owned_outfits(session, user.id):
        raise EconomyError("Avval bu kiyimni sotib oling.", 409, "not_owned")
    (await wallet(session, user.id)).outfit = outfit
    await session.commit()
    return await summary(session, user)


# ── Summary ──────────────────────────────────────────────────────────────────

async def summary(session: AsyncSession, user: User, today: dt.date | None = None) -> dict[str, Any]:
    row = await wallet(session, user.id)
    owned = await owned_outfits(session, user.id)
    result = {
        **await balance(session, user.id),
        "hearts": hearts_view(row),
        "coins": row.coins,
        "outfit": row.outfit if row.outfit in owned else None,
        "outfits": [{"id": key, "price_xp": price, "owned": key in owned} for key, price in OUTFITS.items()],
        "freezes": {"held": await held_freezes(session, user.id), "max": FREEZE_MAX, "price_xp": FREEZE_PRICE_XP},
    }
    await session.commit()
    return result
