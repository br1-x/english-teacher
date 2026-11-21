"""Certificates for reached levels: the XP level and the CEFR level.

The first check records the current levels silently (a baseline), so only levels
reached afterwards are celebrated; older levels are never back-filled in bulk.
"""
from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from models import Certificate, User
from services.xp import xp_summary

CEFR_TITLES = {'A1': 'Boshlangʼich', 'A2': 'Elementar', 'B1': 'Oʼrta', 'B2': 'Oʼrtadan yuqori', 'C1': 'Ilgʼor', 'C2': 'Mukammal'}


def now_utc() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


def _payload(row: Certificate) -> dict[str, Any]:
    if row.kind == 'cefr':
        title, subtitle = f'{row.value} daraja', f'Ingliz tili · {CEFR_TITLES.get(row.value, "")}'.strip(' ·')
    else:
        title, subtitle = f'{row.value}-daraja', 'XP darajasi'
    return {'id': row.id, 'kind': row.kind, 'value': row.value, 'title': title, 'subtitle': subtitle,
            'date': (row.created_at or now_utc()).date().isoformat(), 'new': row.seen_at is None}


async def sync(session: AsyncSession, user: User) -> list[dict[str, Any]]:
    existing = (await session.scalars(select(Certificate).where(Certificate.user_id == user.id))).all()
    # A hidden marker row remembers that the baseline was taken, even when nothing was earned yet.
    baseline = not existing
    wanted: list[tuple[str, str]] = [('baseline', '1')] if baseline else []
    xp_level = (await xp_summary(session, user))['level']
    if xp_level >= 2:
        wanted.append(('xp', str(xp_level)))
    if user.onboarding_completed_at is not None and user.level:
        wanted.append(('cefr', user.level))
    have = {(row.kind, row.value) for row in existing}
    for kind, value in wanted:
        if (kind, value) not in have:
            await session.execute(insert(Certificate).values(
                user_id=user.id, kind=kind, value=value, seen_at=now_utc() if baseline else None
            ).on_conflict_do_nothing())
    await session.commit()
    rows = (await session.scalars(select(Certificate).where(Certificate.user_id == user.id, Certificate.kind != 'baseline')
                                  .order_by(Certificate.created_at.desc(), Certificate.id.desc()))).all()
    return [_payload(row) for row in rows]


async def mark_seen(session: AsyncSession, user: User, certificate_id: int) -> bool:
    row = await session.scalar(select(Certificate).where(Certificate.id == certificate_id, Certificate.user_id == user.id))
    if row is None:
        return False
    if row.seen_at is None:
        row.seen_at = now_utc()
        await session.commit()
    return True
