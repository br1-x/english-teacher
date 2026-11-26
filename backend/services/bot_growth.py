"""@selfengapp growth features: evening reminder, Sunday report, daily mini-quiz, referrals and channel posts.

Everything scheduled runs in ONE asyncio task next to the bot's long polling (single uvicorn worker).
Every send is claimed in the database first (bot_profiles markers, bot_markers rows), so a restart never
sends the same reminder, report or channel post twice. Private messages respect /eslatma and stop
after REMINDER_INACTIVE_DAYS without study; a 403 marks the learner unreachable until they write again.

Quiz answer keys stay in bot_quizzes on the server and are graded with crud.check_answer.
"""
from __future__ import annotations

import asyncio
import datetime as dt
import html
import logging
import random
import secrets
import time
from typing import Any, Awaitable, Callable
from urllib.parse import quote

from sqlalchemy import func, select
from sqlalchemy.dialects.sqlite import insert

from config import settings
from crud import check_answer
from models import (
    BotMarker, BotProfile, BotQuiz, DailyVocabulary, GrammarProgress, GrammarSharedLesson, SkillStat, TestResult,
    User, Vocabulary, WritingSubmission, XpEvent,
)
from services.engagement import _local_day, daily_minutes, day_bounds, week_start
from services.study_clock import STUDY_TIMEZONE, study_day
from services.xp import award, sync_xp

logger = logging.getLogger(__name__)

QUIZ_XP = 15
REMINDER_INACTIVE_DAYS = 7      # no reminders after a week without any study
NEW_ACCOUNT_DAYS = 3            # a new account that never studied gets a nudge for three days
REPORT_ACTIVE_DAYS = 14         # the weekly report goes to learners active in the last two weeks
SEND_PER_SECOND = 20
CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"
SKILLS = ("listening", "reading", "grammar", "writing")
SKILL_NAMES = {"listening": "Listening", "reading": "Reading", "grammar": "Grammar", "writing": "Writing"}
SKILL_PATHS = {"listening": "/listening", "reading": "/reading", "grammar": "/grammar-test", "writing": "/writing"}
MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"]
LETTERS = "ABCD"
MEDALS = ["🥇", "🥈", "🥉"]


def h(value: Any) -> str:
    return html.escape(str(value), quote=False)


def inline(*rows: list[dict[str, Any]]) -> dict[str, Any]:
    return {"inline_keyboard": [row for row in rows if row]}


def utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


def first_name(user: User) -> str:
    return (user.name or "").split()[0] if (user.name or "").split() else "doʼstim"


def is_unreachable(exc: BaseException) -> bool:
    """403: the learner blocked the bot or deleted the chat; 400 'chat not found' is the same for us."""
    code = getattr(exc, "code", None)
    description = str(getattr(exc, "description", "")).lower()
    return code == 403 or (code == 400 and "chat not found" in description)


def safe_error(exc: BaseException) -> str:
    """Bot API errors carry only Telegram's description; anything else may embed the request URL (token)."""
    if hasattr(exc, "description"):
        return str(exc)
    return type(exc).__name__


# --------------------------------------------------------------------------- rate limit

class ThrottledApi:
    """Spaces every Bot API call (~20/s overall) and retries once after a 429 'retry after'."""

    def __init__(self, api: Any, per_second: float = SEND_PER_SECOND,
                 sleep: Callable[[float], Awaitable[Any]] = asyncio.sleep,
                 clock: Callable[[], float] = time.monotonic):
        self.api, self.interval, self.sleep, self.clock = api, 1.0 / per_second, sleep, clock
        self._lock = asyncio.Lock()
        self._next = 0.0

    async def _turn(self) -> None:
        async with self._lock:
            now = self.clock()
            if self._next > now:
                await self.sleep(self._next - now)
                now = self._next
            self._next = now + self.interval

    async def call(self, method: str, **params: Any) -> Any:
        if method == "getUpdates":  # long polling is not a send
            return await self.api.call(method, **params)
        await self._turn()
        try:
            return await self.api.call(method, **params)
        except Exception as exc:  # noqa: BLE001
            if getattr(exc, "code", None) != 429:
                raise
            await self.sleep(min(60, int(getattr(exc, "retry_after", None) or 5)))
            await self._turn()
            return await self.api.call(method, **params)

    async def close(self) -> None:
        close = getattr(self.api, "close", None)
        if close:
            await close()


# --------------------------------------------------------------------------- profile and referral

def new_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(8))


async def profile(session, user_id: int) -> BotProfile:
    """The learner's bot settings row, created on first use (not committed here)."""
    row = await session.get(BotProfile, user_id)
    for _ in range(6):
        if row is not None:
            return row
        await session.execute(insert(BotProfile).values(user_id=user_id, referral_code=new_code(),
                                                        reminders_enabled=True).on_conflict_do_nothing())
        row = await session.get(BotProfile, user_id)
    raise RuntimeError("could not allocate a referral code")


def referral_link(code: str) -> str:
    return f"https://t.me/{settings.telegram_bot_username}?start=ref_{code}"


