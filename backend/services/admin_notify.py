"""Admin notices about new registrations (Telegram), and the client IP helper."""
from __future__ import annotations

import asyncio
import html
import logging
from typing import Any

from fastapi import Request

from config import settings
from services.telegram_bot import TelegramApi, parse_ids

logger = logging.getLogger("selfeng.admin_notify")


def client_ip(request: Request) -> str:
    """Real client address. nginx sets X-Real-IP from $remote_addr (overwriting any client value);
    the backend listens on loopback only, so the header cannot be forged from outside."""
    real = request.headers.get("x-real-ip", "").strip()
    if real:
        return real[:45]
    return (request.client.host if request.client else "unknown")[:45]


def registration_notice(*, name: str, login: str, phone: str | None, level: str, ip: str | None,
                        channel: str, tested: bool) -> dict[str, Any]:
    return {"name": name, "login": login, "phone": phone, "level": level, "ip": ip or "—",
            "channel": channel, "tested": tested}


def _text(notice: dict[str, Any]) -> str:
    tested = "o‘tgan" if notice["tested"] else "<b>o‘tmagan</b>"
    return ("🆕 <b>Yangi ro‘yxatdan o‘tdi</b>\n"
            f"👤 Ism: {html.escape(str(notice['name']))}\n"
            f"🔑 Login: <code>{html.escape(str(notice['login']))}</code>\n"
            f"📞 Telefon: <code>{html.escape(str(notice['phone'] or '—'))}</code>\n"
            f"🌐 IP: <code>{html.escape(str(notice['ip']))}</code>\n"
            f"📶 Kanal: {html.escape(str(notice['channel']))}\n"
            f"🎓 Daraja: <b>{html.escape(str(notice['level']))}</b>\n"
            f"📝 Daraja testi: {tested}")


async def _send_all(text: str) -> None:
    token = settings.telegram_bot_token
    admin_ids = parse_ids(settings.telegram_admin_ids)
    if not token or not admin_ids:
        return
    api = TelegramApi(token)
    try:
        for chat_id in sorted(admin_ids):
            try:
                await api.call("sendMessage", chat_id=chat_id, text=text, parse_mode="HTML",
                               link_preview_options={"is_disabled": True})
            except Exception as exc:  # noqa: BLE001 - a failed notice must never fail the registration
                logger.warning("Admin notice to %s failed: %s", chat_id, type(exc).__name__)
    finally:
        await api.close()


def notify_new_user(notice: dict[str, Any]) -> None:
    """Fire-and-forget: called after the account is committed."""
    try:
        asyncio.get_running_loop().create_task(_send_all(_text(notice)))
    except RuntimeError:
        logger.warning("No running loop: admin notice skipped")
