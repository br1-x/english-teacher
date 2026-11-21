#!/usr/bin/env bash
# Checks the public site and disk; alerts once on failure and once on recovery via Telegram.
# Telegram is optional: put TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in ~/.selfeng-monitor.env
set -uo pipefail
URL="${URL:-https://selfeng.duckdns.org/api/live}"
STATE="$HOME/.selfeng-monitor.state"
LOG="$HOME/selfeng-monitor.log"
[ -f "$HOME/.selfeng-monitor.env" ] && . "$HOME/.selfeng-monitor.env"

notify() {
  echo "$(date -u +%FT%TZ) $1" >> "$LOG"
  [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${TELEGRAM_CHAT_ID:-}" ] || return 0
  curl -s -m 10 -o /dev/null "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" --data-urlencode "text=SelfENG: $1"
}

problems=()
# Two tries so one dropped packet does not page anyone.
if ! curl -sf -m 15 "$URL" >/dev/null && ! { sleep 5; curl -sf -m 15 "$URL" >/dev/null; }; then
  local_ok=$(curl -sf -m 5 http://127.0.0.1:8000/api/live >/dev/null && echo yes || echo no)
  problems+=("sayt javob bermayapti ($URL); backend lokal: $local_ok")
fi
disk=$(df --output=pcent / | tail -1 | tr -dc '0-9')
[ "${disk:-0}" -ge 90 ] && problems+=("disk ${disk}% to'lgan")

previous=$(cat "$STATE" 2>/dev/null || echo ok)
if [ ${#problems[@]} -gt 0 ]; then
  current="${problems[*]}"
  [ "$current" != "$previous" ] && notify "❌ $current"
  echo "$current" > "$STATE"
else
  [ "$previous" != "ok" ] && notify "✅ tiklandi (oldin: $previous)"
  echo ok > "$STATE"
fi
