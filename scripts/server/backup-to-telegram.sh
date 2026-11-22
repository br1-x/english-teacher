#!/usr/bin/env bash
# Every 6 hours: consistent SQLite backup -> zip -> send to the admin Telegram chat -> delete the local copies
# once Telegram confirms delivery. If sending fails, the .db stays in data/backups (backup-db.sh keeps 14).
#
# Needs ~/.selfeng-monitor.env with TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID (same bot as /status).
# Install (cron, every 6 hours: 07:15, 13:15, 19:15, 01:15 Tashkent):
#   15 2,8,14,20 * * * /home/ubuntu/selfeng/scripts/server/backup-to-telegram.sh >> /home/ubuntu/selfeng-backup.log 2>&1
set -euo pipefail

ENV_FILE="${ENV_FILE:-$HOME/.selfeng-monitor.env}"
BACKUP_DIR="${BACKUP_DIR:-/home/ubuntu/selfeng/data/backups}"
TOKEN="$(grep -E '^TELEGRAM_BOT_TOKEN=' "$ENV_FILE" | cut -d= -f2-)"
CHAT="$(grep -E '^TELEGRAM_CHAT_ID=' "$ENV_FILE" | cut -d= -f2-)"
[ -n "$TOKEN" ] && [ -n "$CHAT" ] || { echo "$(date -u +%FT%TZ) telegram backup: token or chat id missing"; exit 1; }

# 1. Consistent backup inside the container (integrity-checked); prints "backup ok: /app/data/backups/<name> <bytes> bytes".
line="$("$(dirname "$0")/backup-db.sh" | grep '^backup ok:')"
name="$(basename "$(echo "$line" | awk '{print $3}')")"
db="$BACKUP_DIR/$name"
zip="/tmp/selfeng-${name%.db}.zip"

# 2. Zip it (no zip binary on the server, so Python's zipfile).
sudo python3 - "$db" "$zip" <<'PY'
import os, sys, zipfile
db, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    archive.write(db, os.path.basename(db))
PY
sudo chown "$(id -u):$(id -g)" "$zip"
trap 'rm -f "$zip"' EXIT

size=$(stat -c %s "$zip")
if [ "$size" -gt $((49 * 1024 * 1024)) ]; then
  curl -s -m 30 "https://api.telegram.org/bot$TOKEN/sendMessage" --data-urlencode "chat_id=$CHAT" \
    --data-urlencode "text=⚠️ SelfENG baza zaxirasi $((size / 1024 / 1024)) MB — Telegram chegarasidan katta, serverda qoldi: $name" >/dev/null
  echo "$(date -u +%FT%TZ) telegram backup: $name too large ($size bytes), kept on server"
  exit 1
fi

# 3. Send; delete local copies only after Telegram confirms ("ok":true).
caption="🗄 SelfENG baza zaxirasi · $(date -u -d '+5 hours' '+%Y-%m-%d %H:%M') (Toshkent)
$name · $(awk -v b="$size" 'BEGIN { printf "%.1f MB", b / 1048576 }') zip · integrity ok"
response="$(curl -s -m 120 -F "chat_id=$CHAT" -F "caption=$caption" -F "document=@$zip" \
  "https://api.telegram.org/bot$TOKEN/sendDocument" || true)"
if echo "$response" | grep -q '"ok":true'; then
  sudo rm -f "$db"
  echo "$(date -u +%FT%TZ) telegram backup: sent $name ($size bytes zipped), local copy deleted"
else
  echo "$(date -u +%FT%TZ) telegram backup: sending $name failed, kept on server: $(echo "$response" | head -c 200)"
  exit 1
fi
