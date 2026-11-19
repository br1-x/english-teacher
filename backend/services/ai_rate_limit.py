"""Per-user rate limiter for AI-heavy endpoints.

Keeps at most 4096 user slots in memory (bounded OrderedDict, oldest evicted
first). Single-process only — matches the production deployment model (one
uvicorn worker; docker-compose.production.yml comment explains why).
"""

from __future__ import annotations

import time
from collections import OrderedDict

from fastapi import HTTPException

_WINDOW = 60        # seconds
_MAX_CALLS = 20     # per user per window

_calls: OrderedDict[int, list[float]] = OrderedDict()


def throttle_ai(user_id: int | None) -> None:
    """Raise HTTP 429 when user exceeds _MAX_CALLS AI requests per _WINDOW seconds.

    Accepts None so that unit tests that call router functions directly with
    a SimpleNamespace stub user skip rate limiting without AttributeErrors.
    """
    if user_id is None:
        return
    now = time.monotonic()
    recent = [t for t in _calls.pop(user_id, []) if now - t < _WINDOW]
    _calls[user_id] = recent
    while len(_calls) > 4096:
        _calls.popitem(last=False)
    if len(recent) >= _MAX_CALLS:
        raise HTTPException(
            429,
            f"Juda ko'p AI so'rovi. {_WINDOW} soniya ichida {_MAX_CALLS} tadan oshirib bo'lmaydi.",
            headers={'Retry-After': str(_WINDOW)},
        )
    recent.append(now)
