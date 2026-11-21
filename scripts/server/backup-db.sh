#!/usr/bin/env bash
# Nightly consistent SQLite backup of the learner database; keeps the newest 14.
set -euo pipefail
CONTAINER="${CONTAINER:-selfeng-backend}"
KEEP="${KEEP:-14}"
sudo docker exec -i "$CONTAINER" python3 - "$KEEP" <<'PY'
import glob, os, sqlite3, sys, time
keep = int(sys.argv[1])
os.makedirs('/app/data/backups', exist_ok=True)
target = time.strftime('/app/data/backups/tutor-%Y%m%d-%H%M.db')
source = sqlite3.connect('/app/data/tutor.db')
copy = sqlite3.connect(target)
source.backup(copy)
copy.close()
assert sqlite3.connect(target).execute('pragma integrity_check').fetchone()[0] == 'ok'
for old in sorted(glob.glob('/app/data/backups/tutor-*.db'))[:-keep]:
    os.remove(old)
print('backup ok:', target, os.path.getsize(target), 'bytes')
PY
