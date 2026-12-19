"""@selfengapp Telegram bot: sign-up, /reset and the hidden admin /status.

Sign-up (private chat, state kept in telegram_signups so a restart loses nothing):
  /start -> subscribe to the channel -> "Obunani tekshirish" (getChatMember)
         -> share OWN Uzbek phone (request_contact; contact.user_id must be the sender, +998 only)
         -> name -> login (unique, suggestion button) -> password (message deleted at once)
         -> account created: login in <code>, password in a spoiler, copy buttons, link to the site.
/reset   -> inline "Login" / "Parol" for the account linked to this Telegram user.
/status  -> admins only (TELEGRAM_ADMIN_IDS), not shown in the command menu.
/savol, /eslatma, /taklif and the reminder/report/channel scheduler live in services/bot_growth.py.

The backend polls getUpdates in one background task (single uvicorn worker), so this is the only
consumer of the bot token's updates.
"""
from __future__ import annotations

import asyncio
import datetime as dt
import html
import logging
import random
import re
import time
from typing import Any, Callable

import httpx
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from config import settings
from crud import DEFAULT_SKILLS
from models import AuthSession, SkillStat, TelegramSignup, User
from services import bot_growth

logger = logging.getLogger(__name__)

LOGIN_RE = re.compile(r"^[a-z0-9_]{3,32}$")
RESERVED_LOGINS = {"admin", "administrator", "root", "selfeng", "selfengapp", "support", "moderator", "system"}
NAME_EXTRA = set(" -'ʼ‘’`")
PASSWORD_MIN, PASSWORD_MAX = 10, 128
STATE_TTL = dt.timedelta(hours=24)
MEMBER_STATUSES = {"creator", "administrator", "member"}
TRANSLIT = dict(zip("абвгдеёжзийклмнопрстуфхцчшщъыьэюяўқғҳ",
                    ["a", "b", "v", "g", "d", "e", "yo", "j", "z", "i", "y", "k", "l", "m", "n", "o", "p", "r", "s",
                     "t", "u", "f", "x", "ts", "ch", "sh", "sh", "", "i", "", "e", "yu", "ya", "o", "q", "g", "h"]))


class TelegramError(Exception):
    def __init__(self, method: str, description: str, code: int | None = None, retry_after: int | None = None):
        super().__init__(f"{method}: {description}")
        self.description, self.code, self.retry_after = description, code, retry_after


class TelegramApi:
    """Minimal async Bot API client."""

    def __init__(self, token: str, client: httpx.AsyncClient | None = None):
        self._base = f"https://api.telegram.org/bot{token}/"
        self._client = client or httpx.AsyncClient(timeout=httpx.Timeout(20.0, read=70.0))

    async def call(self, method: str, **params: Any) -> Any:
        payload = {key: value for key, value in params.items() if value is not None}
        response = await self._client.post(self._base + method, json=payload)
        body = response.json()
        if not body.get("ok"):
            raise TelegramError(method, str(body.get("description", "error")), body.get("error_code"),
                                (body.get("parameters") or {}).get("retry_after"))
        return body.get("result")

    async def close(self) -> None:
        await self._client.aclose()


# --------------------------------------------------------------------------- validation

def normalize_phone(raw: str | None) -> str | None:
    """'+998 90 123-45-67' -> '+998901234567'; None unless it is an Uzbek mobile number."""
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 12 and digits.startswith("998"):
        return "+" + digits
    return None


def clean_name(raw: str) -> str | None:
    name = " ".join((raw or "").split())
    if not 2 <= len(name) <= 40:
        return None
    if not all(char.isalpha() or char in NAME_EXTRA for char in name) or not any(char.isalpha() for char in name):
        return None
    return name


def login_problem(login: str) -> str | None:
    if not 3 <= len(login) <= 32:
        return "Login 3 tadan 32 tagacha belgidan iborat boʼlsin."
    if not LOGIN_RE.match(login):
        return "Loginda faqat lotin harflari (a–z), raqamlar va _ boʼlishi mumkin. Boʼsh joy va belgilar ishlatmang."
    if login in RESERVED_LOGINS:
        return "Bu login band. Boshqasini tanlang."
    return None


