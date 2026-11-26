"""@selfengapp growth: reminders, weekly report, daily quiz, referrals and channel posts (fake Telegram API only)."""
import asyncio
import datetime as dt

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from config import settings
from database import Base
from models import BotMarker, BotProfile, BotQuiz, DailyVocabulary, GrammarMastery, GrammarProgress, User, Vocabulary, XpEvent
from services import bot_growth as growth
from services import telegram_bot as tb
from services.study_clock import STUDY_TIMEZONE, study_day
from tests.test_auth import clients, register
from tests.test_telegram_bot import FakeApi, button, fast_hash, message, sign_up

TG = 7770001
TODAY = study_day()


def evening(day=TODAY, hour=19):
    return dt.datetime.combine(day, dt.time(hour, 30), STUDY_TIMEZONE)


def last_weekday(weekday):
    return TODAY - dt.timedelta(days=(TODAY.weekday() - weekday) % 7)


class BlockingApi(FakeApi):
    def __init__(self, blocked=()):
        super().__init__()
        self.blocked = set(blocked)

    async def call(self, method, **params):
        if method == "sendMessage" and params.get("chat_id") in self.blocked:
            self.calls.append((method, params))
            raise tb.TelegramError(method, "Forbidden: bot was blocked by the user", 403)
        return await super().call(method, **params)


def run(scenario, api=None):
    async def main():
        engine = create_async_engine("sqlite+aiosqlite:///:memory:")
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        factory = async_sessionmaker(engine, expire_on_commit=False)
        bot = tb.SignupBot(api or FakeApi(), factory, channel="@IELTSwithSelf", site_url="https://selfeng.test",
                           admin_ids=set(), hash_password=fast_hash,
                           status_text=lambda: asyncio.sleep(0, result="STATUS"))
        try:
            await scenario(bot, factory)
        finally:
            await engine.dispose()
    asyncio.run(main())


async def learner(factory, name="Doniyor", telegram_id=TG, days_ago=30, onboarded=True, level="B1"):
    async with factory() as session:
        user = User(name=name, telegram_id=telegram_id, level=level,
                    created_at=dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) - dt.timedelta(days=days_ago),
                    onboarding_completed_at=dt.datetime(2026, 1, 1) if onboarded else None)
        session.add(user)
        await session.commit()
        return user


async def study(factory, user_id, *days):
    async with factory() as session:
        for index, day in enumerate(days):
            card = Vocabulary(user_id=user_id, word=f"word{day.toordinal()}{index}", translation_uz=f"tarjima {index}",
                              example_en="An example.", due_at=day)
            session.add(card)
            await session.flush()
            session.add(DailyVocabulary(user_id=user_id, card_id=card.id, day=day, completed=True))
        await session.commit()


def scheduler(api, factory):
    return growth.GrowthScheduler(api, factory, site_url="https://selfeng.test", channel="@IELTSwithSelf")


def quiet(monkeypatch, **flags):
    defaults = dict(telegram_reminders_enabled=True, telegram_weekly_report_enabled=True, telegram_reminder_hour=19,
                    telegram_channel_word_enabled=False, telegram_channel_top_enabled=False,
                    telegram_channel_word_hour=8, telegram_channel_top_hour=10)
    for key, value in {**defaults, **flags}.items():
        monkeypatch.setattr(settings, key, value)


# --------------------------------------------------------------------------- reminders

