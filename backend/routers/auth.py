"""Account registration, login and revocable, opaque cookie sessions."""
import asyncio
import datetime as dt
import hashlib
import hmac
import secrets
import time
from collections import OrderedDict

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from crud import DEFAULT_SKILLS
from database import get_session
from deps import COOKIE_NAME, get_current_user
from models import AuthSession, SkillStat, User
from services.admin_notify import client_ip, notify_new_user, registration_notice

router = APIRouter(prefix='/api/auth', tags=['auth'])
# Bounded, per-process protection; rate-limit the proxy too for multi-worker hosting.
_attempts: OrderedDict[str, list[float]] = OrderedDict()


class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r'^[a-zA-Z0-9_]+$')
    password: str = Field(min_length=10, max_length=128)

    @field_validator('username')
    @classmethod
    def normalize(cls, value):
        return value.lower()


class Registration(Credentials):
    name: str = Field(min_length=1, max_length=64)

    @field_validator('name')
    @classmethod
    def clean_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError('Ismingizni kiriting.')
        return value


class Account(BaseModel):
    id: int
    username: str
    name: str
    is_admin: bool = False


def hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), 600_000).hex()
    return f'pbkdf2_sha256$600000${salt}${digest}'


def verify_password(password: str, stored: str) -> bool:
    try:
        algorithm, iterations, salt, _ = stored.split('$')
        if algorithm != 'pbkdf2_sha256' or iterations != '600000':
            return False
        return hmac.compare_digest(hash_password(password, salt), stored)
    except (ValueError, TypeError):
        return False


_DUMMY_HASH = hash_password('dummy-password-for-timing')


def throttle(request: Request):
    key = request.client.host if request.client else 'unknown'
    now = time.monotonic()
    recent = [t for t in _attempts.pop(key, []) if now - t < 60]
    _attempts[key] = recent
    while len(_attempts) > 4096:
        _attempts.popitem(last=False)
    if len(recent) >= 10:
        raise HTTPException(429, 'Juda ko‘p urinish. Bir daqiqadan so‘ng qayta urinib ko‘ring.', headers={'Retry-After': '60'})
    recent.append(now)


async def issue_session(session: AsyncSession, user: User, request: Request, response: Response):
    now = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    old_token = request.cookies.get(COOKIE_NAME, '')
    await session.execute(delete(AuthSession).where(AuthSession.expires_at <= now))
    if old_token:
        await session.execute(delete(AuthSession).where(AuthSession.token_hash == hashlib.sha256(old_token.encode()).hexdigest()))
    token = secrets.token_urlsafe(32)
    session.add(AuthSession(token_hash=hashlib.sha256(token.encode()).hexdigest(), user_id=user.id,
                            expires_at=now + dt.timedelta(days=settings.auth_session_days)))
    await session.commit()
    is_secure = (
        settings.auth_cookie_secure
        or request.url.scheme == 'https'
        or request.headers.get('x-forwarded-proto', '').lower() == 'https'
    )
    origin = request.headers.get('origin', '')
    # Capacitor APK sends requests from capacitor://localhost — SameSite=Lax blocks
    # cross-origin cookies, so use None (requires Secure) for native app origins.
    is_native = origin in ('capacitor://localhost', 'https://localhost')
    samesite = 'none' if (is_native and is_secure) else 'lax'
    response.set_cookie(COOKIE_NAME, token, httponly=True, samesite=samesite,
                        secure=is_secure,
                        max_age=settings.auth_session_days * 86400, path='/')
    return Account(id=user.id, username=user.username, name=user.name,
                   is_admin=bool(user.is_admin))


@router.post('/register', response_model=Account, status_code=201)
async def register(body: Registration, request: Request, response: Response,
                   session: AsyncSession = Depends(get_session)):
    if not settings.web_registration:
        raise HTTPException(403, f"Roʼyxatdan oʼtish Telegram bot orqali: @{settings.telegram_bot_username}")
    throttle(request)
    ip = client_ip(request)
    user = User(name=body.name, username=body.username,
                password_hash=await asyncio.to_thread(hash_password, body.password),
                level=settings.student_level, estimated_band=0, weak_areas=[],
                registration_ip=ip, registration_channel='web')
    session.add(user)
    try:
        await session.flush()
        for skill in DEFAULT_SKILLS:
            session.add(SkillStat(user_id=user.id, skill=skill, current_difficulty=user.level))
        notice = registration_notice(name=user.name, login=user.username, phone=None, level=user.level,
                                     ip=ip, channel='web', tested=False)
        result = await issue_session(session, user, request, response)
        notify_new_user(notice)
        return result
    except IntegrityError:
        await session.rollback()
        raise HTTPException(409, 'Bu login band. Boshqa login tanlang.')


@router.post('/login', response_model=Account)
async def login(body: Credentials, request: Request, response: Response,
                session: AsyncSession = Depends(get_session)):
    throttle(request)
    user = await session.scalar(select(User).where(User.username == body.username))
    valid = await asyncio.to_thread(verify_password, body.password, user.password_hash if user and user.password_hash else _DUMMY_HASH)
    if not user or not user.password_hash or not valid:
        raise HTTPException(401, 'Login yoki parol noto‘g‘ri.')
    return await issue_session(session, user, request, response)


@router.get('/me', response_model=Account)
async def me(user: User = Depends(get_current_user)):
    return Account(id=user.id, username=user.username, name=user.name,
                   is_admin=bool(user.is_admin))


@router.post('/logout')
async def logout(request: Request, response: Response, session: AsyncSession = Depends(get_session)):
    token = request.cookies.get(COOKIE_NAME, '')
    await session.execute(delete(AuthSession).where(AuthSession.token_hash == hashlib.sha256(token.encode()).hexdigest()))
    await session.commit()
    response.delete_cookie(COOKIE_NAME, path='/')
    return {'ok': True}