def parse_referral(text: str) -> str | None:
    """'/start ref_abc123' -> 'abc123'."""
    parts = (text or "").split()
    if len(parts) >= 2 and parts[1].startswith("ref_"):
        code = parts[1][4:].lower()
        if 4 <= len(code) <= 16 and all(char in CODE_ALPHABET for char in code):
            return code
    return None


async def attach_referral(session, user_id: int, code: str | None) -> bool:
    """Remember who invited a brand-new account (never oneself, never twice)."""
    if not code:
        return False
    inviter = await session.scalar(select(BotProfile).where(BotProfile.referral_code == code))
    if inviter is None or inviter.user_id == user_id:
        return False
    row = await profile(session, user_id)
    if row.referred_by is not None:
        return False
    row.referred_by = inviter.user_id
    await session.commit()
    return True


async def active_days(session, user: User, since: dt.date) -> int:
    minutes = await daily_minutes(session, user.id, since)
    return sum(1 for value in minutes.values() if value > 0)


async def settle_referrals(session, inviter_id: int | None = None,
                           today: dt.date | None = None) -> list[tuple[User, User]]:
    """Reward both sides once the invitee studied on referral_active_days distinct days. Idempotent."""
    today = today or study_day()
    query = select(BotProfile).where(BotProfile.referred_by.is_not(None), BotProfile.referral_rewarded_at.is_(None))
    if inviter_id is not None:
        query = query.where(BotProfile.referred_by == inviter_id)
    rewarded: list[tuple[User, User]] = []
    for row in (await session.scalars(query)).all():
        invitee, inviter = await session.get(User, row.user_id), await session.get(User, row.referred_by)
        if invitee is None or inviter is None:
            continue
        if await active_days(session, invitee, _local_day(invitee.created_at)) < settings.referral_active_days:
            continue
        amount = settings.referral_reward_xp
        await award(session, invitee.id, "referral", f"invited_by:{inviter.id}", amount, today)
        await award(session, inviter.id, "referral", f"invitee:{invitee.id}", amount, today)
        row.referral_rewarded_at = utcnow()
        await session.commit()
        rewarded.append((inviter, invitee))
    return rewarded


async def referral_summary(session, user: User) -> dict[str, Any]:
    row = await profile(session, user.id)
    await session.commit()
    await settle_referrals(session, inviter_id=user.id)
    invited = int(await session.scalar(select(func.count()).select_from(BotProfile)
                                       .where(BotProfile.referred_by == user.id)) or 0)
    rewarded = int(await session.scalar(select(func.count()).select_from(BotProfile).where(
        BotProfile.referred_by == user.id, BotProfile.referral_rewarded_at.is_not(None))) or 0)
    return {"code": row.referral_code, "link": referral_link(row.referral_code), "invited": invited,
            "rewarded": rewarded, "reward_xp": settings.referral_reward_xp,
            "active_days_needed": settings.referral_active_days}


async def bot_settings(session, user: User) -> dict[str, Any]:
    row = await profile(session, user.id)
    await session.commit()
    return {"telegram_linked": user.telegram_id is not None, "reminders_enabled": bool(row.reminders_enabled),
            "reachable": row.blocked_at is None, "bot_url": f"https://t.me/{settings.telegram_bot_username}"}


# --------------------------------------------------------------------------- learner facts

async def current_streak(session, user: User, today: dt.date) -> int:
    """Read-only streak through today (or yesterday): never consumes anything just to word a reminder."""
    from services.engagement import HISTORY_DAYS, _streaks
    minutes = await daily_minutes(session, user.id, today - dt.timedelta(days=HISTORY_DAYS))
    return _streaks({day for day, value in minutes.items() if value > 0 and day <= today}, today)[0]


async def weakest_skill(session, user: User) -> str:
    stats = {row.skill: row for row in (await session.scalars(
        select(SkillStat).where(SkillStat.user_id == user.id))).all()}
    tried = [skill for skill in SKILLS if skill in stats and (stats[skill].attempts or 0) > 0]
    if tried:
        return min(tried, key=lambda skill: (stats[skill].accuracy or 0, SKILLS.index(skill)))
    return SKILLS[0]