def password_problem(password: str, login: str | None) -> str | None:
    if len(password) < PASSWORD_MIN:
        return f"Parol juda qisqa: kamida {PASSWORD_MIN} ta belgi boʼlsin."
    if len(password) > PASSWORD_MAX:
        return f"Parol juda uzun: koʼpi bilan {PASSWORD_MAX} ta belgi."
    if any(char.isspace() for char in password):
        return "Parolda boʼsh joy boʼlmasin."
    if login and password.lower() == login.lower():
        return "Parol login bilan bir xil boʼlmasin."
    return None


def login_base(name: str) -> str:
    """ASCII login stem from a name: 'Doniyor Aliyev' -> 'doniyor', 'Дониёр' -> 'doniyor'."""
    first = (name.split() or [""])[0].lower()
    out = "".join(TRANSLIT.get(char, char) for char in first)
    out = re.sub(r"[^a-z0-9]", "", out)[:20]
    return out if len(out) >= 3 else "learner"


def h(value: Any) -> str:
    return html.escape(str(value), quote=False)


# --------------------------------------------------------------------------- keyboards

def inline(*rows: list[dict[str, Any]]) -> dict[str, Any]:
    return {"inline_keyboard": [row for row in rows if row]}


REMOVE_KEYBOARD = {"remove_keyboard": True}
CONTACT_KEYBOARD = {"keyboard": [[{"text": "📱 Raqamni tasdiqlash", "request_contact": True}]],
                    "resize_keyboard": True, "one_time_keyboard": True,
                    "input_field_placeholder": "Pastdagi tugmani bosing"}


