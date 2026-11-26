#!/usr/bin/env bash
# One-command SelfENG production deploy.
#
#   scripts/deploy.sh               deploy HEAD (committed work only)
#   FROM=<commit> scripts/deploy.sh override the last deployed commit
#   PRUNE=1 scripts/deploy.sh       also drop the Docker build cache afterwards
#
# The server checkout (~/selfeng) is not a git repository. The last deployed commit is kept in
# ~/selfeng/.deployed-commit; only files changed since then are uploaded (a few hundred kB instead of
# the whole tree), deleted files are removed, the database is backed up, the backend is rebuilt and
# the deploy waits until /api/live answers. `.env`, `data/` and the published APK are never touched.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="${APP_DIR:-selfeng}"
# shellcheck source=scripts/remote.sh
source "$ROOT/scripts/remote.sh"
cd "$ROOT"

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Commit or stash your changes first: only committed work is deployed." >&2
  exit 1
fi
HEAD_SHA="$(git rev-parse HEAD)"
FROM="${FROM:-$("${SSH[@]}" "cat ~/$APP_DIR/.deployed-commit 2>/dev/null" || true)}"
if [ -z "$FROM" ] || ! git cat-file -e "$FROM^{commit}" 2>/dev/null; then
  echo "Unknown last deployed commit '${FROM}'. Run again with FROM=<commit that is on the server>." >&2
  exit 1
fi
if [ "$(git rev-parse "$FROM")" = "$HEAD_SHA" ]; then
  echo "Server already runs $(git log --oneline -1)."
  exit 0
fi

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
git diff --name-only --diff-filter=d "$FROM" HEAD > "$WORK/changed"
git diff --name-only --diff-filter=D "$FROM" HEAD > "$WORK/deleted"
echo "==> $(git rev-list --count "$FROM..HEAD") commits, $(wc -l < "$WORK/changed") changed and $(wc -l < "$WORK/deleted") deleted files since ${FROM:0:7}"
git log --oneline "$FROM..HEAD" | sed 's/^/   /'

echo "==> 1/5 database backup"
"${SSH[@]}" "sudo -n docker exec selfeng-backend python scripts/backup_database.py /app/data/tutor.db \
  /app/data/backups/before-${HEAD_SHA:0:7}-\$(date +%Y%m%d-%H%M%S).db"

echo "==> 2/5 upload changed files"
"${SSH[@]}" "rm -f /tmp/selfeng-delta.tgz"  # never apply a stale archive from an earlier run
if [ -s "$WORK/changed" ]; then
  # The working tree matches HEAD for tracked files (checked above), so tar reads them directly.
  tar -czf "$WORK/delta.tgz" -T "$WORK/changed"
  ls -lh "$WORK/delta.tgz" | awk '{print "   " $5}'
  upload "$WORK/delta.tgz" /tmp/selfeng-delta.tgz
fi
upload "$WORK/deleted" /tmp/selfeng-deleted.txt

echo "==> 3/5 apply on the server"
"${SSH[@]}" bash -euo pipefail -s "$APP_DIR" <<'REMOTE'
cd "$HOME/$1"
[ -s /tmp/selfeng-delta.tgz ] && tar -xzf /tmp/selfeng-delta.tgz
while IFS= read -r path; do
  case "$path" in ''|.env*|data/*|*/selfeng.apk) continue ;; esac
  rm -f -- "$path"
done < /tmp/selfeng-deleted.txt
rm -f /tmp/selfeng-delta.tgz /tmp/selfeng-deleted.txt
REMOTE

echo "==> 4/5 rebuild backend"
"${SSH[@]}" "cd ~/$APP_DIR && sudo -n docker compose up -d --build backend 2>&1 | tail -3"

echo "==> 5/5 health check"
"${SSH[@]}" bash -euo pipefail -s "$APP_DIR" "$HEAD_SHA" <<'REMOTE'
for _ in $(seq 1 60); do
  if curl -fsS -o /dev/null http://127.0.0.1:8000/api/live; then
    version="$(sudo -n docker exec selfeng-backend python -c "import sqlite3; print(sqlite3.connect('/app/data/tutor.db').execute('select version_num from alembic_version').fetchone()[0])")"
    echo "   live, database at migration $version"
    echo "$2" > "$HOME/$1/.deployed-commit"
    exit 0
  fi
  sleep 3
done
echo "Backend did not come up; recent logs:" >&2
sudo -n docker logs --tail 40 selfeng-backend >&2
exit 1
REMOTE

if [ "${PRUNE:-0}" = "1" ]; then
  "${SSH[@]}" "sudo -n docker builder prune -af | tail -1; sudo -n docker image prune -f | tail -1"
fi
echo "Deployed $(git log --oneline -1)"