async def week_numbers(session, user: User, today: dt.date) -> dict[str, Any]:
    start = week_start(today)
    begin, _ = day_bounds(start)
    _, end = day_bounds(today)
    words = int(await session.scalar(select(func.count(DailyVocabulary.id)).where(
        DailyVocabulary.user_id == user.id, DailyVocabulary.completed.is_(True),
        DailyVocabulary.day >= start, DailyVocabulary.day <= today)) or 0)
    tests = int(await session.scalar(select(func.count(TestResult.id)).where(
        TestResult.user_id == user.id, TestResult.created_at >= begin, TestResult.created_at < end)) or 0)
    grammar = int(await session.scalar(select(func.count(GrammarProgress.id)).where(
        GrammarProgress.user_id == user.id, GrammarProgress.completed_at >= begin,
        GrammarProgress.completed_at < end)) or 0)
    writing = int(await session.scalar(select(func.count(WritingSubmission.id)).where(
        WritingSubmission.user_id == user.id, WritingSubmission.created_at >= begin,
        WritingSubmission.created_at < end)) or 0)
    await sync_xp(session, user.id)
    xp = int(await session.scalar(select(func.coalesce(func.sum(XpEvent.amount), 0)).where(
        XpEvent.user_id == user.id, XpEvent.day >= start, XpEvent.day <= today)) or 0)
    minutes = await daily_minutes(session, user.id, today - dt.timedelta(days=REPORT_ACTIVE_DAYS))
    week_days = sum(1 for day, value in minutes.items() if value > 0 and start <= day <= today)
    recent = any(value > 0 for value in minutes.values())
    from services import grammar_weekly  # late import, like grammar_hint

    week = await grammar_weekly.weekly_summary(session, user, today)
    return {"words": words, "lessons": tests + grammar + writing, "xp": xp, "days": week_days, "recent": recent,
            "weakest": await weakest_skill(session, user),
            "grammar": {"sessions": week["sessions"], "crowns": week["crowns_gained"], "accuracy": week["accuracy"]}}


def day_range(start: dt.date, end: dt.date) -> str:
    if start.month == end.month:
        return f"{start.day}–{end.day}-{MONTHS[end.month - 1]}"
    return f"{start.day}-{MONTHS[start.month - 1]} – {end.day}-{MONTHS[end.month - 1]}"


# --------------------------------------------------------------------------- messages

GRAMMAR_HINTS = {
    # daily_tasks grammar keys worth a line in the evening reminder: (line emoji, button)
    "grammar_review": ("🔄", "🔄 Xatolarni takrorlash"),
    "grammar_repair": ("👑", "👑 Tojni tiklash"),
}


async def grammar_hint(session, user: User, today: dt.date) -> dict[str, Any] | None:
    """Due grammar mistakes or the most faded topic, for one extra line in the evening reminder."""
    from services import daily_tasks  # late import: daily_tasks pulls in band prediction

    task = await daily_tasks._grammar_state(session, user.id, today)
    if task["key"] not in GRAMMAR_HINTS:
        return None
    return {**task, "path": task.get("path") or daily_tasks.TASKS[task["key"]]["path"]}


def reminder_message(user: User, streak: int, site_url: str,
                     grammar: dict[str, Any] | None = None) -> tuple[str, dict[str, Any]]:
    name = h(first_name(user))
    if user.onboarding_completed_at is None:
        text = (f"🎯 {name}, Selfi seni kutyapti!\n\n"
                "Daraja testini topshir — keyin men senga mos kunlik reja tuzib beraman. "
                "Bor-yoʼgʼi bir necha daqiqa 🚀")
        button = "🚀 Testni boshlash"
    elif streak > 0:
        text = (f"🔥 {name}, Selfi seni kutyapti!\n\n"
                f"Streaking <b>{streak} kun</b> — bugun ham 5 daqiqa ajratsang, olov oʼchmaydi 💪\n"
                "Bugungi darsing tayyor 📚")
        button = "🔥 Streakni saqlash"
    else:
        text = (f"👋 {name}, Selfi seni sogʼindi!\n\n"
                "Bugun 5 daqiqalik dars bilan qaytamizmi? Kichik qadam ham oldinga qadam 🌱")
        button = "📚 Darsni boshlash"
    rows = [[{"text": button, "url": f"{site_url}/today"}],
            [{"text": "🧠 Kunlik savol", "callback_data": "quiz:new"}]]
    if grammar and user.onboarding_completed_at is not None:
        emoji, label = GRAMMAR_HINTS[grammar["key"]]
        text += f"\n\n{emoji} {h(grammar['reason'])}"
        rows.append([{"text": label, "url": f"{site_url}{grammar['path']}"}])
    rows.append([{"text": "🔕 Eslatmani oʼchirish", "callback_data": "remind:off"}])
    return text, inline(*rows)


def grammar_lines(grammar: dict[str, Any] | None) -> list[str]:
    """The week's grammar practice (lessons, reviews, stories) for the Sunday report; nothing when idle."""
    if not grammar or not grammar.get("sessions"):
        return []
    line = f"🧩 Grammatika mashgʼulotlari: <b>{grammar['sessions']}</b>"
    if grammar.get("accuracy") is not None:
        line += f" · aniqlik <b>{grammar['accuracy']}%</b>"
    if grammar.get("crowns"):
        line += f" · 👑 <b>+{grammar['crowns']}</b>"
    return [line]