class SignupBot:
    def __init__(self, api: TelegramApi, session_factory: Callable[[], Any], *,
                 channel: str | None = None, site_url: str | None = None, admin_ids: set[int] | None = None,
                 hash_password: Callable[[str], str] | None = None,
                 status_text: Callable[[], Any] | None = None):
        self.api = api
        self.session_factory = session_factory
        self.channel = channel or settings.telegram_channel
        self.site_url = (site_url or settings.public_site_url).rstrip("/")
        self.admin_ids = admin_ids if admin_ids is not None else parse_ids(settings.telegram_admin_ids)
        if hash_password is None:
            from routers.auth import hash_password as default_hash
            hash_password = default_hash
        self.hash_password = hash_password
        self.status_text = status_text or collect_status

    # ------------------------------------------------------------------ plumbing

    @property
    def channel_url(self) -> str:
        return f"https://t.me/{self.channel.lstrip('@')}"

    async def send(self, chat_id: int, text: str, markup: dict[str, Any] | None = None) -> Any:
        return await self.api.call("sendMessage", chat_id=chat_id, text=text, parse_mode="HTML",
                                   reply_markup=markup, link_preview_options={"is_disabled": True})

    async def quietly(self, method: str, **params: Any) -> None:
        try:
            await self.api.call(method, **params)
        except Exception as exc:  # noqa: BLE001 - cosmetic calls (delete, edit, answer) must never break a flow
            logger.debug("telegram %s ignored: %s", method, exc)

    async def setup(self) -> None:
        await self.api.call("setMyCommands", commands=[
            {"command": "start", "description": "Roʼyxatdan oʼtish"},
            {"command": "reset", "description": "Login yoki parolni oʼzgartirish"},
            {"command": "savol", "description": "Kunlik savol (+XP)"},
            {"command": "taklif", "description": "Doʼstni taklif qilish"},
            {"command": "eslatma", "description": "Eslatmalarni yoqish yoki oʼchirish"},
        ])

    async def state(self, session, telegram_id: int) -> TelegramSignup | None:
        row = await session.get(TelegramSignup, telegram_id)
        if row and row.updated_at and dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) - row.updated_at > STATE_TTL:
            await session.delete(row)
            await session.commit()
            return None
        return row

    async def set_state(self, session, telegram_id: int, step: str, **data: Any) -> None:
        row = await session.get(TelegramSignup, telegram_id)
        if row is None:
            session.add(TelegramSignup(telegram_id=telegram_id, step=step, data=data))
        else:
            row.step, row.data = step, {**(row.data or {}), **data}
            row.updated_at = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
        await session.commit()

    async def clear_state(self, session, telegram_id: int) -> None:
        await session.execute(delete(TelegramSignup).where(TelegramSignup.telegram_id == telegram_id))
        await session.commit()

    async def linked_user(self, session, telegram_id: int) -> User | None:
        return await session.scalar(select(User).where(User.telegram_id == telegram_id))

    async def login_taken(self, session, login: str) -> bool:
        return await session.scalar(select(User.id).where(User.username == login)) is not None

    async def suggest_login(self, session, name: str) -> str:
        base = login_base(name)
        candidates = [base] + [f"{base}{random.randint(10, 999)}" for _ in range(8)]
        for candidate in candidates:
            if candidate not in RESERVED_LOGINS and not await self.login_taken(session, candidate):
                return candidate
        return f"{base}_{random.randint(1000, 9999)}"

    # ------------------------------------------------------------------ entry

    async def handle(self, update: dict[str, Any]) -> None:
        if "callback_query" in update:
            await self.on_callback(update["callback_query"])
        elif "message" in update:
            await self.on_message(update["message"])

    def is_admin(self, message: dict[str, Any]) -> bool:
        chat_id = (message.get("chat") or {}).get("id")
        user_id = (message.get("from") or {}).get("id")
        return bool(self.admin_ids) and (chat_id in self.admin_ids or user_id in self.admin_ids)

    async def on_message(self, message: dict[str, Any]) -> None:
        chat = message.get("chat") or {}
        user = message.get("from") or {}
        text = (message.get("text") or "").strip()
        command = text.split()[0].split("@")[0].lower() if text.startswith("/") else ""

        if command == "/status":
            if self.is_admin(message):
                # Ignore a /status that waited in the queue while the backend was restarting.
                if time.time() - message.get("date", time.time()) <= 120:
                    await self.send(chat["id"], await self.status_text())
                return
            if chat.get("type") != "private":
                return
            await self.help(chat["id"])
            return
        if chat.get("type") != "private" or not user.get("id") or user.get("is_bot"):
            return

        telegram_id, chat_id = user["id"], chat["id"]
        async with self.session_factory() as session:
            if command == "/start":
                await self.start(session, chat_id, user, text)
            elif await bot_growth.handle_command(self, session, command, chat_id, telegram_id):
                pass
            elif command == "/reset":
                await self.reset_menu(session, chat_id, telegram_id)
            elif command in ("/cancel", "/bekor"):
                await self.clear_state(session, telegram_id)
                await self.send(chat_id, "Bekor qilindi. Qayta boshlash uchun /start yozing.", REMOVE_KEYBOARD)
            elif command:
                await self.help(chat_id)
            else:
                await self.on_text(session, message, chat_id, telegram_id, text)

    async def help(self, chat_id: int) -> None:
        await self.send(chat_id, "Men <b>SelfENG</b> botiman 👋\n\n"
                                 "/start — roʼyxatdan oʼtish\n"
                                 "/reset — login yoki parolni oʼzgartirish\n"
                                 "/savol — kunlik savol (+XP)\n"
                                 "/taklif — doʼstni taklif qilish\n"
                                 "/eslatma — eslatmalarni yoqish yoki oʼchirish")

    # ------------------------------------------------------------------ sign-up

    async def start(self, session, chat_id: int, user: dict[str, Any], text: str = "") -> None:
        account = await bot_growth.seen(session, user["id"])
        if account:
            await self.clear_state(session, user["id"])
            await self.send(chat_id,
                            f"Siz allaqachon roʼyxatdan oʼtgansiz, <b>{h(account.name)}</b> 🙂\n\n"
                            f"👤 Login: <code>{h(account.username)}</code>\n\n"
                            "Parolni unutgan boʼlsangiz yoki loginni oʼzgartirmoqchi boʼlsangiz — /reset",
                            inline([{"text": "🌐 Saytga kirish", "url": f"{self.site_url}/login"}]))
            return
        referral = bot_growth.parse_referral(text)
        await self.set_state(session, user["id"], "subscribe", **({"ref": referral} if referral else {}))
        await self.send(chat_id,
                        f"Assalomu alaykum, <b>{h(user.get('first_name') or 'doʼstim')}</b>! 👋\n"
                        "<b>SelfENG</b> — ingliz tili va IELTS uchun shaxsiy repetitoringiz.\n\n"
                        "Roʼyxatdan oʼtish 1 daqiqa oladi:\n"
                        "1️⃣ Kanalimizga obuna boʼling\n"
                        "2️⃣ Telefon raqamingizni tasdiqlang\n"
                        "3️⃣ Ism, login va parol\n\n"
                        f"👇 Avval <b>{h(self.channel)}</b> kanaliga obuna boʼling, soʼng «Obunani tekshirish» tugmasini bosing.",
                        self.subscribe_keyboard())

    def subscribe_keyboard(self) -> dict[str, Any]:
        return inline([{"text": "📢 Kanalga obuna boʼlish", "url": self.channel_url}],
                      [{"text": "✅ Obunani tekshirish", "callback_data": "sub:check"}])

    async def is_subscribed(self, telegram_id: int) -> bool:
        member = await self.api.call("getChatMember", chat_id=self.channel, user_id=telegram_id)
        status = member.get("status")
        return status in MEMBER_STATUSES or (status == "restricted" and bool(member.get("is_member")))

    async def ask_phone(self, chat_id: int) -> None:
        await self.send(chat_id, "📱 Davom etish uchun <b>telefon raqamingizni tasdiqlang</b>.\n\n"
                                 "Pastdagi «Raqamni tasdiqlash» tugmasini bosing. "
                                 "Faqat oʼzingizning 🇺🇿 Oʼzbekiston raqamingiz (+998) qabul qilinadi.", CONTACT_KEYBOARD)

    async def on_text(self, session, message: dict[str, Any], chat_id: int, telegram_id: int, text: str) -> None:
        row = await self.state(session, telegram_id)
        step = row.step if row else None
        data = dict(row.data or {}) if row else {}

        if message.get("contact") is not None:
            if step != "phone":
                await self.send(chat_id, "Raqam hozir kerak emas. Roʼyxatdan oʼtish uchun /start yozing.", REMOVE_KEYBOARD)
                return
            await self.on_contact(session, message, chat_id, telegram_id)
            return
        if step is None:
            await self.help(chat_id)
            return
        if step == "subscribe":
            await self.send(chat_id, "Avval kanalga obuna boʼling va «Obunani tekshirish» tugmasini bosing 👇",
                            self.subscribe_keyboard())
        elif step == "phone":
            await self.send(chat_id, "Raqamni qoʼlda yozmang — pastdagi <b>«📱 Raqamni tasdiqlash»</b> tugmasini bosing.",
                            CONTACT_KEYBOARD)
        elif step == "name":
            name = clean_name(text)
            if not name:
                await self.send(chat_id, "Ismingizni harflar bilan yozing (2–40 ta belgi), masalan: <i>Doniyor</i>")
                return
            await self.set_state(session, telegram_id, "login", name=name)
            await self.ask_login(session, chat_id, name)
        elif step == "login":
            await self.take_login(session, chat_id, telegram_id, text.lower(), data)
        elif step == "password":
            await self.quietly("deleteMessage", chat_id=chat_id, message_id=message.get("message_id"))
            await self.take_password(session, chat_id, telegram_id, text, data)
        elif step == "reset_login":
            await self.take_new_login(session, chat_id, telegram_id, text.lower())
        elif step == "reset_password":
            await self.quietly("deleteMessage", chat_id=chat_id, message_id=message.get("message_id"))
            await self.take_new_password(session, chat_id, telegram_id, text)

    async def on_contact(self, session, message: dict[str, Any], chat_id: int, telegram_id: int) -> None:
        contact = message["contact"]
        if contact.get("user_id") != telegram_id:
            await self.send(chat_id, "❌ Bu sizning raqamingiz emas. Iltimos, <b>oʼzingizning</b> raqamingizni "
                                     "«📱 Raqamni tasdiqlash» tugmasi orqali yuboring.", CONTACT_KEYBOARD)
            return
        phone = normalize_phone(contact.get("phone_number"))
        if not phone:
            await self.send(chat_id, "❌ Faqat Oʼzbekiston raqamlari (+998) qabul qilinadi. "
                                     "Agar Telegram boshqa raqamga ochilgan boʼlsa, roʼyxatdan oʼta olmaysiz.", REMOVE_KEYBOARD)
            return
        owner = await session.scalar(select(User).where(User.phone == phone))
        if owner is not None:
            await self.clear_state(session, telegram_id)
            await self.send(chat_id, "Bu raqam bilan akkaunt allaqachon ochilgan. "
                                     "Login yoki parolni unutgan boʼlsangiz — /reset", REMOVE_KEYBOARD)
            return
        await self.set_state(session, telegram_id, "name", phone=phone)
        first = (message.get("from") or {}).get("first_name") or ""
        hint = f"\n\nMasalan: <i>{h(clean_name(first))}</i>" if clean_name(first) else ""
        await self.send(chat_id, f"✅ Raqam tasdiqlandi: <code>{h(phone)}</code>\n\n"
                                 f"✍️ Endi <b>ismingizni</b> yozing — ilovada shu ism bilan murojaat qilamiz.{hint}",
                        REMOVE_KEYBOARD)

    async def ask_login(self, session, chat_id: int, name: str) -> None:
        suggestion = await self.suggest_login(session, name)
        await self.send(chat_id,
                        f"Tanishganimdan xursandman, <b>{h(name)}</b>! 🤝\n\n"
                        "🔐 Endi <b>login yarating</b> — saytga shu login orqali kirasiz.\n"
                        "• 3–32 ta belgi\n• faqat lotin harflari, raqamlar va _\n\n"
                        "Oʼzingiz yozing yoki tavsiyani tanlang 👇",
                        inline([{"text": f"✨ {suggestion}", "callback_data": f"login:{suggestion}"}]))

    async def take_login(self, session, chat_id: int, telegram_id: int, login: str, data: dict[str, Any]) -> None:
        problem = login_problem(login)
        if problem is None and await self.login_taken(session, login):
            problem = "Bu login band. Boshqasini tanlang."
        if problem:
            suggestion = await self.suggest_login(session, data.get("name") or login)
            await self.send(chat_id, f"❌ {problem}",
                            inline([{"text": f"✨ {suggestion}", "callback_data": f"login:{suggestion}"}]))
            return
        await self.set_state(session, telegram_id, "password", login=login)
        await self.send(chat_id, f"👍 Login: <code>{h(login)}</code>\n\n"
                                 f"🔑 Endi <b>parol yarating</b> — kamida {PASSWORD_MIN} ta belgi, boʼsh joysiz.\n"
                                 "Harf va raqamlarni aralashtirsangiz yanada xavfsiz.\n\n"
                                 "🛡 Xavfsizlik uchun parolli xabaringizni darhol oʼchirib yuboraman.")

    async def take_password(self, session, chat_id: int, telegram_id: int, password: str,
                            data: dict[str, Any]) -> None:
        login, name, phone = data.get("login"), data.get("name"), data.get("phone")
        if not (login and name and phone):
            await self.clear_state(session, telegram_id)
            await self.send(chat_id, "Nimadir chalkashdi. Iltimos, /start bilan qaytadan boshlang.")
            return
        problem = password_problem(password, login)
        if problem:
            await self.send(chat_id, f"❌ {problem}\n\nBoshqa parol yozing.")
            return
        password_hash = await asyncio.to_thread(self.hash_password, password)
        account = User(name=name, username=login, password_hash=password_hash, telegram_id=telegram_id, phone=phone,
                       level=settings.student_level, estimated_band=0, weak_areas=[],
                       registration_channel='telegram')
        session.add(account)
        try:
            await session.flush()
            for skill in DEFAULT_SKILLS:
                session.add(SkillStat(user_id=account.id, skill=skill, current_difficulty=account.level))
            await session.execute(delete(TelegramSignup).where(TelegramSignup.telegram_id == telegram_id))
            await session.commit()
            from services.admin_notify import notify_new_user, registration_notice  # local: avoids an import cycle
            notify_new_user(registration_notice(name=name, login=login, phone=phone, level=account.level,
                                                ip=None, channel='telegram', tested=False))
        except IntegrityError:
            await session.rollback()
            if await self.login_taken(session, login):
                await self.set_state(session, telegram_id, "login")
                await self.send(chat_id, "❌ Afsus, bu login hozirgina band boʼldi. Boshqa login yozing.")
            else:
                await self.clear_state(session, telegram_id)
                await self.send(chat_id, "Bu raqam yoki Telegram hisobi bilan akkaunt allaqachon bor. /start yozing.")
            return
        try:
            await bot_growth.attach_referral(session, account.id, data.get("ref"))
        except Exception as exc:  # noqa: BLE001 - the account exists; a lost referral must not hide the login
            await session.rollback()
            logger.warning("Referral for new account failed: %s", type(exc).__name__)
        await self.send(chat_id,
                        f"🎉 <b>Tabriklaymiz, {h(name)}!</b> Siz roʼyxatdan oʼtdingiz.\n\n"
                        f"👤 Login: <code>{h(login)}</code>\n"
                        f"🔑 Parol: <tg-spoiler><code>{h(password)}</code></tg-spoiler>\n\n"
                        "🔒 Login va parolingizni <b>xavfsiz joyda saqlang</b> va hech kimga bermang.\n\n"
                        "🚀 Endi saytga qayting, shu login va parol bilan kiring, <b>daraja testini</b> topshiring "
                        "va oʼqishni boshlang!",
                        inline([{"text": "📋 Login", "copy_text": {"text": login}},
                                {"text": "📋 Parol", "copy_text": {"text": password}}],
                               [{"text": "🌐 Saytga kirish", "url": f"{self.site_url}/login"}]))

    # ------------------------------------------------------------------ reset

    async def reset_menu(self, session, chat_id: int, telegram_id: int) -> None:
        account = await self.linked_user(session, telegram_id)
        if account is None:
            await self.send(chat_id, "Bu Telegram hisobiga bogʼlangan akkaunt topilmadi.\n"
                                     "Roʼyxatdan oʼtish uchun /start yozing.")
            return
        await self.clear_state(session, telegram_id)
        await self.send(chat_id, f"⚙️ Akkaunt: <code>{h(account.username)}</code>\n\nNimani oʼzgartirmoqchisiz?",
                        inline([{"text": "👤 Login", "callback_data": "reset:login"},
                                {"text": "🔑 Parol", "callback_data": "reset:password"}],
                               [{"text": "✖️ Bekor qilish", "callback_data": "reset:cancel"}]))

    async def take_new_login(self, session, chat_id: int, telegram_id: int, login: str) -> None:
        account = await self.linked_user(session, telegram_id)
        if account is None:
            await self.clear_state(session, telegram_id)
            return
        problem = login_problem(login)
        if problem is None and login != account.username and await self.login_taken(session, login):
            problem = "Bu login band. Boshqasini tanlang."
        if problem:
            await self.send(chat_id, f"❌ {problem}\n\nBoshqa login yozing yoki /cancel")
            return
        account.username = login
        try:
            await session.execute(delete(TelegramSignup).where(TelegramSignup.telegram_id == telegram_id))
            await session.commit()
        except IntegrityError:
            await session.rollback()
            await self.send(chat_id, "❌ Bu login hozirgina band boʼldi. Boshqasini yozing.")
            return
        await self.send(chat_id, f"✅ Login oʼzgartirildi.\n\n👤 Yangi login: <code>{h(login)}</code>\n\n"
                                 "Saytga endi shu login bilan kirasiz (parol oʼzgarmadi).",
                        inline([{"text": "📋 Login", "copy_text": {"text": login}}],
                               [{"text": "🌐 Saytga kirish", "url": f"{self.site_url}/login"}]))

    async def take_new_password(self, session, chat_id: int, telegram_id: int, password: str) -> None:
        account = await self.linked_user(session, telegram_id)
        if account is None:
            await self.clear_state(session, telegram_id)
            return
        problem = password_problem(password, account.username)
        if problem:
            await self.send(chat_id, f"❌ {problem}\n\nBoshqa parol yozing yoki /cancel")
            return
        account.password_hash = await asyncio.to_thread(self.hash_password, password)
        # Signed-in devices keep working only with the new password.
        await session.execute(delete(AuthSession).where(AuthSession.user_id == account.id))
        await session.execute(delete(TelegramSignup).where(TelegramSignup.telegram_id == telegram_id))
        await session.commit()
        await self.send(chat_id, f"✅ Parol oʼzgartirildi.\n\n👤 Login: <code>{h(account.username)}</code>\n"
                                 f"🔑 Yangi parol: <tg-spoiler><code>{h(password)}</code></tg-spoiler>\n\n"
                                 "Xavfsizlik uchun barcha qurilmalardan chiqildi — yangi parol bilan qayta kiring.",
                        inline([{"text": "📋 Parol", "copy_text": {"text": password}}],
                               [{"text": "🌐 Saytga kirish", "url": f"{self.site_url}/login"}]))

    # ------------------------------------------------------------------ buttons

    async def on_callback(self, query: dict[str, Any]) -> None:
        user = query.get("from") or {}
        message = query.get("message") or {}
        chat_id = (message.get("chat") or {}).get("id") or user.get("id")
        data = query.get("data") or ""
        telegram_id = user.get("id")
        if not telegram_id or (message.get("chat") or {}).get("type", "private") != "private":
            await self.quietly("answerCallbackQuery", callback_query_id=query.get("id"))
            return
        async with self.session_factory() as session:
            row = await self.state(session, telegram_id)
            step = row.step if row else None
            if data == "sub:check":
                await self.check_subscription(session, query, chat_id, telegram_id, step)
                return
            if await bot_growth.handle_callback(self, session, query, chat_id, telegram_id, data):
                return
            await self.quietly("answerCallbackQuery", callback_query_id=query.get("id"))
            if data.startswith("login:") and step == "login":
                await self.take_login(session, chat_id, telegram_id, data.split(":", 1)[1], dict(row.data or {}))
            elif data.startswith("reset:"):
                await self.on_reset_choice(session, chat_id, telegram_id, data.split(":", 1)[1], message)

    async def check_subscription(self, session, query: dict[str, Any], chat_id: int, telegram_id: int,
                                 step: str | None) -> None:
        if step != "subscribe":
            await self.quietly("answerCallbackQuery", callback_query_id=query.get("id"),
                               text="Bu qadam allaqachon oʼtgan. Qaytadan boshlash uchun /start")
            return
        try:
            subscribed = await self.is_subscribed(telegram_id)
        except TelegramError as exc:
            logger.warning("Channel subscription check failed (is the bot an admin of %s?): %s", self.channel, exc)
            await self.quietly("answerCallbackQuery", callback_query_id=query.get("id"), show_alert=True,
                               text="Obunani hozir tekshirib boʼlmadi. Birozdan soʼng qayta urinib koʼring.")
            return
        if not subscribed:
            await self.quietly("answerCallbackQuery", callback_query_id=query.get("id"), show_alert=True,
                               text=f"Siz hali {self.channel} kanaliga obuna boʼlmagansiz. "
                                    "Avval «Kanalga obuna boʼlish» tugmasini bosing, soʼng qayta tekshiring.")
            return
        await self.quietly("answerCallbackQuery", callback_query_id=query.get("id"), text="✅ Obuna tasdiqlandi!")
        message = query.get("message") or {}
        await self.quietly("editMessageReplyMarkup", chat_id=chat_id, message_id=message.get("message_id"),
                           reply_markup=inline([{"text": "✅ Obuna tasdiqlandi", "url": self.channel_url}]))
        await self.set_state(session, telegram_id, "phone")
        await self.ask_phone(chat_id)

    async def on_reset_choice(self, session, chat_id: int, telegram_id: int, choice: str,
                              message: dict[str, Any]) -> None:
        await self.quietly("editMessageReplyMarkup", chat_id=chat_id, message_id=message.get("message_id"),
                           reply_markup=inline())
        if choice == "cancel":
            await self.clear_state(session, telegram_id)
            await self.send(chat_id, "Bekor qilindi.")
            return
        if await self.linked_user(session, telegram_id) is None:
            await self.send(chat_id, "Bu Telegram hisobiga bogʼlangan akkaunt topilmadi. /start yozing.")
            return
        if choice == "login":
            await self.set_state(session, telegram_id, "reset_login")
            await self.send(chat_id, "👤 Yangi login yozing.\n• 3–32 ta belgi\n• faqat lotin harflari, raqamlar va _\n\n"
                                     "Bekor qilish: /cancel")
        elif choice == "password":
            await self.set_state(session, telegram_id, "reset_password")
            await self.send(chat_id, f"🔑 Yangi parol yozing — kamida {PASSWORD_MIN} ta belgi, boʼsh joysiz.\n"
                                     "🛡 Xabaringizni darhol oʼchirib yuboraman.\n\nBekor qilish: /cancel")


