#!/usr/bin/env bash
# Hourly disk usage snapshot, so growth can be traced to a directory instead of guessed.
# One line per run in ~/disk-usage.log (MB): used_total containerd docker data media gradle apk tmp journal
# Install (cron): 5 * * * * /home/ubuntu/selfeng/scripts/server/disk-watch.sh
set -uo pipefail
LOG="${LOG:-$HOME/disk-usage.log}"
mb() { sudo du -xsm "$1" 2>/dev/null | cut -f1 || echo 0; }
used=$(df -m --output=used / | tail -1 | tr -d ' ')
echo "$(date -u +%FT%TZ) used=${used} containerd=$(mb /var/lib/containerd) docker=$(mb /var/lib/docker)" \
     "data=$(mb /home/ubuntu/selfeng/data) media=$(mb /home/ubuntu/selfeng/data/media)" \
     "gradle=$(mb /home/ubuntu/.gradle) apk=$(mb /home/ubuntu/apk-build-ci) tmp=$(mb /tmp) journal=$(mb /var/log/journal)" >> "$LOG"
# Keep about two months of hourly lines.
tail -n 1500 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
