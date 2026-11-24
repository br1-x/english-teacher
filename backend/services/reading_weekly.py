"""Weekly Reading championship: one Reading bank test per ISO week (Monday–Sunday, Tashkent).

Every learner's FIRST attempt of that test during the week is ranked: more correct answers
first, then the shorter time. Attempts are ordinary `reading_bank_attempts`, so the test is
taken on the usual Reading test page. On Sunday evening the channel gets the top 10.
"""
from __future__ import annotations

import datetime as dt
import hashlib
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import ReadingBankAttempt, User
from services import reading_bank
from services.bot_growth import MEDALS, h, inline
from services.engagement import day_bounds, week_start


def week_label(day: dt.date) -> str:
    year, week, _ = day.isocalendar()
    return f"{year}-W{week:02d}"


def week_test(day: dt.date) -> dict[str, Any] | None:
    """The same test all week for everyone; single passages keep it to 20 minutes."""
    tests = reading_bank.bank()["tests"]
    pool = [t for t in tests if t["kind"] == "passage"] or tests
    if not pool:
        return None
    digest = hashlib.sha256(week_label(day).encode()).digest()
    return pool[int.from_bytes(digest[:4], "big") % len(pool)]


def week_window(day: dt.date) -> tuple[dt.date, dt.datetime, dt.datetime]:
    start = week_start(day)
    return start, day_bounds(start)[0], day_bounds(start + dt.timedelta(days=6))[1]


async def standings(session: AsyncSession, test_id: str, day: dt.date) -> list[dict[str, Any]]:
    """Ranked first attempts of the week: correct desc, then time asc, then who finished first."""
    _, begin, end = week_window(day)
    first = (select(func.min(ReadingBankAttempt.id)).where(
        ReadingBankAttempt.test_id == test_id, ReadingBankAttempt.created_at >= begin,
        ReadingBankAttempt.created_at < end).group_by(ReadingBankAttempt.user_id))
    rows = (await session.execute(
        select(ReadingBankAttempt, User.name).join(User, User.id == ReadingBankAttempt.user_id)
        .where(ReadingBankAttempt.id.in_(first))
        .order_by(ReadingBankAttempt.correct.desc(), ReadingBankAttempt.duration_seconds, ReadingBankAttempt.id))).all()
    return [{"rank": index + 1, "user_id": row.user_id, "name": name, "correct": row.correct, "total": row.total,
             "band": row.band, "duration_seconds": row.duration_seconds}
            for index, (row, name) in enumerate(rows)]


async def board(session: AsyncSession, viewer: User, day: dt.date, limit: int = 50) -> dict[str, Any]:
    test = week_test(day)
    start, _, _ = week_window(day)
    base = {"week": week_label(day), "week_start": start.isoformat(),
            "week_end": (start + dt.timedelta(days=6)).isoformat(), "days_left": 6 - day.weekday()}
    if test is None:
        return {**base, "test": None, "rows": [], "me": None, "participants": 0}
    ranked = await standings(session, test["id"], day)
    public = [{key: row[key] for key in ("rank", "name", "correct", "total", "band", "duration_seconds")}
              | {"is_me": row["user_id"] == viewer.id} for row in ranked]
    me = next((row for row in public if row["is_me"]), None)
    return {**base, "test": reading_bank.summary(test), "rows": public[:limit], "participants": len(public),
            "me": me}


def clock(seconds: int) -> str:
    return f"{seconds // 60}:{seconds % 60:02d}"


def channel_message(rows: list[dict[str, Any]], test: dict[str, Any], day: dt.date,
                    site_url: str) -> tuple[str, dict[str, Any]]:
    lines = ["📚 <b>Haftalik Reading chempionati — TOP-10</b>",
             f"<i>{h(test['label'])} · {h(week_label(day))}</i>", ""]
    for row in rows[:10]:
        mark = MEDALS[row["rank"] - 1] if row["rank"] <= 3 else f"{row['rank']}."
        lines.append(f"{mark} {h(row['name'])} — <b>{row['correct']}/{row['total']}</b> · ⏱ {clock(row['duration_seconds'])}")
    lines += ["", "Ertadan yangi hafta, yangi test! Sen ham qatnash 💪"]
    return "\n".join(lines), inline([{"text": "📚 Chempionatda qatnashish", "url": f"{site_url}/practise/reading-weekly"}])