def test_evening_reminder_goes_once_to_a_learner_who_has_not_studied_today(monkeypatch):
    quiet(monkeypatch)
    api = FakeApi()

    async def scenario(bot, factory):
        streaker = await learner(factory)
        await study(factory, streaker.id, TODAY - dt.timedelta(days=2), TODAY - dt.timedelta(days=1))
        done = await learner(factory, "Studied", TG + 1)
        await study(factory, done.id, TODAY)
        gone = await learner(factory, "Gone", TG + 2)
        await study(factory, gone.id, TODAY - dt.timedelta(days=10))
        await learner(factory, "Never", TG + 3, days_ago=20)          # old account that never studied
        fresh = await learner(factory, "Fresh", TG + 4, days_ago=1, onboarded=False)
        async with factory() as session:
            session.add(User(name="NoTelegram"))
            await session.commit()

        await scheduler(api, factory).tick(evening(hour=18))          # too early
        assert api.sent() == []
        await scheduler(api, factory).tick(evening())
        sent = {params["chat_id"]: params for params in api.sent()}
        assert set(sent) == {TG, TG + 4}
        text = sent[TG]["text"]
        assert "Selfi seni kutyapti" in text and "2 kun" in text and "🔥" in text
        rows = sent[TG]["reply_markup"]["inline_keyboard"]
        assert rows[0][0]["url"] == "https://selfeng.test/today"
        assert {"text": "🧠 Kunlik savol", "callback_data": "quiz:new"} in rows[1]
        assert "Daraja testini" in sent[TG + 4]["text"]
        # Same evening, another tick or a restarted scheduler: nothing more.
        await scheduler(api, factory).tick(evening(hour=20))
        assert len(api.sent()) == 2
        async with factory() as session:
            assert (await session.get(BotProfile, streaker.id)).last_reminder_day == TODAY
        _ = fresh
    run(scenario, api)


def test_evening_reminder_points_to_a_faded_grammar_topic(monkeypatch):
    quiet(monkeypatch)
    api = FakeApi()

    async def scenario(bot, factory):
        user = await learner(factory)
        await study(factory, user.id, TODAY - dt.timedelta(days=1))
        async with factory() as session:
            session.add_all([
                GrammarProgress(user_id=user.id, topic_id="a1-be", best_score=90, completed_at=dt.datetime(2026, 9, 1)),
                GrammarMastery(user_id=user.id, topic_id="a1-be", crowns=2, practiced_on=TODAY - dt.timedelta(days=30)),
            ])
            await session.commit()
        await scheduler(api, factory).tick(evening())
        [params] = api.sent()
        assert "👑" in params["text"] and "30 kundan beri takrorlanmadi" in params["text"]
        rows = params["reply_markup"]["inline_keyboard"]
        assert rows[2][0] == {"text": "👑 Tojni tiklash", "url": "https://selfeng.test/grammar/story/a1-be"}
        assert rows[-1][0]["callback_data"] == "remind:off"
    run(scenario, api)


def test_reminder_without_grammar_news_keeps_its_three_rows():
    text, markup = growth.reminder_message(User(name="Ali", onboarding_completed_at=dt.datetime(2026, 1, 1)), 3,
                                           "https://selfeng.test")
    assert len(markup["inline_keyboard"]) == 3 and "🔄" not in text
    text, markup = growth.reminder_message(
        User(name="Ali", onboarding_completed_at=dt.datetime(2026, 1, 1)), 3, "https://selfeng.test",
        {"key": "grammar_review", "reason": "4 ta grammatika xatosini takrorlash vaqti keldi", "path": "/grammar/review"})
    assert "🔄 4 ta grammatika xatosini" in text
    assert markup["inline_keyboard"][2][0]["url"] == "https://selfeng.test/grammar/review"


def test_sunday_report_mentions_grammar_practice_only_when_there_was_some():
    assert growth.grammar_lines(None) == [] and growth.grammar_lines({"sessions": 0, "crowns": 0, "accuracy": None}) == []
    [line] = growth.grammar_lines({"sessions": 4, "crowns": 2, "accuracy": 88})
    assert "<b>4</b>" in line and "88%" in line and "👑 <b>+2</b>" in line


