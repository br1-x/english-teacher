"""60-second duels: both players answer the same rounds; the score is recomputed on the server."""
from __future__ import annotations

import datetime as dt
import random
import re
import secrets
from typing import Any

from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import Duel, User, Vocabulary
from services.study_clock import study_day
from services.xp import award

ROUNDS = 80
OPTIONS = 4
GAME_SECONDS = 60
POINTS_PER_HIT = 10
MAX_MULTIPLIER = 5
TTL = dt.timedelta(hours=48)
# A player who started but never finished (closed the app) scores 0 after this.
FINISH_GRACE = dt.timedelta(minutes=5)
MIN_SECONDS_PER_PICK = 0.25
WIN_XP = 30


def now_utc() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


def short_meaning(translation: str | None) -> str:
    """Same rule as the client game: the first short Uzbek meaning."""
    first = re.split(r'[;,/\n]|\s\d+\.\s', translation or '')[0]
    first = re.sub(r'\(.*?\)', '', first).strip()
    return '' if len(first) > 40 else first


def game_words(cards: list[tuple[str, str | None]]) -> list[dict[str, str]]:
    seen_words: set[str] = set()
    seen_meanings: set[str] = set()
    words = []
    for word, translation in cards:
        word = (word or '').strip()
        meaning = short_meaning(translation)
        if not word or not meaning or word.lower() in seen_words or meaning.lower() in seen_meanings:
            continue
        seen_words.add(word.lower())
        seen_meanings.add(meaning.lower())
        words.append({'word': word, 'meaning': meaning})
    return words


def build_rounds(words: list[dict[str, str]], count: int = ROUNDS, rng: random.Random | None = None) -> list[dict[str, Any]]:
    rng = rng or random.Random()
    rounds, previous = [], None
    for _ in range(count):
        target = rng.choice([w for w in words if w['word'] != previous])
        direction = 'en-uz' if rng.random() < 0.5 else 'uz-en'
        distractors = rng.sample([w for w in words if w['word'] != target['word']], OPTIONS - 1)
        pick = (lambda w: w['meaning']) if direction == 'en-uz' else (lambda w: w['word'])
        options = [pick(w) for w in [target, *distractors]]
        rng.shuffle(options)
        rounds.append({'word': target['word'], 'direction': direction,
                       'prompt': target['word'] if direction == 'en-uz' else target['meaning'],
                       'options': options, 'answer': options.index(pick(target))})
        previous = target['word']
    return rounds


