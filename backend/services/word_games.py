"""Dictation, the paraphrase chain and the 60-second collocation game.

Dictation sentences are read by the shared TTS service; the text and its spelling diff reach the
client only after the learner submits. The two games follow the duel pattern: the server builds
the rounds, keeps them in `word_game_runs` and re-scores the learner's picks itself (typed
answers through `crud.check_answer`), so a tampered client cannot inflate a score.
"""
from __future__ import annotations

import datetime as dt
import random
import re
from difflib import SequenceMatcher
from typing import Any

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.ext.asyncio import AsyncSession

from crud import check_answer
from models import GameScore, User, WordGameRun, XpEvent
from services.duels import MIN_SECONDS_PER_PICK, POINTS_PER_HIT, multiplier
from services.study_clock import study_day
from services.word_game_content import COLLOCATIONS, CORE_VERBS, DICTATION, OTHER_VERBS, PARAPHRASES
from services.xp import award

OPTIONS = 4
GAMES: dict[str, dict[str, Any]] = {
    # A timed round set is longer than anyone can finish in the time limit.
    "collocation": {"rounds": 80, "seconds": 60},
    "paraphrase": {"rounds": 12, "seconds": None},
}
TYPE_EVERY = 3              # every third paraphrase round is typed instead of picked
GAME_XP_PER_HIT = 2
GAME_XP_MAX = 30
XP_RUNS_PER_DAY = 3         # runs of one game that earn XP per study day
DICTATION_XP = 3
DICTATION_PASS = 0.8
DICTATION_SET = 6
SPELLING_SIMILARITY = 0.6
WORD = re.compile(r"[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*")


def now_utc() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


# --------------------------------------------------------------------------- dictation

def dictation_item(item_id: str) -> tuple[str, str, str]:
    item = next((row for row in DICTATION if row[0] == item_id), None)
    if item is None:
        raise HTTPException(404, "Bunday gap topilmadi.")
    return item


def dictation_set(rng: random.Random | None = None) -> list[dict[str, Any]]:
    rows = (rng or random.Random()).sample(DICTATION, DICTATION_SET)
    return [{"id": item_id, "words": len(WORD.findall(sentence))} for item_id, sentence, _ in rows]


def _same(given: str, expected: str) -> bool:
    return check_answer("fill_blank", given, expected)


def dictation_diff(expected: str, given: str) -> list[dict[str, Any]]:
    """Word alignment. A near miss is a spelling error, kept apart from wrong, missing and extra words."""
    want, got = WORD.findall(expected), WORD.findall(given)
    fold = lambda words: [w.lower().replace("’", "'") for w in words]  # noqa: E731
    tokens: list[dict[str, Any]] = []
    for tag, i1, i2, j1, j2 in SequenceMatcher(a=fold(want), b=fold(got), autojunk=False).get_opcodes():
        if tag == "equal":
            tokens += [{"expected": w, "given": g, "status": "ok"} for w, g in zip(want[i1:i2], got[j1:j2])]
            continue
        pairs = min(i2 - i1, j2 - j1)
        for w, g in zip(want[i1:i1 + pairs], got[j1:j1 + pairs]):
            similar = SequenceMatcher(a=w.lower(), b=g.lower()).ratio() >= SPELLING_SIMILARITY
            tokens.append({"expected": w, "given": g,
                           "status": "ok" if _same(g, w) else "spelling" if similar else "wrong"})
        tokens += [{"expected": w, "given": None, "status": "missing"} for w in want[i1 + pairs:i2]]
        tokens += [{"expected": None, "given": g, "status": "extra"} for g in got[j1 + pairs:j2]]
    return tokens


def dictation_result(item_id: str, text: str) -> dict[str, Any]:
    _, sentence, translation = dictation_item(item_id)
    tokens = dictation_diff(sentence, text)
    total = sum(1 for t in tokens if t["expected"] is not None)
    right = sum(1 for t in tokens if t["status"] == "ok")
    counts = {status: sum(1 for t in tokens if t["status"] == status) for status in ("spelling", "wrong", "missing", "extra")}
    # Extra words lower the accuracy as well, so typing everything twice never passes.
    accuracy = right / max(1, total + counts["extra"])
    return {"id": item_id, "sentence": sentence, "translation_uz": translation, "tokens": tokens, "correct_words": right,
            "total_words": total, **counts, "accuracy": round(accuracy, 3), "passed": accuracy >= DICTATION_PASS}


# --------------------------------------------------------------------------- game rounds

def _shuffle(options: list[str], answer: str, rng: random.Random) -> dict[str, Any]:
    rng.shuffle(options)
    return {"options": options, "answer": options.index(answer)}


