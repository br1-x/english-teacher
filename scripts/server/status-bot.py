#!/usr/bin/env python3
"""SelfENG admin Telegram bot: answers /status with disk, RAM, CPU, backend, frontend and AI health.

Runs on the server host (standard library only) with the same bot as healthcheck.sh.
Settings come from ~/.selfeng-monitor.env:
    TELEGRAM_BOT_TOKEN=...      bot token (shared with the healthcheck alerts)
    TELEGRAM_CHAT_ID=...        alert chat; also allowed to use /status
    TELEGRAM_ADMIN_IDS=...      optional extra Telegram user/chat IDs, comma separated
    SELFENG_DIR=/home/ubuntu/selfeng   SITE_URL=https://selfeng.duckdns.org/   (optional)
Install: sudo cp scripts/server/selfeng-status-bot.service /etc/systemd/system/ &&
         sudo systemctl daemon-reload && sudo systemctl enable --now selfeng-status-bot
The database and AI checks run inside the backend container (`docker exec`), so API keys stay there.
"""
from __future__ import annotations

import importlib.util
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ENV_FILE = Path.home() / ".selfeng-monitor.env"


def load_env(path: Path = ENV_FILE) -> dict[str, str]:
    values = dict(os.environ)
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and key and not key.startswith("#"):
                values.setdefault(key.strip(), value.strip().strip("'\""))
    return values


ENV = load_env()
TOKEN = ENV.get("TELEGRAM_BOT_TOKEN", "")
SELFENG_DIR = Path(ENV.get("SELFENG_DIR", str(Path.home() / "selfeng")))
SITE_URL = ENV.get("SITE_URL", "https://selfeng.duckdns.org/")
API = f"https://api.telegram.org/bot{TOKEN}"

_spec = importlib.util.spec_from_file_location("system_status", SELFENG_DIR / "backend/services/system_status.py")
status = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(status)


def http_get(url: str, timeout: float = 8.0) -> tuple[int, str, int]:
    start = time.monotonic()
    request = urllib.request.Request(url, headers={"User-Agent": "selfeng-status-bot"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        body = response.read(200_000).decode("utf-8", "replace")
        return response.status, body, round((time.monotonic() - start) * 1000)


def check_backend() -> dict:
    try:
        code, body, ms = http_get("http://127.0.0.1:8000/api/live", 5)
        return {"ok": code == 200 and '"ok"' in body, "ms": ms}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": type(exc).__name__}


def check_frontend() -> dict:
    try:
        code, body, ms = http_get(SITE_URL, 8)
        if code != 200 or 'id="root"' not in body:
            return {"ok": False, "error": f"index.html notoʼgʼri (HTTP {code})"}
        asset = re.search(r'src="(/assets/[^"]+\.js)"', body)
        if asset:
            asset_code, _, _ = http_get(urllib.parse.urljoin(SITE_URL, asset.group(1)), 8)
            if asset_code != 200:
                return {"ok": False, "error": f"JS fayl ochilmadi (HTTP {asset_code})"}
        return {"ok": True, "ms": ms}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": type(exc).__name__}


def check_inner() -> dict | None:
    try:
        run = subprocess.run(["sudo", "-n", "docker", "exec", "selfeng-backend", "python3", "-m", "services.system_status"],
                             capture_output=True, text=True, timeout=40)
        return json.loads(run.stdout.strip().splitlines()[-1])
    except Exception:  # noqa: BLE001
        return None


def app_version() -> str | None:
    gradle = SELFENG_DIR / "web/android/app/build.gradle"
    try:
        found = re.search(r'versionName "([^"]+)"', gradle.read_text(encoding="utf-8"))
        return found.group(1) if found else None
    except OSError:
        return None


def collect() -> str:
    return status.format_status(status.host_metrics(), check_backend(), check_frontend(), check_inner(), app_version())


def telegram(method: str, **params) -> dict:
    data = urllib.parse.urlencode({key: json.dumps(value) if isinstance(value, (list, dict)) else value
                                   for key, value in params.items()}).encode()
    with urllib.request.urlopen(f"{API}/{method}", data=data, timeout=70) as response:
        return json.loads(response.read())


def main() -> None:
    if not TOKEN:
        sys.exit("TELEGRAM_BOT_TOKEN is not set in ~/.selfeng-monitor.env")
    admins = status.admin_ids(ENV.get("TELEGRAM_CHAT_ID"), ENV.get("TELEGRAM_ADMIN_IDS"))
    telegram("setMyCommands", commands=[{"command": "status", "description": "Server holati (admin)"}])
    offset = 0
    while True:
        try:
            updates = telegram("getUpdates", offset=offset, timeout=50, allowed_updates=["message"])
        except (urllib.error.URLError, TimeoutError, OSError, ValueError):
            time.sleep(5)
            continue
        for update in updates.get("result", []):
            offset = update["update_id"] + 1
            message = update.get("message") or {}
            if time.time() - message.get("date", 0) > 120:
                continue  # skip commands queued while the bot was down
            try:
                reply = status.handle_message(message, admins, collect)
                if reply:
                    telegram("sendMessage", chat_id=message["chat"]["id"], text=reply, parse_mode="HTML",
                             disable_web_page_preview="true")
            except Exception as exc:  # noqa: BLE001 - keep polling
                print(f"status-bot: {type(exc).__name__}: {exc}", file=sys.stderr)


if __name__ == "__main__":
    main()