def test_reminders_respect_eslatma_and_the_profile_switch(monkeypatch, tmp_path):
    quiet(monkeypatch)
    api = FakeApi()

    async def scenario(bot, factory):
        user = await learner(factory)
        await study(factory, user.id, TODAY - dt.timedelta(days=1))
        await bot.handle(message("/eslatma", user_id=TG))
        assert "oʼchirildi" in api.last_text()
        await scheduler(api, factory).tick(evening())
        assert all("kutyapti" not in params["text"] for params in api.sent())
        await bot.handle(message("/eslatma", user_id=TG))
        assert "yoqildi" in api.last_text()
        await scheduler(api, factory).tick(evening())
        assert "Selfi seni kutyapti" in api.last_text()
        # The reminder's own button turns them off too.
        await bot.handle(button("remind:off", user_id=TG))
        assert "oʼchirildi" in api.last_text()
        async with factory() as session:
            assert (await session.get(BotProfile, user.id)).reminders_enabled is False
    run(scenario, api)


def test_blocked_bot_marks_the_learner_unreachable_until_they_write_again(monkeypatch):
    quiet(monkeypatch)
    api = BlockingApi(blocked={TG})

    async def scenario(bot, factory):
        user = await learner(factory)
        await study(factory, user.id, TODAY - dt.timedelta(days=2))
        await scheduler(api, factory).tick(evening())
        async with factory() as session:
            assert (await session.get(BotProfile, user.id)).blocked_at is not None
        attempts = len(api.calls)
        # Next evening: no attempt at all.
        tomorrow = TODAY + dt.timedelta(days=1)
        await scheduler(api, factory).tick(evening(tomorrow))
        assert len([c for c in api.calls[attempts:] if c[1].get("chat_id") == TG]) == 0
        api.blocked.clear()
        await bot.handle(message("/taklif", user_id=TG))
        async with factory() as session:
            assert (await session.get(BotProfile, user.id)).blocked_at is None
    run(scenario, api)


def test_profile_api_toggles_bot_reminders_and_shows_the_referral_card(tmp_path):
    async def go():
        async with clients(tmp_path) as (a, _b, factory):
            assert (await a.get("/api/bot/me")).status_code == 401
            await register(a)
            me = (await a.get("/api/bot/me")).json()
            assert me["telegram_linked"] is False and me["reminders_enabled"] is True
            referral = me["referral"]
            assert referral["link"] == f"https://t.me/{settings.telegram_bot_username}?start=ref_{referral['code']}"
            assert referral["invited"] == 0 and referral["reward_xp"] == settings.referral_reward_xp
            off = await a.post("/api/bot/reminders", json={"enabled": False})
            assert off.status_code == 200 and off.json()["reminders_enabled"] is False
            assert (await a.get("/api/bot/me")).json()["referral"]["code"] == referral["code"]
    asyncio.run(go())


# --------------------------------------------------------------------------- weekly report

def test_sunday_report_replaces_the_reminder_and_goes_once_a_week(monkeypatch):
    quiet(monkeypatch)
    api = FakeApi()
    sunday = last_weekday(6)
    monday = sunday - dt.timedelta(days=6)

    async def scenario(bot, factory):
        user = await learner(factory)
        await study(factory, user.id, monday, monday, monday + dt.timedelta(days=1))
        idle = await learner(factory, "Idle", TG + 1)
        await study(factory, idle.id, sunday - dt.timedelta(days=40))
        await scheduler(api, factory).tick(evening(sunday))
        assert [params["chat_id"] for params in api.sent()] == [TG]
        report = api.last_text()
        assert "haftalik hisobot" in report and "Yangi soʼzlar: <b>3</b>" in report
        assert "XP: <b>" in report and "Eng zaif joy" in report
        assert api.sent()[-1]["reply_markup"]["inline_keyboard"][0][0]["url"].startswith("https://selfeng.test/")
        await scheduler(api, factory).tick(evening(sunday, 20))
        assert len(api.sent()) == 1
    run(scenario, api)


# --------------------------------------------------------------------------- daily quiz