# --------------------------------------------------------------------------- admin /status

def parse_ids(value: str | None) -> set[int]:
    ids: set[int] = set()
    for part in (value or "").replace(",", " ").split():
        try:
            ids.add(int(part))
        except ValueError:
            continue
    return ids


def stt_status_line() -> str:
    """One plain-text "🎙 STT" line for /status; never raises (stt.status may not exist yet)."""
    try:
        from services import stt
        status_fn = getattr(stt, "status", None)
        info = status_fn() if callable(status_fn) else None
    except Exception:  # noqa: BLE001
        info = None
    if not isinstance(info, dict):
        return "⚠️ STT: nomaʼlum"
    provider, model = info.get("provider") or "?", info.get("model") or "?"
    parts = [f"{provider} {model}"]
    if provider == "groq":
        parts.append("Groq kaliti bor" if info.get("groq_configured") else "Groq kaliti yoʼq")
    cooldown = int(info.get("groq_cooldown_seconds") or 0)
    if cooldown > 0:
        parts.append(f"Groq pauzada {cooldown} s")
    parts.append(f"ok {int(info.get('groq_ok') or 0)} / xato {int(info.get('groq_failed') or 0)} / "
                 f"fallback {int(info.get('fallbacks') or 0)}")
    if info.get("last_backend"):
        parts.append(f"oxirgi: {info['last_backend']}")
    error = str(info.get("last_error") or "").strip()
    if error:
        parts.append("xato: " + (error[:80] + "…" if len(error) > 80 else error))
    warn = (provider == "groq" and not info.get("groq_configured")) or cooldown > 0 or bool(error)
    return f"{'⚠️' if warn else '🎙'} STT: " + " · ".join(parts)