def report_message(user: User, numbers: dict[str, Any], streak: int, today: dt.date,
                   site_url: str) -> tuple[str, dict[str, Any]]:
    start = week_start(today)
    weakest = numbers["weakest"]
    lines = [f"📊 <b>{h(first_name(user))}, haftalik hisobotingiz</b>",
             f"<i>{day_range(start, today)}</i>", "",
             f"📖 Yangi soʼzlar: <b>{numbers['words']}</b>",
             f"📚 Darslar va testlar: <b>{numbers['lessons']}</b>",
             f"⚡ XP: <b>{numbers['xp']}</b>",
             *grammar_lines(numbers.get("grammar")),
             f"📅 Faol kunlar: <b>{numbers['days']}/7</b>"]
    if streak > 0:
        lines.append(f"🔥 Streak: <b>{streak} kun</b>")
    lines += ["", f"🎯 Eng zaif joy: <b>{SKILL_NAMES[weakest]}</b> — 5 daqiqalik mashq bilan kuchaytiramiz!"]
    if numbers["xp"] == 0:
        lines.append("\nBu hafta biroz dam olding — yangi haftani Selfi bilan boshlaymiz 🌱")
    else:
        lines.append("\nZoʼr ish! Selfi sen bilan faxrlanadi 🎉")
    markup = inline([{"text": f"🎯 5 daqiqalik {SKILL_NAMES[weakest]} mashqi", "url": f"{site_url}{SKILL_PATHS[weakest]}"}],
                    [{"text": "🧠 Kunlik savol", "callback_data": "quiz:new"}])
    return "\n".join(lines), markup


# --------------------------------------------------------------------------- daily quiz

def _pool(level: str) -> list[tuple[str, str, str]]:
    from services.daily_vocabulary import STARTER
    from services.vocabulary_levels import LEVEL_WORDS
    if level in LEVEL_WORDS:
        return [tuple(line.split("|")[:3]) for line in LEVEL_WORDS[level].splitlines() if line.count("|") >= 2]
    return [(word, translation, example) for word, translation, _, example in STARTER]


async def _vocabulary_question(session, user: User, rng: random.Random) -> dict[str, Any] | None:
    own = [(card.word, card.translation_uz, card.example_en or "") for card in (await session.scalars(
        select(Vocabulary).where(Vocabulary.user_id == user.id, Vocabulary.status != "skipped",
                                 Vocabulary.translation_uz.is_not(None)))).all() if card.translation_uz]
    pool = _pool(user.level or "B1")
    source = own if own else pool
    if not source:
        return None
    word, translation, example = rng.choice(sorted(source))
    distractors = sorted({t for _, t, _ in own + pool if t.strip().lower() != translation.strip().lower()})
    if len(distractors) < 2:
        return None
    options = rng.sample(distractors, min(3, len(distractors))) + [translation]
    rng.shuffle(options)
    explanation = f"<b>{h(word)}</b> — {h(translation)}"
    if example:
        explanation += f"\n💬 <i>{h(example)}</i>"
    return {"kind": "multiple_choice", "source": "vocabulary",
            "prompt": f"«<b>{h(word)}</b>» soʼzining maʼnosi qaysi?", "options": options, "answer": translation,
            "explanation": explanation, "path": "/vocabulary"}


async def _grammar_question(session, user: User, rng: random.Random) -> dict[str, Any] | None:
    from services.grammar_drills import all_drills
    done = set((await session.scalars(select(GrammarProgress.topic_id).where(GrammarProgress.user_id == user.id))).all())
    lessons = (await session.scalars(select(GrammarSharedLesson).order_by(GrammarSharedLesson.topic_id))).all()
    candidates: list[tuple[bool, dict[str, Any]]] = []
    for lesson in lessons:
        try:
            drills = all_drills(lesson.payload)
        except Exception:  # noqa: BLE001 - a malformed cached lesson is skipped
            continue
        for drill in drills:
            if drill.get("kind") == "choose" and drill.get("answer") in (drill.get("options") or []):
                candidates.append((lesson.topic_id in done, drill))
    if not candidates:
        return None
    preferred = [drill for known, drill in candidates if known] or [drill for _, drill in candidates]
    drill = rng.choice(preferred)
    options = list(drill["options"])
    rng.shuffle(options)
    explanation = h(drill.get("explanation_uz") or "")
    return {"kind": "multiple_choice", "source": "grammar",
            "prompt": h(drill.get("prompt_uz") or "Toʼgʼri gapni tanlang:"), "options": options,
            "answer": drill["answer"], "explanation": explanation, "path": "/grammar"}


async def build_question(session, user: User, day: dt.date) -> dict[str, Any] | None:
    rng = random.Random(f"{user.id}:{day.isoformat()}")
    makers = [_vocabulary_question, _grammar_question]
    if day.toordinal() % 2:
        makers.reverse()
    for maker in makers:
        question = await maker(session, user, rng)
        if question:
            return question
    return None


async def todays_quiz(session, user: User, day: dt.date) -> BotQuiz | None:
    quiz = await session.scalar(select(BotQuiz).where(BotQuiz.user_id == user.id, BotQuiz.day == day))
    if quiz is not None:
        return quiz
    payload = await build_question(session, user, day)
    if payload is None:
        return None
    await session.execute(insert(BotQuiz).values(user_id=user.id, day=day, payload=payload).on_conflict_do_nothing())
    await session.commit()
    return await session.scalar(select(BotQuiz).where(BotQuiz.user_id == user.id, BotQuiz.day == day))


