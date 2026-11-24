"""Idempotency keys for writes the app may replay from its offline queue."""
from __future__ import annotations

from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from models import OfflineReplay


async def claim(session: AsyncSession, user_id: int, key: str) -> bool:
    """Reserve `key` in the current transaction; False when it was already applied.

    The caller commits the claim together with the write it guards, so a crash
    between the two can never mark a write as done that never happened.
    """
    result = await session.execute(insert(OfflineReplay).values(user_id=user_id, key=key[:80])
                                   .on_conflict_do_nothing(index_elements=['user_id', 'key']))
    return bool(result.rowcount)