def test_daily_quiz_keeps_the_key_on_the_server_and_credits_xp_once():
    api = FakeApi()

    async def scenario(bot, factory):
        user = await learner(factory)
        await bot.handle(message("/savol", user_id=TG))
        question = api.sent()[-1]
        assert "Kunlik savol" in question["text"]
        async with factory() as session:
            quiz = await session.scalar(select(BotQuiz).where(BotQuiz.user_id == user.id))
        answer = quiz.payload["answer"]
        buttons = question["reply_markup"]["inline_keyboard"][0]
        assert all(answer not in b["callback_data"] for b in buttons)
        right = quiz.payload["options"].index(answer)
        wrong = (right + 1) % len(quiz.payload["options"])
        # Somebody else's button press is ignored.
        await bot.handle(button(f"quiz:{quiz.id}:{right}", user_id=TG + 9))
        await bot.handle(button(f"quiz:{quiz.id}:{right}", user_id=TG))
        assert "Toʼgʼri" in api.last_text() and f"+{growth.QUIZ_XP} XP" in api.last_text()
        await bot.handle(button(f"quiz:{quiz.id}:{wrong}", user_id=TG))
        alert = [p for m, p in api.calls if m == "answerCallbackQuery"][-1]
        assert "allaqachon" in alert["text"]
        await bot.handle(message("/savol", user_id=TG))
        assert "javob bergansiz" in api.last_text()
        async with factory() as session:
            events = (await session.scalars(select(XpEvent).where(XpEvent.user_id == user.id))).all()
            assert [(e.source, e.amount) for e in events] == [("bot_quiz", growth.QUIZ_XP)]
            assert (await session.get(BotQuiz, quiz.id)).correct is True
    run(scenario, api)


def test_wrong_quiz_answer_shows_the_right_one_without_xp():
    api = FakeApi()

    async def scenario(bot, factory):
        user = await learner(factory)
        await bot.handle(button("quiz:new", user_id=TG))
        async with factory() as session:
            quiz = await session.scalar(select(BotQuiz).where(BotQuiz.user_id == user.id))
        wrong = (quiz.payload["options"].index(quiz.payload["answer"]) + 1) % len(quiz.payload["options"])
        await bot.handle(button(f"quiz:{quiz.id}:{wrong}", user_id=TG))
        assert "notoʼgʼri" in api.last_text() and quiz.payload["answer"] in api.last_text()
        async with factory() as session:
            assert await session.scalar(select(func.count(XpEvent.id))) == 0
    run(scenario, api)


def test_quiz_needs_a_linked_account():
    api = FakeApi()

    async def scenario(bot, factory):
        await bot.handle(message("/savol", user_id=TG))
        assert "akkaunt topilmadi" in api.last_text()
    run(scenario, api)


# --------------------------------------------------------------------------- referrals

def test_referral_link_survives_sign_up_and_rewards_both_after_seven_days(monkeypatch):
    quiet(monkeypatch)
    api = FakeApi()

    async def scenario(bot, factory):
        inviter = await learner(factory, "Inviter", TG + 50)
        await bot.handle(message("/taklif", user_id=TG + 50))
        invite = api.sent()[-1]
        async with factory() as session:
            code = (await session.get(BotProfile, inviter.id)).referral_code
        assert f"start=ref_{code}" in invite["text"]
        assert any("copy_text" in b for row in invite["reply_markup"]["inline_keyboard"] for b in row)

        # The new learner opens the personal link; the code is kept through the whole sign-up.
        from tests.test_telegram_bot import ME
        await bot.handle(message(f"/start ref_{code}"))
        await sign_up(bot)
        async with factory() as session:
            invitee = await session.scalar(select(User).where(User.telegram_id == ME))
            assert (await session.get(BotProfile, invitee.id)).referred_by == inviter.id
            invitee.created_at = invitee.created_at - dt.timedelta(days=10)
            await session.commit()

        await study(factory, invitee.id, *[TODAY - dt.timedelta(days=d) for d in range(1, 7)])
        async with factory() as session:
            assert await growth.settle_referrals(session) == []   # six days are not enough
        await study(factory, invitee.id, TODAY)
        before = len(api.sent())
        assert await growth.notify_referrals(factory, api) == 2
        texts = [p["text"] for p in api.sent()[before:]]
        assert any("Inviter" not in t and "+100 XP" in t for t in texts)
        assert await growth.notify_referrals(factory, api) == 0
        async with factory() as session:
            assert await growth.settle_referrals(session) == []
            rewards = (await session.execute(select(XpEvent.user_id, XpEvent.amount)
                                             .where(XpEvent.source == "referral"))).all()
            assert sorted(rewards) == sorted([(inviter.id, 100), (invitee.id, 100)])
            summary = await growth.referral_summary(session, await session.get(User, inviter.id))
            assert summary["invited"] == 1 and summary["rewarded"] == 1
    run(scenario, api)


