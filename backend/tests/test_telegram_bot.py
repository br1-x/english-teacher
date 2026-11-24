"""@selfengapp Telegram bot: sign-up flow, /reset and the hidden admin /status."""
import asyncio
import json

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from database import Base
from models import AuthSession, SkillStat, TelegramSignup, User
from routers.auth import verify_password
from services import telegram_bot as tb

ME = 5550001
PHONE = "998901234567"


class FakeApi:
    def __init__(self, member_status="member", member_error=None):
        self.calls = []
        self.member_status, self.member_error = member_status, member_error

    async def call(self, method, **params):
        self.calls.append((method, params))
        if method == "getChatMember":
            if self.member_error:
                raise tb.TelegramError(method, self.member_error, 400)
            return {"status": self.member_status}
        return {"message_id": len(self.calls)}

    def sent(self):
        return [params for method, params in self.calls if method == "sendMessage"]

    def last_text(self):
        return self.sent()[-1]["text"]

    def methods(self):
        return [method for method, _ in self.calls]


def fast_hash(password):
    return "test$" + password


def run(scenario, api=None, admins=None, status=None):
    async def main():
        engine = create_async_engine("sqlite+aiosqlite:///:memory:")
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        factory = async_sessionmaker(engine, expire_on_commit=False)
        bot = tb.SignupBot(api or FakeApi(), factory, channel="@IELTSwithSelf", site_url="https://selfeng.test",
                           admin_ids=admins or set(), hash_password=fast_hash,
                           status_text=status or (lambda: asyncio.sleep(0, result="STATUS")))
        try:
            await scenario(bot, factory)
        finally:
            await engine.dispose()
    asyncio.run(main())


def message(text=None, user_id=ME, chat_type="private", **extra):
    body = {"message_id": 77, "date": 2_000_000_000, "chat": {"id": user_id, "type": chat_type},
            "from": {"id": user_id, "first_name": "Doniyor", "is_bot": False}}
    if text is not None:
        body["text"] = text
    body.update(extra)
    return {"message": body}


def contact(phone=PHONE, owner=ME):
    return message(contact={"phone_number": phone, "user_id": owner})


def button(data, user_id=ME):
    return {"callback_query": {"id": "cb", "data": data, "from": {"id": user_id},
                               "message": {"message_id": 5, "chat": {"id": user_id, "type": "private"}}}}


async def sign_up(bot, password="sir-parol-2026"):
    for update in (message("/start"), button("sub:check"), contact(), message("Doniyor"),
                   message("doniyor_uz"), message(password)):
        await bot.handle(update)


def test_full_sign_up_creates_the_account_and_shows_login_and_spoilered_password():
    api = FakeApi()

    async def scenario(bot, factory):
        await sign_up(bot)
        async with factory() as session:
            user = await session.scalar(select(User).where(User.username == "doniyor_uz"))
            assert user.name == "Doniyor" and user.telegram_id == ME and user.phone == "+998901234567"
            assert user.password_hash == "test$sir-parol-2026"
            assert await session.scalar(select(func.count(SkillStat.id)).where(SkillStat.user_id == user.id)) > 0
            assert await session.get(TelegramSignup, ME) is None
        final = api.sent()[-1]
        assert "<code>doniyor_uz</code>" in final["text"]
        assert "<tg-spoiler><code>sir-parol-2026</code></tg-spoiler>" in final["text"]
        assert "xavfsiz joyda saqlang" in final["text"] and "daraja testini" in final["text"]
        buttons = [b for row in final["reply_markup"]["inline_keyboard"] for b in row]
        assert {"text": "📋 Login", "copy_text": {"text": "doniyor_uz"}} in buttons
        assert {"text": "📋 Parol", "copy_text": {"text": "sir-parol-2026"}} in buttons
        assert any(b.get("url") == "https://selfeng.test/login" for b in buttons)
        # The password message itself was deleted.
        assert ("deleteMessage", {"chat_id": ME, "message_id": 77}) in api.calls
    run(scenario, api)


def test_phone_button_asks_for_contact_and_only_after_subscription():
    api = FakeApi(member_status="left")

    async def scenario(bot, factory):
        await bot.handle(message("/start"))
        start = api.sent()[-1]
        rows = start["reply_markup"]["inline_keyboard"]
        assert rows[0][0]["url"] == "https://t.me/IELTSwithSelf" and rows[1][0]["callback_data"] == "sub:check"
        await bot.handle(button("sub:check"))
        alert = [p for m, p in api.calls if m == "answerCallbackQuery"][-1]
        assert alert["show_alert"] and "obuna boʼlmagansiz" in alert["text"]
        async with factory() as session:
            assert (await session.get(TelegramSignup, ME)).step == "subscribe"
        api.member_status = "member"
        await bot.handle(button("sub:check"))
        keyboard = api.sent()[-1]["reply_markup"]["keyboard"]
        assert keyboard[0][0]["request_contact"] is True
    run(scenario, api)