def quiz_message(quiz: BotQuiz) -> tuple[str, dict[str, Any]]:
    payload = quiz.payload
    lines = ["🧠 <b>Kunlik savol</b>", "", payload["prompt"], ""]
    lines += [f"<b>{LETTERS[index]})</b> {h(option)}" for index, option in enumerate(payload["options"])]
    lines += ["", f"Toʼgʼri javob uchun <b>+{QUIZ_XP} XP</b> ⚡"]
    buttons = [{"text": LETTERS[index], "callback_data": f"quiz:{quiz.id}:{index}"}
               for index in range(len(payload["options"]))]
    return "\n".join(lines), inline(buttons)


async def send_quiz(bot, session, chat_id: int, user: User) -> None:
    quiz = await todays_quiz(session, user, study_day())
    if quiz is None:
        await bot.send(chat_id, "Bugun savol tayyorlab boʼlmadi 😅 Ilovada mashq qilib turing!",
                       inline([{"text": "📚 Ilovani ochish", "url": f"{bot.site_url}/today"}]))
        return
    if quiz.answered_at is not None:
        await bot.send(chat_id, "✅ Bugungi savolga javob bergansiz. Ertaga yangi savol kutadi! 🌙",
                       inline([{"text": "📚 Ilovada davom etish", "url": f"{bot.site_url}/today"}]))
        return
    text, markup = quiz_message(quiz)
    await bot.send(chat_id, text, markup)


async def answer_quiz(bot, session, query: dict[str, Any], chat_id: int, user: User, quiz_id: int,
                      choice: int) -> None:
    quiz = await session.get(BotQuiz, quiz_id)
    if quiz is None or quiz.user_id != user.id:
        await bot.quietly("answerCallbackQuery", callback_query_id=query.get("id"), text="Bu savol topilmadi.")
        return
    if quiz.answered_at is not None:
        await bot.quietly("answerCallbackQuery", callback_query_id=query.get("id"),
                          text="Bu savolga allaqachon javob bergansiz ✅")
        return
    options = quiz.payload.get("options") or []
    if not 0 <= choice < len(options):
        await bot.quietly("answerCallbackQuery", callback_query_id=query.get("id"))
        return
    correct = check_answer(quiz.payload.get("kind", "multiple_choice"), options[choice], quiz.payload.get("answer"))
    quiz.answered_at, quiz.correct = utcnow(), correct
    credited = False
    if correct:
        credited = await award(session, user.id, "bot_quiz", quiz.day.isoformat(), QUIZ_XP, quiz.day)
    await session.commit()
    await bot.quietly("answerCallbackQuery", callback_query_id=query.get("id"),
                      text="✅ Toʼgʼri!" if correct else "❌ Notoʼgʼri")
    await bot.quietly("editMessageReplyMarkup", chat_id=chat_id,
                      message_id=(query.get("message") or {}).get("message_id"), reply_markup=inline())
    answer = h(quiz.payload.get("answer"))
    if correct:
        head = f"🎉 <b>Toʼgʼri!</b> {'+' + str(QUIZ_XP) + ' XP ilovadagi hisobingizga qoʼshildi ⚡' if credited else ''}"
    else:
        head = f"😅 <b>Bu safar notoʼgʼri.</b> Toʼgʼri javob: <b>{answer}</b>"
    explanation = quiz.payload.get("explanation") or ""
    text = head.rstrip() + (f"\n\n💡 {explanation}" if explanation else "") + "\n\nErtaga yangi savol! Selfi kutadi 🌙"
    await bot.send(chat_id, text, inline([{"text": "📚 Koʼproq mashq qilish",
                                           "url": f"{bot.site_url}{quiz.payload.get('path') or '/today'}"}]))


# --------------------------------------------------------------------------- bot commands and buttons

async def seen(session, telegram_id: int) -> User | None:
    """Any message from a linked learner means the chat works again."""
    user = await session.scalar(select(User).where(User.telegram_id == telegram_id))
    if user is not None:
        row = await session.get(BotProfile, user.id)
        if row is not None and row.blocked_at is not None:
            row.blocked_at = None
            await session.commit()
    return user


async def not_linked(bot, chat_id: int) -> None:
    await bot.send(chat_id, "Bu Telegram hisobiga bogʼlangan akkaunt topilmadi.\nRoʼyxatdan oʼtish uchun /start yozing.")


async def toggle_reminders(bot, session, chat_id: int, user: User | None) -> None:
    if user is None:
        await not_linked(bot, chat_id)
        return
    row = await profile(session, user.id)
    row.reminders_enabled = not row.reminders_enabled
    row.blocked_at = None
    await session.commit()
    if row.reminders_enabled:
        await bot.send(chat_id, "🔔 Eslatmalar <b>yoqildi</b>.\n\nKechqurun oʼqimagan boʼlsangiz Selfi eslatadi, "
                                "yakshanba kuni esa haftalik hisobot yuboradi. Oʼchirish: /eslatma")
    else:
        await bot.send(chat_id, "🔕 Eslatmalar <b>oʼchirildi</b>.\n\nSelfi endi bezovta qilmaydi. "
                                "Qayta yoqish: /eslatma (yoki ilovada Profil sahifasida).")


