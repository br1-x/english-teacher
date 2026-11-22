"""Server status for the admin Telegram /status command.

The same file runs in two places:
  * inside the backend container: `python3 -m services.system_status` prints JSON with the
    database check, the AI provider ping and the app version (API keys never leave the container);
  * on the host, imported by scripts/server/status-bot.py, which adds disk, RAM, CPU and HTTP
    checks and formats the reply with format_status().
Only the standard library is imported at module level, so the host needs no packages.
"""
from __future__ import annotations

import asyncio
import html
import json
import os
import shutil
import time
from typing import Any, Callable

GB = 1024 ** 3


# --------------------------------------------------------------------------- host metrics

def _read(path: str) -> str:
    with open(path, encoding="utf-8") as handle:
        return handle.read()


def _cpu_times(proc: str) -> tuple[int, int]:
    fields = [int(value) for value in _read(f"{proc}/stat").splitlines()[0].split()[1:]]
    idle = fields[3] + (fields[4] if len(fields) > 4 else 0)
    return sum(fields), idle


def host_metrics(root: str = "/", proc: str = "/proc", sample: float = 0.5,
                 sleep: Callable[[float], None] = time.sleep) -> dict[str, Any]:
    """Disk, RAM, CPU and uptime of the machine this runs on (reads /proc, no psutil)."""
    disk = shutil.disk_usage(root)
    mem = {}
    for line in _read(f"{proc}/meminfo").splitlines():
        name, _, rest = line.partition(":")
        mem[name] = int(rest.split()[0]) * 1024
    total_mem = mem.get("MemTotal", 0)
    available = mem.get("MemAvailable", mem.get("MemFree", 0))
    load = [float(value) for value in _read(f"{proc}/loadavg").split()[:3]]
    total_a, idle_a = _cpu_times(proc)
    sleep(sample)
    total_b, idle_b = _cpu_times(proc)
    busy = (total_b - total_a) - (idle_b - idle_a)
    cpu_percent = round(100 * busy / (total_b - total_a), 1) if total_b > total_a else 0.0
    return {
        "disk": {"total": disk.total, "used": disk.used, "free": disk.free,
                 "percent": round(100 * disk.used / disk.total, 1) if disk.total else 0.0},
        "ram": {"total": total_mem, "used": total_mem - available,
                "percent": round(100 * (total_mem - available) / total_mem, 1) if total_mem else 0.0},
        "cpu": {"percent": cpu_percent, "load": load, "cores": os.cpu_count() or 1},
        "uptime": float(_read(f"{proc}/uptime").split()[0]),
    }


# --------------------------------------------------------------------------- container checks

async def _timed(coro, timeout: float) -> tuple[Any, float]:
    start = time.monotonic()
    result = await asyncio.wait_for(coro, timeout)
    return result, round((time.monotonic() - start) * 1000)


async def inner_checks(timeout: float = 8.0) -> dict[str, Any]:
    """Database and AI provider checks; runs inside the backend container."""
    from sqlalchemy import text

    from config import settings
    from database import SessionLocal
    from services.ollama_client import OllamaClient, ollama

    out: dict[str, Any] = {"version": settings.app_version, "db": {"ok": False}, "ai": []}

    async def ping_db():
        async with SessionLocal() as session:
            await session.execute(text("SELECT 1"))

    try:
        _, ms = await _timed(ping_db(), timeout)
        out["db"] = {"ok": True, "ms": ms}
    except Exception as exc:  # noqa: BLE001 - reported, never raised
        out["db"] = {"ok": False, "error": type(exc).__name__}

    clients = [ollama]
    backup = ollama.fallback()
    if backup:
        clients.append(backup)
    for client in clients:
        row: dict[str, Any] = {"provider": client.provider_label, "model": client.model,
                               "role": "asosiy" if client is ollama else "zaxira", "ok": False}
        try:
            health, ms = await _timed(OllamaClient(provider=client.provider).health(), timeout)
            row.update(ok=bool(health.get("reachable")), ms=ms,
                       model_ok=bool(health.get("model_available")) or bool(health.get("available_tokens")))
            if health.get("error"):
                row["error"] = str(health["error"]).split(":")[0][:60]
        except Exception as exc:  # noqa: BLE001
            row["error"] = type(exc).__name__
        out["ai"].append(row)
    return out


# --------------------------------------------------------------------------- formatting

def _icon(ok: bool | None, warn: bool = False) -> str:
    if ok is None:
        return "⚠️"
    return "⚠️" if ok and warn else ("✅" if ok else "❌")


def _gb(value: float) -> str:
    return f"{value / GB:.1f} GB"