def test_inaccessible_channel_does_not_let_anyone_through():
    api = FakeApi(member_error="Bad Request: member list is inaccessible")

    async def scenario(bot, factory):
        await bot.handle(message("/start"))
        await bot.handle(button("sub:check"))
        alert = [p for m, p in api.calls if m == "answerCallbackQuery"][-1]
        assert alert["show_alert"] and "tekshirib boʼlmadi" in alert["text"]
        async with factory() as session:
            assert (await session.get(TelegramSignup, ME)).step == "subscribe"
    run(scenario, api)


def test_only_own_uzbek_phone_is_accepted():
    api = FakeApi()

    async def scenario(bot, factory):
        await bot.handle(message("/start"))
        await bot.handle(button("sub:check"))
        await bot.handle(message("+998901234567"))
        assert "tugmasini bosing" in api.last_text()
        await bot.handle(contact(owner=ME + 1))
        assert "sizning raqamingiz emas" in api.last_text()
        await bot.handle(contact(phone="+79161234567"))
        assert "+998" in api.last_text()
        async with factory() as session:
            assert (await session.get(TelegramSignup, ME)).step == "phone"
        await bot.handle(contact(phone="+998 90 123-45-67"))
        async with factory() as session:
            row = await session.get(TelegramSignup, ME)
            assert row.step == "name" and row.data["phone"] == "+998901234567"
    run(scenario, api)


def test_login_and_password_are_validated():
    api = FakeApi()

    async def scenario(bot, factory):
        async with factory() as session:
            session.add(User(name="Taken", username="band_login"))
            await session.commit()
        for update in (message("/start"), button("sub:check"), contact(), message("Doniyor")):
            await bot.handle(update)
        await bot.handle(message("ab"))
        assert "3 tadan 32" in api.last_text()
        await bot.handle(message("salom dunyo"))
        assert "lotin harflari" in api.last_text()
        await bot.handle(message("Band_Login"))
        assert "band" in api.last_text()
        suggestion = api.sent()[-1]["reply_markup"]["inline_keyboard"][0][0]["callback_data"]
        assert suggestion.startswith("login:doniyor")
        await bot.handle(button(suggestion))
        async with factory() as session:
            row = await session.get(TelegramSignup, ME)
            assert row.step == "password" and row.data["login"] == suggestion.split(":", 1)[1]
        await bot.handle(message("qisqa"))
        assert "kamida 10" in api.last_text()
        await bot.handle(message("ikki soz parol"))
        assert "boʼsh joy" in api.last_text()
        async with factory() as session:
            assert await session.scalar(select(func.count(User.id))) == 1
    run(scenario, api)


def test_phone_already_used_and_existing_account_on_start():
    api = FakeApi()

    async def scenario(bot, factory):
        async with factory() as session:
            session.add(User(name="Old", username="old_user", phone="+998901234567"))
            await session.commit()
        for update in (message("/start"), button("sub:check"), contact()):
            await bot.handle(update)
        assert "allaqachon ochilgan" in api.last_text()
        async with factory() as session:
            (await session.scalar(select(User))).telegram_id = ME
            await session.commit()
        await bot.handle(message("/start"))
        assert "allaqachon roʼyxatdan oʼtgansiz" in api.last_text() and "<code>old_user</code>" in api.last_text()
    run(scenario, api)


def test_reset_password_revokes_sessions_and_reset_login_changes_it():
    api = FakeApi()

    async def scenario(bot, factory):
        await sign_up(bot)
        async with factory() as session:
            user = await session.scalar(select(User))
            session.add(AuthSession(token_hash="x" * 64, user_id=user.id,
                                    expires_at=__import__("datetime").datetime(2099, 1, 1)))
            await session.commit()
        await bot.handle(message("/reset"))
        keyboard = api.sent()[-1]["reply_markup"]["inline_keyboard"]
        assert [b["callback_data"] for b in keyboard[0]] == ["reset:login", "reset:password"]
        await bot.handle(button("reset:password"))
        await bot.handle(message("yangi-parol-77"))
        assert "<tg-spoiler><code>yangi-parol-77</code></tg-spoiler>" in api.last_text()
        async with factory() as session:
            user = await session.scalar(select(User))
            assert user.password_hash == "test$yangi-parol-77"
            assert await session.scalar(select(func.count()).select_from(AuthSession)) == 0
        await bot.handle(message("/reset"))
        await bot.handle(button("reset:login"))
        await bot.handle(message("Yangi_Login"))
        assert "<code>yangi_login</code>" in api.last_text()
        async with factory() as session:
            assert (await session.scalar(select(User))).username == "yangi_login"
    run(scenario, api)