def test_referral_codes_are_validated_and_self_invites_ignored():
    assert growth.parse_referral("/start ref_abcd2345") == "abcd2345"
    assert growth.parse_referral("/start") is None
    assert growth.parse_referral("/start ref_<script>") is None
    assert growth.parse_referral("/start promo") is None

    async def scenario(bot, factory):
        user = await learner(factory)
        async with factory() as session:
            row = await growth.profile(session, user.id)
            await session.commit()
            assert await growth.attach_referral(session, user.id, row.referral_code) is False
            assert await growth.attach_referral(session, user.id, "nosuchcode") is False
    run(scenario)


def test_start_for_an_existing_account_ignores_the_referral():
    api = FakeApi()

    async def scenario(bot, factory):
        inviter = await learner(factory, "Inviter", TG + 50)
        user = await learner(factory)
        async with factory() as session:
            code = (await growth.profile(session, inviter.id)).referral_code
            await session.commit()
        await bot.handle(message(f"/start ref_{code}", user_id=TG))
        assert "allaqachon roʼyxatdan oʼtgansiz" in api.last_text()
        async with factory() as session:
            row = await session.get(BotProfile, user.id)
            assert row is None or row.referred_by is None
    run(scenario, api)


# --------------------------------------------------------------------------- channel posts

def test_channel_posts_are_off_by_default(monkeypatch):
    quiet(monkeypatch)
    api = FakeApi()

    async def scenario(bot, factory):
        monday = last_weekday(0)
        await scheduler(api, factory).tick(evening(monday, 8))
        await scheduler(api, factory).tick(evening(monday, 10))
        assert not [p for m, p in api.calls if p.get("chat_id") == "@IELTSwithSelf"]
    run(scenario, api)
    assert type(settings).model_fields["telegram_channel_word_enabled"].default is False
    assert type(settings).model_fields["telegram_channel_top_enabled"].default is False


def test_word_of_the_day_posts_once_with_a_picture(monkeypatch):
    quiet(monkeypatch, telegram_channel_word_enabled=True)
    api = FakeApi()

    async def finder(word, meaning):
        return {"url": f"https://img.test/{word}.jpg"}

    async def scenario(bot, factory):
        first = growth.GrowthScheduler(api, factory, site_url="https://selfeng.test", channel="@IELTSwithSelf",
                                       image_finder=finder)
        await first.tick(evening(TODAY, 8))
        await first.tick(evening(TODAY, 9))
        restarted = growth.GrowthScheduler(api, factory, site_url="https://selfeng.test", channel="@IELTSwithSelf",
                                           image_finder=finder)
        await restarted.tick(evening(TODAY, 10))
        photos = [p for m, p in api.calls if m == "sendPhoto"]
        assert len(photos) == 1
        word, translation, _ = growth.word_of_day(TODAY)
        assert photos[0]["chat_id"] == "@IELTSwithSelf" and photos[0]["photo"].endswith(f"{word}.jpg")
        assert "Kun soʼzi" in photos[0]["caption"] and word in photos[0]["caption"]
        assert photos[0]["reply_markup"]["inline_keyboard"][0][0]["url"] == "https://selfeng.test/vocabulary"
        async with factory() as session:
            assert await session.get(BotMarker, f"word:{TODAY.isoformat()}") is not None
    run(scenario, api)


