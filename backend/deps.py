"""Resolve the learner exclusively through a revocable server-side session."""
import datetime as dt
import hashlib
from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from database import get_session
from models import AuthSession, User

COOKIE_NAME = 'selfeng_session'


async def get_current_user(request: Request, session: AsyncSession = Depends(get_session)) -> User:
    token = request.cookies.get(COOKIE_NAME, '')
    if token and len(token) <= 128:
        user = await session.scalar(select(User).join(AuthSession).where(
            AuthSession.token_hash == hashlib.sha256(token.encode()).hexdigest(),
            AuthSession.expires_at > dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)))
        if user is not None and user.password_hash:
            return user
    raise HTTPException(status_code=401, detail='Davom etish uchun hisobingizga kiring.')