def _duration(seconds: float) -> str:
    days, rest = divmod(int(seconds), 86400)
    hours, rest = divmod(rest, 3600)
    return f"{days} kun {hours} soat" if days else f"{hours} soat {rest // 60} daqiqa"


def format_status(host: dict[str, Any], backend: dict[str, Any], frontend: dict[str, Any],
                  inner: dict[str, Any] | None, app_version: str | None = None) -> str:
    """Uzbek /status reply. Every section tolerates missing data."""
    disk, ram, cpu = host["disk"], host["ram"], host["cpu"]
    lines: list[str] = []
    lines.append(f"{_icon(True, disk['percent'] >= 85)} Disk: {_gb(disk['free'])} boʼsh / {_gb(disk['total'])} "
                 f"({disk['percent']}% band)")
    lines.append(f"{_icon(True, ram['percent'] >= 90)} RAM: {_gb(ram['used'])} / {_gb(ram['total'])} ({ram['percent']}%)")
    load = " / ".join(f"{value:.2f}" for value in cpu["load"])
    lines.append(f"{_icon(True, cpu['load'][0] >= cpu['cores'] * 1.5)} CPU: {cpu['percent']}% · "
                 f"yuklama {load} ({cpu['cores']} yadro)")
    lines.append(f"⏱ Server ishlayapti: {_duration(host['uptime'])}")
    lines.append("")

    ms = f" · {backend['ms']} ms" if backend.get("ms") is not None else ""
    lines.append(f"{_icon(backend.get('ok'))} Backend: {'ishlayapti' if backend.get('ok') else backend.get('error', 'javob yoʼq')}{ms}")
    db = (inner or {}).get("db")
    if db:
        lines.append(f"{_icon(db.get('ok'))} Baza: {'ulanadi' if db.get('ok') else db.get('error', 'xato')}"
                     + (f" · {db['ms']} ms" if db.get("ms") is not None else ""))
    if frontend.get("ok"):
        lines.append(f"✅ Frontend: sayt ochiladi · {frontend.get('ms', '?')} ms")
    else:
        lines.append(f"❌ Frontend: {frontend.get('error', 'sayt ochilmadi')}")

    if inner is None:
        lines.append("⚠️ AI: konteyner ichidagi tekshiruv ishlamadi")
    else:
        for row in inner.get("ai", []):
            state = "ishlayapti" if row.get("ok") else f"ishlamayapti ({row.get('error', 'xato')})"
            if row.get("ok") and row.get("model_ok") is False:
                state += ", model topilmadi"
            timing = f" · {row['ms']} ms" if row.get("ms") is not None and row.get("ok") else ""
            lines.append(f"{_icon(row.get('ok'), row.get('ok') and row.get('model_ok') is False)} "
                         f"AI ({row.get('role')}): {row.get('provider')} {row.get('model')} — {state}{timing}")
    lines.append("")
    versions = [f"backend v{inner['version']}"] if inner and inner.get("version") else []
    if app_version:
        versions.append(f"ilova {app_version}")
    if versions:
        lines.append("📦 " + " · ".join(versions))
    # Sent with parse_mode=HTML: escape everything except the bold title.
    return "🖥 <b>SelfENG server holati</b>\n\n" + html.escape("\n".join(lines), quote=False)


# --------------------------------------------------------------------------- bot logic

def admin_ids(*values: str | None) -> set[int]:
    """Parse comma/space separated Telegram IDs from env values (TELEGRAM_CHAT_ID, TELEGRAM_ADMIN_IDS)."""
    ids: set[int] = set()
    for value in values:
        for part in (value or "").replace(",", " ").split():
            try:
                ids.add(int(part))
            except ValueError:
                continue
    return ids


def is_admin(message: dict[str, Any], admins: set[int]) -> bool:
    chat_id = (message.get("chat") or {}).get("id")
    user_id = (message.get("from") or {}).get("id")
    return bool(admins) and (chat_id in admins or user_id in admins)


def handle_message(message: dict[str, Any], admins: set[int], collect: Callable[[], str]) -> str | None:
    """Reply for one Telegram message, or None when it is not a command this bot answers."""
    command = (message.get("text") or "").strip().split()[0:1]
    if not command:
        return None
    name = command[0].split("@")[0].lower()
    if name not in ("/status", "/start"):
        return None
    if not is_admin(message, admins):
        return "⛔ Bu buyruq faqat SelfENG adminlari uchun."
    if name == "/start":
        return "Salom! Server holatini koʼrish uchun /status yozing."
    return collect()


if __name__ == "__main__":
    print(json.dumps(asyncio.run(inner_checks()), ensure_ascii=False))