async def invite(bot, session, chat_id: int, user: User | None) -> None:
    if user is None:
        await not_linked(bot, chat_id)
        return
    summary = await referral_summary(session, user)
    share = ("https://t.me/share/url?url=" + quote(summary["link"], safe="")
             + "&text=" + quote("SelfENG bilan ingliz tili va IELTSga birga tayyorlanamiz! 🚀", safe=""))
    await bot.send(chat_id, "🤝 <b>Doʼstingizni taklif qiling</b>\n\n"
                            f"Doʼstingiz shu havola orqali roʼyxatdan oʼtib, <b>{summary['active_days_needed']} kun</b> "
                            f"oʼqisa — ikkalangiz ham <b>+{summary['reward_xp']} XP</b> olasiz 🎁\n\n"
                            f"🔗 {h(summary['link'])}\n\n"
                            f"👥 Taklif qilinganlar: <b>{summary['invited']}</b> · mukofot olganlar: <b>{summary['rewarded']}</b>",
                   inline([{"text": "📤 Doʼstga yuborish", "url": share}],
                          [{"text": "📋 Havolani nusxalash", "copy_text": {"text": summary["link"]}}]))


async def handle_command(bot, session, command: str, chat_id: int, telegram_id: int) -> bool:
    """Growth commands; False when the command is not one of them."""
    if command not in ("/savol", "/quiz", "/eslatma", "/taklif"):
        return False
    user = await seen(session, telegram_id)
    if command in ("/savol", "/quiz"):
        if user is None:
            await not_linked(bot, chat_id)
        else:
            await send_quiz(bot, session, chat_id, user)
    elif command == "/eslatma":
        await toggle_reminders(bot, session, chat_id, user)
    else:
        await invite(bot, session, chat_id, user)
    return True


async def handle_callback(bot, session, query: dict[str, Any], chat_id: int, telegram_id: int, data: str) -> bool:
    """quiz:new, quiz:<id>:<choice>, remind:off. Answers the callback query itself."""
    if not (data.startswith("quiz:") or data.startswith("remind:")):
        return False
    user = await seen(session, telegram_id)
    if user is None:
        await bot.quietly("answerCallbackQuery", callback_query_id=query.get("id"))
        await not_linked(bot, chat_id)
        return True
    parts = data.split(":")
    if parts[0] == "quiz" and len(parts) == 3 and parts[1].isdigit() and parts[2].isdigit():
        await answer_quiz(bot, session, query, chat_id, user, int(parts[1]), int(parts[2]))
        return True
    await bot.quietly("answerCallbackQuery", callback_query_id=query.get("id"))
    if data == "quiz:new":
        await send_quiz(bot, session, chat_id, user)
    elif data == "remind:off":
        row = await profile(session, user.id)
        if row.reminders_enabled:
            await toggle_reminders(bot, session, chat_id, user)
        else:
            await bot.send(chat_id, "🔕 Eslatmalar allaqachon oʼchirilgan. Qayta yoqish: /eslatma")
    return True


# --------------------------------------------------------------------------- scheduled sends

async def deliver(session, api: Any, row: BotProfile, chat_id: int, text: str,
                  markup: dict[str, Any] | None = None) -> bool:
    try:
        await api.call("sendMessage", chat_id=chat_id, text=text, parse_mode="HTML", reply_markup=markup,
                       link_preview_options={"is_disabled": True})
        return True
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001
        if is_unreachable(exc):
            row.blocked_at = utcnow()
            await session.commit()
            logger.info("Telegram learner %s is unreachable; reminders paused", row.user_id)
        else:
            logger.warning("Telegram send to learner %s failed: %s", row.user_id, safe_error(exc))
        return False


async def linked_learners(session) -> list[User]:
    return list((await session.scalars(select(User).where(User.telegram_id.is_not(None)).order_by(User.id))).all())


async def reminder_due(session, user: User, row: BotProfile, today: dt.date) -> bool:
    if not row.reminders_enabled or row.blocked_at is not None or row.last_reminder_day == today:
        return False
    minutes = await daily_minutes(session, user.id, today - dt.timedelta(days=REMINDER_INACTIVE_DAYS))
    if minutes.get(today):
        return False
    studied = [day for day, value in minutes.items() if value > 0 and day < today]
    if studied:
        return True
    created = _local_day(user.created_at) if user.created_at else today
    if (today - created).days > NEW_ACCOUNT_DAYS:
        return False
    # Never studied: only accounts that were created recently and have no older activity at all.
    return not await active_days(session, user, created)


async def send_reminders(session_factory, api: Any, today: dt.date, site_url: str) -> int:
    sent = 0
    async with session_factory() as session:
        for user in await linked_learners(session):
            row = await profile(session, user.id)
            await session.commit()
            if not await reminder_due(session, user, row, today):
                continue
            streak = await current_streak(session, user, today)
            grammar = await grammar_hint(session, user, today)
            row.last_reminder_day = today  # claimed before sending: a crash may skip one, never repeat it
            await session.commit()
            text, markup = reminder_message(user, streak, site_url, grammar)
            sent += await deliver(session, api, row, user.telegram_id, text, markup)
    return sent