def add_stt_line(text: str, line: str) -> str:
    """Insert the escaped STT line after the AI rows (before the 📦 versions line when present)."""
    escaped = html.escape(line, quote=False)
    if "\n\n📦" in text:
        return text.replace("\n\n📦", f"\n{escaped}\n\n📦", 1)
    return text.rstrip("\n") + "\n" + escaped


async def collect_status() -> str:
    """Same report as the old host bot, gathered from inside the backend container."""
    from services import system_status

    async def probe(url: str, must_contain: str | None = None) -> dict[str, Any]:
        start = time.monotonic()
        try:
            async with httpx.AsyncClient(timeout=6.0, follow_redirects=True) as client:
                response = await client.get(url)
            ok = response.status_code == 200 and (must_contain is None or must_contain in response.text)
            result: dict[str, Any] = {"ok": ok, "ms": round((time.monotonic() - start) * 1000)}
            if not ok:
                result["error"] = f"HTTP {response.status_code}"
            return result
        except Exception as exc:  # noqa: BLE001
            return {"ok": False, "error": type(exc).__name__}

    host_task = asyncio.to_thread(system_status.host_metrics, "/app/data")
    backend_task = probe("http://127.0.0.1:8000/api/live")
    frontend_task = probe(settings.public_site_url.rstrip("/") + "/", 'id="root"')
    inner_task = system_status.inner_checks(timeout=8.0)
    host, backend, frontend, inner = await asyncio.gather(host_task, backend_task, frontend_task, inner_task,
                                                          return_exceptions=True)
    if isinstance(host, BaseException):
        return f"❌ Server holatini oʼqib boʼlmadi: {h(type(host).__name__)}"
    text = system_status.format_status(
        host, backend if isinstance(backend, dict) else {"ok": False},
        frontend if isinstance(frontend, dict) else {"ok": False},
        inner if isinstance(inner, dict) else None)
    return add_stt_line(text, stt_status_line())