def test_failed_word_post_is_retried_a_few_times_only(monkeypatch):
    quiet(monkeypatch, telegram_channel_word_enabled=True)

    class Down(FakeApi):
        async def call(self, method, **params):
            self.calls.append((method, params))
            raise tb.TelegramError(method, "Bad Request: chat not found", 400)

    api = Down()

    async def scenario(bot, factory):
        job = scheduler(api, factory)
        for _ in range(5):
            await job.tick(evening(TODAY, 8))
        assert len([m for m, _ in api.calls if m == "sendMessage"]) == growth.GrowthScheduler.MAX_POST_ATTEMPTS
    run(scenario, api)


def test_monday_top_ten_lists_last_week_once(monkeypatch):
    quiet(monkeypatch, telegram_channel_top_enabled=True)
    api = FakeApi()
    monday = last_weekday(0)
    last_week = monday - dt.timedelta(days=7)

    async def scenario(bot, factory):
        users = [await learner(factory, f"Learner{i}", TG + i) for i in range(12)]
        async with factory() as session:
            from services.xp import award
            for index, user in enumerate(users):
                await award(session, user.id, "game", "last", 10 * (index + 1), last_week + dt.timedelta(days=2))
            await award(session, users[0].id, "game", "this", 999, monday)
            await session.commit()
        await scheduler(api, factory).tick(evening(monday, 10))
        await scheduler(api, factory).tick(evening(monday, 11))
        posts = [p for m, p in api.calls if m == "sendMessage" and p["chat_id"] == "@IELTSwithSelf"]
        assert len(posts) == 1
        text = posts[0]["text"]
        assert "TOP-10" in text and text.index("Learner11") < text.index("Learner10")
        assert "🥇 Learner11 — <b>120 XP</b>" in text and "Learner1 —" not in text and "999" not in text
        assert posts[0]["reply_markup"]["inline_keyboard"][0][0]["url"] == "https://selfeng.test/league"
    run(scenario, api)


# --------------------------------------------------------------------------- rate limit

def test_throttled_api_spaces_sends_and_retries_after_429():
    slept = []
    clock = [100.0]

    async def sleep(seconds):
        slept.append(round(seconds, 3))
        clock[0] += seconds

    class Flaky(FakeApi):
        def __init__(self):
            super().__init__()
            self.fail = True

        async def call(self, method, **params):
            if method == "sendMessage" and params.get("text") == "busy" and self.fail:
                self.fail = False
                raise tb.TelegramError(method, "Too Many Requests", 429, retry_after=3)
            return await super().call(method, **params)

    async def go():
        api = growth.ThrottledApi(Flaky(), per_second=20, sleep=sleep, clock=lambda: clock[0])
        for _ in range(3):
            await api.call("sendMessage", chat_id=1, text="hi")
        assert slept == [0.05, 0.05]
        await api.call("getUpdates", timeout=50)
        assert slept == [0.05, 0.05]
        await api.call("sendMessage", chat_id=1, text="busy")
        assert 3 in slept and len([m for m, _ in api.api.calls if m == "sendMessage"]) == 4
    asyncio.run(go())


def test_safe_error_never_echoes_urls():
    assert growth.safe_error(tb.TelegramError("sendMessage", "Forbidden", 403)) == "sendMessage: Forbidden"
    assert growth.safe_error(RuntimeError("https://api.telegram.org/bot123:SECRET/sendMessage")) == "RuntimeError"