async def send_reports(session_factory, api: Any, today: dt.date, site_url: str) -> int:
    sent, week = 0, week_start(today)
    async with session_factory() as session:
        for user in await linked_learners(session):
            row = await profile(session, user.id)
            await session.commit()
            if not row.reminders_enabled or row.blocked_at is not None or row.last_report_week == week:
                continue
            numbers = await week_numbers(session, user, today)
            if not numbers["recent"] and numbers["xp"] == 0:
                continue
            streak = await current_streak(session, user, today)
            # The report is the day's one message: the evening reminder is skipped for this learner.
            row.last_report_week, row.last_reminder_day = week, today
            await session.commit()
            text, markup = report_message(user, numbers, streak, today, site_url)
            sent += await deliver(session, api, row, user.telegram_id, text, markup)
    return sent


async def notify_referrals(session_factory, api: Any) -> int:
    sent = 0
    async with session_factory() as session:
        for inviter, invitee in await settle_referrals(session):
            amount, days = settings.referral_reward_xp, settings.referral_active_days
            messages = [
                (inviter, f"🎁 Doʼstingiz <b>{h(first_name(invitee))}</b> {days} kun oʼqidi! "
                          f"Sizga <b>+{amount} XP</b> — taklif uchun rahmat 🤝"),
                (invitee, f"🎁 {days} kun oʼqidingiz — siz va sizni taklif qilgan doʼstingiz "
                          f"<b>+{amount} XP</b> oldingiz! Shu ruhda davom eting 🔥"),
            ]
            for user, text in messages:
                if user.telegram_id is None:
                    continue
                row = await profile(session, user.id)
                await session.commit()
                if row.blocked_at is None:
                    sent += await deliver(session, api, row, user.telegram_id, text)
    return sent


async def claim(session, key: str) -> bool:
    result = await session.execute(insert(BotMarker).values(key=key).on_conflict_do_nothing())
    await session.commit()
    return bool(result.rowcount)


async def release(session, key: str) -> None:
    row = await session.get(BotMarker, key)
    if row is not None:
        await session.delete(row)
        await session.commit()


def word_of_day(day: dt.date) -> tuple[str, str, str]:
    pool = _pool("B1") + _pool("B2")
    return pool[day.toordinal() % len(pool)]


async def top_rows(session, week: dt.date, limit: int = 10) -> list[tuple[User, int]]:
    for user_id in (await session.scalars(select(User.id))).all():
        await sync_xp(session, user_id)
    rows = (await session.execute(
        select(XpEvent.user_id, func.sum(XpEvent.amount).label("xp"))
        .where(XpEvent.day >= week, XpEvent.day <= week + dt.timedelta(days=6))
        .group_by(XpEvent.user_id).order_by(func.sum(XpEvent.amount).desc(), XpEvent.user_id).limit(limit))).all()
    result = []
    for user_id, xp in rows:
        user = await session.get(User, user_id)
        if user is not None and int(xp or 0) > 0:
            result.append((user, int(xp)))
    return result


def top_message(rows: list[tuple[User, int]], week: dt.date, site_url: str) -> tuple[str, dict[str, Any]]:
    lines = ["🏆 <b>Haftaning TOP-10 oʼquvchisi</b>", f"<i>{day_range(week, week + dt.timedelta(days=6))}</i>", ""]
    for index, (user, xp) in enumerate(rows):
        mark = MEDALS[index] if index < 3 else f"{index + 1}."
        lines.append(f"{mark} {h(user.name)} — <b>{xp} XP</b>")
    lines += ["", "Yangi hafta boshlandi — sen ham roʼyxatga kir! 💪 Selfi seni kutyapti 🔥"]
    return "\n".join(lines), inline([{"text": "🏆 Haftalik liga", "url": f"{site_url}/league"}])


def word_message(word: str, translation: str, example: str, site_url: str) -> tuple[str, dict[str, Any]]:
    text = (f"📌 <b>Kun soʼzi</b>\n\n🔤 <b>{h(word)}</b>\n🇺🇿 {h(translation)}\n\n"
            + (f"💬 <i>{h(example)}</i>\n\n" if example else "")
            + "Har kuni yangi soʼz — Selfi bilan oʼrganing! 🚀")
    return text, inline([{"text": "📲 SelfENG ilovasida oʼrganish", "url": f"{site_url}/vocabulary"}])