# --------------------------------------------------------------------------- polling

async def run_bot(token: str) -> None:
    """Long-poll getUpdates forever; one bad update never stops the bot."""
    from database import SessionLocal

    # httpx logs every request URL at INFO, and Bot API URLs contain the token.
    logging.getLogger("httpx").setLevel(logging.WARNING)
    api = bot_growth.ThrottledApi(TelegramApi(token))  # every send is spaced (~20 msg/s)
    bot = SignupBot(api, SessionLocal)
    offset: int | None = None
    scheduler: asyncio.Task[None] | None = None
    try:
        while True:
            try:
                await bot.setup()
                break
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001
                logger.warning("Telegram bot setup failed, retrying: %s", exc)
                await asyncio.sleep(30)
        logger.info("Telegram bot @%s polling", settings.telegram_bot_username)
        from services.vocabulary_images import find_image
        scheduler = asyncio.create_task(bot_growth.GrowthScheduler(api, SessionLocal, image_finder=find_image).run())
        while True:
            try:
                updates = await api.call("getUpdates", offset=offset, timeout=50,
                                         allowed_updates=["message", "callback_query"])
            except asyncio.CancelledError:
                raise
            except TelegramError as exc:
                # 409: another process polls the same token (e.g. the old host bot still running).
                logger.warning("Telegram getUpdates failed: %s", exc)
                await asyncio.sleep(15 if exc.code == 409 else 5)
                continue
            except Exception as exc:  # noqa: BLE001 - network hiccup
                logger.warning("Telegram getUpdates error: %s", exc)
                await asyncio.sleep(5)
                continue
            for update in updates or []:
                offset = update["update_id"] + 1
                try:
                    await bot.handle(update)
                except asyncio.CancelledError:
                    raise
                except Exception:  # noqa: BLE001
                    logger.exception("Telegram update %s failed", update.get("update_id"))
    finally:
        if scheduler is not None:
            scheduler.cancel()
            await asyncio.gather(scheduler, return_exceptions=True)
        await api.close()