def test_reset_without_linked_account():
    api = FakeApi()

    async def scenario(bot, factory):
        await bot.handle(message("/reset"))
        assert "topilmadi" in api.last_text()
    run(scenario, api)


def test_status_is_hidden_and_admin_only():
    api = FakeApi()

    async def scenario(bot, factory):
        await bot.setup()
        commands = [c["command"] for m, p in api.calls if m == "setMyCommands" for c in p["commands"]]
        assert commands == ["start", "reset", "savol", "taklif", "eslatma"] and "status" not in commands
        await bot.handle(message("/status", user_id=111))
        assert "STATUS" not in api.last_text()
        await bot.handle(message("/status", user_id=999))
        assert api.last_text() == "STATUS"
        # In the admin group chat it works too; strangers in groups get nothing.
        before = len(api.sent())
        await bot.handle({"message": {"message_id": 1, "date": 2_000_000_000, "text": "/status",
                                      "chat": {"id": -100, "type": "group"}, "from": {"id": 222}}})
        assert len(api.sent()) == before
    run(scenario, api, admins={999})


def test_real_password_hash_is_used_by_default():
    bot = tb.SignupBot(FakeApi(), lambda: None)
    assert verify_password("sir-parol-2026", bot.hash_password("sir-parol-2026"))


def test_validators():
    assert tb.normalize_phone("+998 (90) 123-45-67") == "+998901234567"
    assert tb.normalize_phone("998901234567") == "+998901234567"
    assert tb.normalize_phone("+7 916 123 45 67") is None and tb.normalize_phone("90 123 45 67") is None
    assert tb.clean_name("  Doniyor   Aliyev ") == "Doniyor Aliyev"
    assert tb.clean_name("Oʼtkir") == "Oʼtkir" and tb.clean_name("x") is None and tb.clean_name("123") is None
    assert tb.login_base("Дониёр") == "doniyor" and tb.login_base("A") == "learner"
    assert tb.login_problem("admin") and tb.login_problem("ok_login_1") is None
    assert json.dumps(tb.CONTACT_KEYBOARD)


def test_web_registration_can_be_closed(monkeypatch):
    import pytest
    from fastapi import HTTPException

    from config import settings
    from routers import auth

    monkeypatch.setattr(settings, "web_registration", False)
    body = auth.Registration(name="A", username="someone", password="long-enough-pass")
    with pytest.raises(HTTPException) as error:
        asyncio.run(auth.register(body, None, None, None))
    assert error.value.status_code == 403 and "@selfengapp" in error.value.detail


def test_status_stt_line_reports_provider_counters_and_errors(monkeypatch):
    from services import stt
    monkeypatch.setattr(stt, "status", lambda: {
        "provider": "groq", "model": "whisper-large-v3-turbo", "groq_configured": True,
        "groq_cooldown_seconds": 42, "last_backend": "local", "groq_ok": 7, "groq_failed": 2,
        "fallbacks": 3, "last_error": "HTTP 429 <rate limit> " + "x" * 200}, raising=False)
    line = tb.stt_status_line()
    assert line.startswith("⚠️ STT: groq whisper-large-v3-turbo")
    assert "Groq kaliti bor" in line and "pauzada 42 s" in line
    assert "ok 7 / xato 2 / fallback 3" in line and "oxirgi: local" in line
    assert "HTTP 429" in line and len(line) < 260

    report = "🖥 <b>SelfENG server holati</b>\n\nAI row\n\n📦 backend v1"
    merged = tb.add_stt_line(report, line)
    assert merged.index("STT") < merged.index("📦") and "&lt;rate limit&gt;" in merged

    monkeypatch.setattr(stt, "status", lambda: {
        "provider": "local", "model": "small", "groq_configured": False, "groq_cooldown_seconds": 0,
        "last_backend": None, "groq_ok": 0, "groq_failed": 0, "fallbacks": 0, "last_error": None})
    assert tb.stt_status_line() == "🎙 STT: local small · ok 0 / xato 0 / fallback 0"


def test_status_stt_line_without_status_function(monkeypatch):
    from services import stt
    monkeypatch.delattr(stt, "status", raising=False)
    assert tb.stt_status_line() == "⚠️ STT: nomaʼlum"

    def broken():
        raise RuntimeError("boom")
    monkeypatch.setattr(stt, "status", broken, raising=False)
    assert tb.stt_status_line() == "⚠️ STT: nomaʼlum"
    assert tb.add_stt_line("title\n\nbody\n", "⚠️ STT: nomaʼlum").endswith("body\n⚠️ STT: nomaʼlum")
