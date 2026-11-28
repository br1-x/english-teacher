# Production deployment

This is a single-host deployment for a small group of learners. Deployment is
manual. The production Compose file does not publish a website or obtain a
domain. Put your own HTTPS reverse proxy in front of the loopback backend port.

## Prepare the host

Install Docker Engine and Compose. Copy the repository and configure `.env`
from `.env.example` with your AI provider credentials. Keep it private:

```sh
chmod 600 .env
mkdir -p data
```

The backend runs as UID/GID 1000 by default. Set `SELFENG_UID` and `SELFENG_GID`
in `.env` to the account that owns `data/` (check with `id -u` and `id -g`).
The directory and any existing files must be readable and writable by that
account. Do not make learner data world-writable. Keep `CORS_ORIGINS` blank for
the bundled frontend. Use an external AI provider, or explicitly configure a
reachable Ollama URL; this production file does not start Ollama.

Use the standalone production file, not an override of the development file:

```sh
docker compose -f docker-compose.production.yml config --quiet
docker compose -f docker-compose.production.yml build backend
docker compose -f docker-compose.production.yml up -d --wait
curl --fail http://127.0.0.1:8000/api/live
```

Stop a development backend using the same port before starting production.
`SELFENG_PORT` changes the loopback port. Source files are baked into the image;
editing the checkout requires rebuilding. Only `data/` is mounted. The root
filesystem is read-only and container logs rotate automatically.

## HTTPS and proxy

Forward your HTTPS site to `127.0.0.1:8000`. Forward streaming responses without
buffering, allow at least 300 seconds for AI requests, and limit request bodies
according to your audio upload requirements. Overwrite forwarded client-IP and
scheme headers at the trusted proxy. Add proxy-level request/connection limits,
especially for login, registration and expensive AI routes.

For example, a host-installed Caddy can use:

```caddyfile
your-domain.example {
    reverse_proxy 127.0.0.1:8000
}
```

Caddy manages certificates for a qualifying domain automatically; see
[automatic HTTPS](https://caddyserver.com/docs/automatic-https) and
[reverse proxy documentation](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy).
Configure DNS and ports 80/443 before starting it. This is an example, not a
running proxy supplied by this repository.

Secure cookies are forced on by the production file, so login requires HTTPS.
Do not expose port 8000 publicly: this deployment trusts forwarded headers from
the host proxy. Keep one Uvicorn worker and one backend replica: per-user locks
and authentication throttling are process-local. More workers require shared
locking/rate limits and a reviewed database deployment first.

## Backups and restore

SQLite uses WAL. Copying only a live `tutor.db` can lose committed records.
Create a consistent, verified snapshot with the SQLite backup API:

```sh
mkdir -p data/backups
docker compose -f docker-compose.production.yml exec -T backend python scripts/backup_database.py /app/data/tutor.db /app/data/backups/before-release.db
```

Use a new filename each time; existing backups are never overwritten. This
backs up accounts, sessions and progress. Also back up `data/media/`, other
generated content under `data/`, and the private `.env` separately. Keep
encrypted copies outside this host, restrict access, and test restoring them.
For a fully synchronized database/media backup, stop the backend during the
file copy. Never commit backups. See the [SQLite backup API](https://www.sqlite.org/backup.html).

Restore into a separate scratch directory first and run `PRAGMA integrity_check`
against the snapshot. For a real restore, stop the backend, preserve the entire
current `data/` directory, then restore the snapshot as `data/tutor.db` with its
matching media files. Do not reuse `tutor.db-wal` or `tutor.db-shm` from a
different database. Restore file ownership before starting the backend.

## Releases and verification

Before each release run the backend regression suite and frontend build. Back up
before starting a new image: startup automatically applies Alembic migrations.
Set `SELFENG_RELEASE` to a unique release tag before building, and keep the
previous image. Application rollback alone may be incompatible with a migrated
database; restore its matching pre-release backup when needed.

Verify HTTPS login/logout, two separate accounts, onboarding, Grammar,
Vocabulary, Reading, Listening audio/transcription, Writing and tutor streaming.
Use disposable accounts for acceptance checks, not real learner progress.

`/api/live` checks the app/database without contacting an AI provider and
returns 503 if the database is unavailable. `/api/health` requires login and
provides the existing provider/model status; do not use it as a frequent probe.
Monitor disk space, backup freshness, 5xx responses, AI quota and container logs:

```sh
docker compose -f docker-compose.production.yml ps
docker compose -f docker-compose.production.yml logs --tail=100 backend
```

Do not treat a healthy container as proof that external AI, speech services or
all user workflows are available. Public registration currently has no email
verification, password reset or administrator approval; add an access policy
before offering unrestricted public signup. Protect AI budget at the proxy and
provider account. This configuration is not a multi-host scaling solution.

## Deploying updates from a workstation

`scripts/deploy.sh` updates a host whose checkout is a plain copy (not a git
repository). It deploys committed work only:

```sh
scripts/deploy.sh                 # first run: FROM=<commit on the server> scripts/deploy.sh
PRUNE=1 scripts/deploy.sh         # also drop the Docker build cache afterwards
```

It reads the last deployed commit from `~/selfeng/.deployed-commit`, uploads
only the files changed since then (with a checksum check and retries), removes
deleted files, takes a verified database backup, rebuilds the backend and waits
for `/api/live`. `.env`, `data/` and the published APK are never touched.
Configure the host with `SERVER` and `SSH_KEY` (defaults live in
`scripts/remote.sh`).

`scripts/build-apk.sh` builds and publishes the Android APK. Gradle runs
detached on the build host and is polled, so a dropped SSH connection neither
stops the build nor leaves the script waiting.

<!-- prod note -->