def collocation_rounds(count: int, rng: random.Random) -> list[dict[str, Any]]:
    rounds, previous = [], None
    for _ in range(count):
        phrase, verbs, meaning = rng.choice([row for row in COLLOCATIONS if row[0] != previous])
        previous = phrase
        core = [v for v in CORE_VERBS if v not in verbs]
        other = [v for v in OTHER_VERBS if v not in verbs]
        distractors = rng.sample(core, min(len(core), OPTIONS - 2))
        distractors += rng.sample([v for v in core + other if v not in distractors], OPTIONS - 1 - len(distractors))
        rounds.append({"mode": "choose", "prompt": phrase, "meaning_uz": meaning, "accept": verbs,
                       **_shuffle([verbs[0], *distractors], verbs[0], rng)})
    return rounds


def paraphrase_rounds(count: int, rng: random.Random) -> list[dict[str, Any]]:
    rounds = []
    for index, (phrase, sentence, accept, meaning) in enumerate(rng.sample(PARAPHRASES, count)):
        base = {"prompt": phrase, "sentence": sentence, "meaning_uz": meaning, "accept": accept}
        if (index + 1) % TYPE_EVERY == 0:
            rounds.append({**base, "mode": "type", "hint": " ".join(w[0] + "·" * (len(w) - 1) for w in accept[0].split())})
            continue
        taken = {a.lower() for a in accept} | {phrase.lower()}
        pool = sorted({a for row in PARAPHRASES for a in row[2] if a.lower() not in taken})
        answer = rng.choice(accept)
        rounds.append({**base, "mode": "choose", **_shuffle([answer, *rng.sample(pool, OPTIONS - 1)], answer, rng)})
    return rounds


def build_rounds(game: str, rng: random.Random | None = None) -> list[dict[str, Any]]:
    rng = rng or random.Random()
    count = GAMES[game]["rounds"]
    return collocation_rounds(count, rng) if game == "collocation" else paraphrase_rounds(count, rng)


def hit(item: dict[str, Any], pick: Any) -> bool:
    if item["mode"] == "type":
        return isinstance(pick, str) and check_answer("fill_blank", pick, item["accept"])
    return isinstance(pick, int) and not isinstance(pick, bool) and pick == item["answer"]


def score(items: list[dict[str, Any]], picks: list[Any], elapsed_seconds: float) -> dict[str, int]:
    """Sequential picks with the shared combo rule; more picks than humanly possible are cut."""
    allowed = min(len(items), int(max(0.0, elapsed_seconds) / MIN_SECONDS_PER_PICK) + 1)
    total = correct = wrong = combo = best = 0
    for item, pick in zip(items, picks[:allowed]):
        if hit(item, pick):
            total += POINTS_PER_HIT * multiplier(combo)
            correct += 1
            combo += 1
            best = max(best, combo)
        else:
            wrong += 1
            combo = 0
    return {"score": total, "correct": correct, "wrong": wrong, "best_combo": best}


async def start(session: AsyncSession, user: User, game: str, key: str) -> WordGameRun:
    """Create the run once per client key; a retried start returns the same rounds."""
    await session.execute(insert(WordGameRun).values(
        user_id=user.id, session=key, game=game, items=build_rounds(game)).on_conflict_do_nothing())
    await session.commit()
    run = await session.scalar(select(WordGameRun).where(WordGameRun.user_id == user.id, WordGameRun.session == key))
    if run.game != game:
        raise HTTPException(409, "Bu oʼyin kaliti boshqa oʼyinga tegishli.")
    return run


def seconds_left(run: WordGameRun) -> int | None:
    limit = GAMES[run.game]["seconds"]
    return None if limit is None else max(0, limit - int((now_utc() - run.started_at).total_seconds()))


async def stats(session: AsyncSession, user_id: int, game: str) -> dict[str, int]:
    best, played = (await session.execute(select(func.max(GameScore.score), func.count(GameScore.id))
                                          .where(GameScore.user_id == user_id, GameScore.game == game))).one()
    return {"best_score": int(best or 0), "games_played": int(played or 0)}


async def finish(session: AsyncSession, user: User, run: WordGameRun, picks: list[Any]) -> dict[str, Any]:
    """Score once; a retried finish returns the stored result and never awards XP twice."""
    if run.result is not None:
        return run.result
    previous = (await stats(session, user.id, run.game))["best_score"]
    limit = GAMES[run.game]["seconds"]
    elapsed = (now_utc() - run.started_at).total_seconds()
    result = score(run.items, picks, min(limit, elapsed) if limit else elapsed)
    await session.execute(insert(GameScore).values(user_id=user.id, game=run.game, session=run.session,
                                                   **result).on_conflict_do_nothing())
    xp = 0
    day = study_day()
    earned_today = await session.scalar(select(func.count(XpEvent.id)).where(
        XpEvent.user_id == user.id, XpEvent.source == run.game, XpEvent.day == day))
    amount = min(GAME_XP_MAX, result["correct"] * GAME_XP_PER_HIT)
    if amount and earned_today < XP_RUNS_PER_DAY and await award(session, user.id, run.game, run.session, amount, day):
        xp = amount
    run.result = {**result, "xp_awarded": xp, "record": result["score"] > previous and result["score"] > 0,
                  "previous_best": previous}
    await session.commit()
    return run.result