def multiplier(combo: int) -> int:
    return min(MAX_MULTIPLIER, 1 + max(0, combo) // 3)


def score_picks(items: list[dict[str, Any]], picks: list[int], elapsed_seconds: float) -> dict[str, int]:
    """Score sequential picks (option index per round); more picks than humanly possible are cut."""
    allowed = min(len(items), int(max(0.0, elapsed_seconds) / MIN_SECONDS_PER_PICK) + 1)
    score = correct = wrong = combo = best = 0
    for item, pick in zip(items, picks[:allowed]):
        if pick == item['answer']:
            score += POINTS_PER_HIT * multiplier(combo)
            correct += 1
            combo += 1
            best = max(best, combo)
        else:
            wrong += 1
            combo = 0
    return {'score': score, 'correct': correct, 'wrong': wrong, 'best_combo': best}


def role_of(duel: Duel, user: User) -> str:
    if duel.challenger_id == user.id:
        return 'challenger'
    if duel.opponent_id == user.id:
        return 'opponent'
    return 'guest'


async def create(session: AsyncSession, user: User) -> Duel:
    cards = (await session.execute(select(Vocabulary.word, Vocabulary.translation_uz)
                                   .where(Vocabulary.user_id == user.id).limit(300))).all()
    words = game_words([(word, translation) for word, translation in cards])
    if len(words) < OPTIONS:
        raise HTTPException(409, 'Duel uchun lugʼatingizda kamida 4 ta soʼz boʼlishi kerak.')
    duel = Duel(id=secrets.token_urlsafe(12)[:16], challenger_id=user.id, items=build_rounds(words),
                expires_at=now_utc() + TTL)
    session.add(duel)
    await session.commit()
    return duel


async def get_visible(session: AsyncSession, user: User, duel_id: str) -> Duel:
    duel = await session.get(Duel, duel_id)
    if duel is None or (role_of(duel, user) == 'guest' and duel.opponent_id is not None):
        raise HTTPException(404, 'Duel topilmadi.')
    return duel


def _started(duel: Duel, role: str) -> dt.datetime | None:
    return duel.challenger_started_at if role == 'challenger' else duel.opponent_started_at


def _result(duel: Duel, role: str) -> dict | None:
    return duel.challenger_result if role == 'challenger' else duel.opponent_result


async def start(session: AsyncSession, user: User, duel: Duel) -> Duel:
    """Start (or resume) this player's single 60-second run; a run can never be restarted."""
    role = role_of(duel, user)
    if role == 'guest':
        if now_utc() > duel.expires_at:
            raise HTTPException(410, 'Duel muddati tugagan.')
        duel.opponent_id = user.id
        role = 'opponent'
    if _started(duel, role) is None:
        if now_utc() > duel.expires_at:
            raise HTTPException(410, 'Duel muddati tugagan.')
        if role == 'challenger':
            duel.challenger_started_at = now_utc()
        else:
            duel.opponent_started_at = now_utc()
    await session.commit()
    return duel


async def finish(session: AsyncSession, user: User, duel: Duel, picks: list[int]) -> Duel:
    role = role_of(duel, user)
    started = _started(duel, role)
    if role == 'guest' or started is None:
        raise HTTPException(409, 'Avval duelni boshlang.')
    if _result(duel, role) is None:
        elapsed = min(GAME_SECONDS, (now_utc() - started).total_seconds())
        result = score_picks(duel.items, picks, elapsed)
        if role == 'challenger':
            duel.challenger_result = result
        else:
            duel.opponent_result = result
    await settle(session, duel)
    await session.commit()
    return duel


async def settle(session: AsyncSession, duel: Duel) -> None:
    """Close abandoned runs and pick the winner once both players have a result."""
    current = now_utc()
    zero = {'score': 0, 'correct': 0, 'wrong': 0, 'best_combo': 0, 'abandoned': True}
    if duel.challenger_result is None and duel.challenger_started_at and current > duel.challenger_started_at + dt.timedelta(seconds=GAME_SECONDS) + FINISH_GRACE:
        duel.challenger_result = zero
    if duel.opponent_result is None and duel.opponent_started_at and current > duel.opponent_started_at + dt.timedelta(seconds=GAME_SECONDS) + FINISH_GRACE:
        duel.opponent_result = zero
    if duel.winner_id is None and duel.challenger_result and duel.opponent_result and duel.opponent_id:
        mine, theirs = duel.challenger_result['score'], duel.opponent_result['score']
        if mine != theirs:
            duel.winner_id = duel.challenger_id if mine > theirs else duel.opponent_id
            await award(session, duel.winner_id, 'duel', duel.id, WIN_XP, study_day())


async def mine(session: AsyncSession, user: User, limit: int = 20) -> list[Duel]:
    return list((await session.scalars(select(Duel).where(or_(Duel.challenger_id == user.id, Duel.opponent_id == user.id))
                                       .order_by(Duel.created_at.desc()).limit(limit))).all())


async def public(session: AsyncSession, user: User, duel: Duel) -> dict[str, Any]:
    role = role_of(duel, user)
    started = _started(duel, role) if role != 'guest' else None
    names = {}
    for user_id in filter(None, (duel.challenger_id, duel.opponent_id)):
        other = await session.get(User, user_id)
        names[user_id] = other.name if other else '—'
    seconds_left = max(0, GAME_SECONDS - int((now_utc() - started).total_seconds())) if started else GAME_SECONDS
    own = _result(duel, role) if role != 'guest' else None
    both_done = bool(duel.challenger_result and duel.opponent_result)
    return {
        'id': duel.id, 'role': role, 'expires_at': duel.expires_at.replace(microsecond=0).isoformat() + 'Z',
        'expired': now_utc() > duel.expires_at,
        'challenger': {'name': names.get(duel.challenger_id), 'result': duel.challenger_result,
                       'finished': duel.challenger_result is not None},
        'opponent': {'name': names.get(duel.opponent_id) if duel.opponent_id else None, 'result': duel.opponent_result,
                     'finished': duel.opponent_result is not None},
        'started': started is not None, 'finished': own is not None, 'seconds_left': seconds_left,
        # Rounds are only sent once this player's own run has started.
        'items': [{k: item[k] for k in ('prompt', 'options', 'direction', 'word', 'answer')} for item in duel.items]
                 if started and own is None else None,
        'winner': None if duel.winner_id is None else ('me' if duel.winner_id == user.id else 'rival'),
        'draw': both_done and duel.winner_id is None,
        'win_xp': WIN_XP,
    }