class GrowthScheduler:
    """One loop: every minute, do whatever is due now (Tashkent time) and not yet marked as done."""

    MAX_POST_ATTEMPTS = 3

    def __init__(self, api: Any, session_factory: Callable[[], Any], *, site_url: str | None = None,
                 channel: str | None = None,
                 image_finder: Callable[[str, str], Awaitable[dict[str, Any]]] | None = None):
        self.api = api
        self.session_factory = session_factory
        self.site_url = (site_url or settings.public_site_url).rstrip("/")
        self.channel = channel or settings.telegram_channel
        self.image_finder = image_finder
        self._attempts: dict[str, int] = {}
        self._last_referral_check = 0.0

    async def tick(self, now: dt.datetime | None = None) -> None:
        local = (now or dt.datetime.now(dt.timezone.utc)).astimezone(STUDY_TIMEZONE)
        today, hour = local.date(), local.hour
        jobs: list[Callable[[], Awaitable[Any]]] = []
        word_hour, top_hour, evening = (settings.telegram_channel_word_hour, settings.telegram_channel_top_hour,
                                        settings.telegram_reminder_hour)
        if settings.telegram_channel_word_enabled and word_hour <= hour < word_hour + 4:
            jobs.append(lambda: self.post_word(today))
        if settings.telegram_channel_top_enabled and today.weekday() == 0 and top_hour <= hour < top_hour + 8:
            jobs.append(lambda: self.post_top(today))
        if evening <= hour < evening + 2:
            if settings.telegram_channel_top_enabled and today.weekday() == 6:
                jobs.append(lambda: self.post_reading_top(today))
            if settings.telegram_weekly_report_enabled and today.weekday() == 6:
                jobs.append(lambda: send_reports(self.session_factory, self.api, today, self.site_url))
            if settings.telegram_reminders_enabled:
                jobs.append(lambda: send_reminders(self.session_factory, self.api, today, self.site_url))
        if time.monotonic() - self._last_referral_check >= 3600 or not self._last_referral_check:
            self._last_referral_check = time.monotonic()
            jobs.append(lambda: notify_referrals(self.session_factory, self.api))
        for job in jobs:
            try:
                await job()
            except asyncio.CancelledError:
                raise
            except Exception:  # noqa: BLE001 - one failing job never stops the others
                logger.exception("Telegram growth job failed")

    async def _post(self, key: str, send: Callable[[], Awaitable[Any]]) -> bool:
        if self._attempts.get(key, 0) >= self.MAX_POST_ATTEMPTS:
            return False
        async with self.session_factory() as session:
            if not await claim(session, key):
                return False
            try:
                await send()
                return True
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001
                self._attempts[key] = self._attempts.get(key, 0) + 1
                logger.warning("Telegram channel post %s failed: %s", key, safe_error(exc))
                await release(session, key)  # retried on a later tick, at most MAX_POST_ATTEMPTS times
                return False

    async def post_word(self, today: dt.date) -> bool:
        word, translation, example = word_of_day(today)
        text, markup = word_message(word, translation, example, self.site_url)

        async def send() -> None:
            image = None
            if self.image_finder is not None:
                try:
                    image = (await self.image_finder(word, translation) or {}).get("url")
                except Exception as exc:  # noqa: BLE001 - the post works without a picture
                    logger.info("Word-of-the-day picture failed: %s", type(exc).__name__)
            if image:
                try:
                    await self.api.call("sendPhoto", chat_id=self.channel, photo=image, caption=text,
                                        parse_mode="HTML", reply_markup=markup)
                    return
                except asyncio.CancelledError:
                    raise
                except Exception as exc:  # noqa: BLE001 - Telegram could not fetch the picture
                    logger.info("Word-of-the-day photo rejected, posting text: %s", safe_error(exc))
            await self.api.call("sendMessage", chat_id=self.channel, text=text, parse_mode="HTML",
                                reply_markup=markup, link_preview_options={"is_disabled": True})

        return await self._post(f"word:{today.isoformat()}", send)

    async def post_top(self, today: dt.date) -> bool:
        week = week_start(today) - dt.timedelta(days=7)
        async with self.session_factory() as session:
            rows = await top_rows(session, week)
        if not rows:
            return False
        text, markup = top_message(rows, week, self.site_url)

        async def send() -> None:
            await self.api.call("sendMessage", chat_id=self.channel, text=text, parse_mode="HTML",
                                reply_markup=markup, link_preview_options={"is_disabled": True})

        return await self._post(f"top:{week.isoformat()}", send)

    async def post_reading_top(self, today: dt.date) -> bool:
        """Sunday evening: the week's Reading championship top 10 (services/reading_weekly.py)."""
        from services import reading_weekly  # imported here: it reuses this module's message helpers
        test = reading_weekly.week_test(today)
        if test is None:
            return False
        async with self.session_factory() as session:
            rows = await reading_weekly.standings(session, test["id"], today)
        if not rows:
            return False
        text, markup = reading_weekly.channel_message(rows, test, today, self.site_url)

        async def send() -> None:
            await self.api.call("sendMessage", chat_id=self.channel, text=text, parse_mode="HTML",
                                reply_markup=markup, link_preview_options={"is_disabled": True})

        return await self._post(f"reading-top:{reading_weekly.week_label(today)}", send)

    async def run(self, interval: float = 60.0) -> None:
        while True:
            try:
                await self.tick()
            except asyncio.CancelledError:
                raise
            except Exception:  # noqa: BLE001
                logger.exception("Telegram growth tick failed")
            await asyncio.sleep(interval)
