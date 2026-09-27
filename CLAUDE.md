# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-user, locally-hosted AI IELTS tutor for one student ("Doniyor", target Band 7+). FastAPI backend proxies a local Ollama LLM, adds persistent learning state in SQLite, and serves a build-free vanilla-JS frontend. Runs entirely from `docker compose`.

**All comments, docstrings, README, and user-facing strings are in Uzbek.** Match this — a new English docstring in `backend/` is out of place. Code identifiers are English.

## Commands

```bash
cp .env.example .env                 # required before first run
docker compose up -d --build
docker compose exec ollama ollama pull qwen2.5:7b-instruct   # ~4.7 GB, one time
```

Then: `http://localhost:8000` (UI, served by FastAPI) and `http://localhost:8000/docs` (OpenAPI).

```bash
docker compose logs -f backend                      # THE debugging surface
docker compose exec backend bash
docker compose exec ollama ollama list
docker compose up -d --build backend                # after requirements.txt changes
docker compose restart backend                      # after .env changes
```

Smoke-test the LLM path without the browser:

```bash
curl -X POST http://localhost:8000/api/ai/chat \
  -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"Present Perfect nima?"}]}'
```

**Tests** live in `backend/tests/` and cover the pure logic — grading, SRS scheduling, the marker parsers, the exam-driven planner (~300 test functions across eleven files; more once `parametrize` expands). They need no services and run in under a second:

```bash
docker compose exec backend pytest -q
docker compose exec backend pytest tests/test_grading.py -k short_answer          # one area
docker compose exec backend pytest tests/test_srs.py::test_first_success_is_one_day   # one test
```

`backend/pytest.ini` sets `testpaths = tests` and `--strict-markers` (a misspelled marker fails rather than being silently skipped); `tests/conftest.py` puts `backend/` on `sys.path`, which is why imports are bare (`from crud import ...`) and the tests only run from `backend/`.

There is no linter config and no CI. Beyond the unit tests, verify by exercising endpoints (`/docs`, `curl`, `/api/health`) against a running stack.

### Database migrations (Alembic)

`schema` changes go through Alembic — `Base.metadata.create_all` (called by `init_db()` at startup) can only create *missing tables*, never alter existing ones.

```bash
docker compose exec backend alembic current
docker compose exec backend alembic revision --autogenerate -m "add module to test_results"
docker compose exec backend alembic upgrade head
```

`alembic/env.py` reads the URL from `config.py`, not `alembic.ini`, and rewrites `sqlite+aiosqlite` → `sqlite` to run synchronously. `render_as_batch=True` is **required** — SQLite cannot `ALTER TABLE` constraints, so batch mode recreates the table.

The single initial revision `0001` was hand-written (the live DB already had the tables, so autogenerate would have produced an empty migration). To confirm it still matches `models.py`, run against a scratch file, never the live DB:

```bash
docker compose exec -T backend bash -c \
  'DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic upgrade head && \
   DATABASE_URL=sqlite+aiosqlite:////tmp/scratch.db alembic check'
```

`alembic check` must print "No new upgrade operations detected".


### Running the backend outside Docker

Works, but `config.py` defaults to container paths (`/app/data`, `/app/frontend`, `/web_dist`). Set `DATA_DIR`, `MEDIA_DIR`, `TTS_CACHE_DIR`, `FRONTEND_DIR`, `WEB_DIST_DIR`, `DATABASE_URL`, and `OLLAMA_BASE_URL=http://localhost:11434` first, and install `backend/requirements.txt` locally (~2 GB of torch-adjacent deps via faster-whisper). Docker is the supported path.

## Architecture

### Request flow — the streaming chat endpoint

`POST /api/ai/chat/stream` (`backend/routers/ai.py`) is the core of the app:

1. Persist the user message, find/create the conversation.
2. `crud.build_learning_context()` gathers weak areas, plan day, skill accuracy, due vocabulary, recent tests.
3. `prompts.build_system_prompt()` assembles the system prompt; history is appended.
4. Stream from Ollama, run each delta through `TestStreamParser`, and emit an **NDJSON** line per event.
5. Persist the assistant message (prose + optional test payload) and emit `done`.

Event types the frontend switches on: `start` (carries `conversation_id`), `text` (append `delta`), `test` (render interactive quiz), `done`, `error`. Errors after the first byte cannot change the HTTP status — they arrive as an `error` event. This is why `/api/ai/chat` (non-streaming) also exists, for curl and simple callers.

### The `[[TEST]]` contract

The model emits quiz JSON between literal `[[TEST]]` / `[[/TEST]]` markers, not in a ```json fence — the model uses fences for ordinary prose, so they can't be reliably distinguished. **Do not change these markers** without changing them in three places at once: `prompts/system_prompt.py` (`QUIZ_OPEN`/`QUIZ_CLOSE`, injected into the prompt via `TEST_OPEN_PLACEHOLDER`), `MarkerStreamParser` (via `QUIZ_MARKERS`), and the frontends. The same applies to `[[LESSON]]` (`LESSON_MARKERS`, rendered by `LessonCard`, not by `TestStreamParser`).

`MarkerStreamParser` exists because a marker can be split across two stream deltas (`"...[[TE"` + `"ST]]..."`). It holds back any trailing partial-marker suffix and re-feeds it. Streaming code that touches marker boundaries must go through it. It takes the marker pairs as a constructor argument (`CHAT_MARKERS` for the chat stream); `TestStreamParser` is a thin subclass pinned to `(QUIZ_MARKERS,)` for callers that only speak tests.

Malformed JSON is repaired (`_repair_json`), then validated (`_validate_payload`). If it still fails, the raw text is emitted as prose rather than dropped — content must never silently disappear.

### Duplicated answer-checking — a real invariant

`check_answer` in `backend/crud.py` is the source of truth, and **two** frontends reimplement it: `checkAnswer` in the legacy `frontend/app.js`, and `checkAnswer` in `web/src/features/quiz/grade.ts` (which also mirrors `_normalize` and `_canonical_tfng` as `normalize` / `canonicalTfng`). The rules: `drag_drop`/`matching_headings` compare as unordered dicts, `true_false_not_given` is canonicalised to three states first, `fill_blank`/`multiple_choice`/`true_false` are normalized string equality, `short_answer` passes at ≥60% keyword hits. The frontends grade instantly for UX; the backend re-grades on `POST /api/progress/tests` to store results. **Change one, change all three** — otherwise the score on screen and the score in the DB diverge. The legacy `app.js` copy is the least complete (no `matching_headings`, no TFNG canonicalisation) because its renderer never produced those questions; `grade.ts` matches the backend.

### The `[[LESSON]]` block

`[[LESSON]]`/`[[/LESSON]]` is the third marker pair (after `[[TEST]]` and `[[FEEDBACK]]`), carrying an interactive teaching block: hook → rule → examples → an active-recall quiz → mnemonic → pitfall. It exists separately from `[[TEST]]` because `_validate_payload` requires `questions` and would discard a lesson payload.

One parser handles both: `MarkerStreamParser(pairs)` buffers partial-marker suffixes across several pairs at once, and `TestStreamParser` is now a thin subclass pinned to `(QUIZ_MARKERS,)` so existing callers and tests keep their behaviour. `routers/ai.py` emits `{"type": "lesson", "data": {...}}` and validates each block with its own validator (`parse_lesson_json` vs `parse_test_json`) — a malformed lesson falls back to prose, like a malformed test.

`recall.questions` deliberately reuses the `[[TEST]]` question contract: one renderer, one grader, no second code path. The React `LessonCard` **hides the mnemonic and pitfall until the recall quiz is graded** — that is the point of the feature, not a styling choice. A lesson with no `recall` renders fully with nothing locked.

The legacy `app.js` has no lesson card; it converts the payload to markdown via `renderLessonAsText` so the content still reaches users of the old UI. It does **not** re-render the recall quiz as an interactive test — that would open a second grading path.

### Async session handling in streams

The session from `Depends(get_session)` is **not** usable inside the streaming generator — FastAPI may close it before the generator runs. Preparation (reading history, writing the user message) uses the injected session; writes inside `event_stream()` open a fresh `SessionLocal()`. The same pattern applies to any future streaming endpoint.

### Prompt layering

`build_system_prompt()` concatenates three layers: a static core (`_CORE`, identical every request so Ollama can reuse its prompt cache), a student profile, and a dynamic state block rendered from `build_learning_context()`. The core is filled with `.replace()`, **not `.format()`** — the embedded JSON examples contain braces that `.format()` would treat as placeholders. Layer 3 is what makes the tutor resume from the student's current state instead of starting cold. Debug it live at `GET /api/ai/system-prompt`.

Target budget: system prompt ~2200 tokens of `num_ctx=8192`, history ~1500, leaving ~2000 for the reply. Prompt additions are not free.

### Database

SQLite via `aiosqlite`, SQLAlchemy 2.0 declarative. `PRAGMA foreign_keys=ON` is set per-connection in `database.py` — SQLite defaults it **off**, and without it `ON DELETE CASCADE` silently does nothing. WAL mode lets progress writes land while a chat stream is open (without it: `database is locked`).

Eight tables: `users`, `conversations`, `messages`, `test_results`, `test_answers`, `vocabulary`, `skill_stats`, `study_plan`.

**Known landmine:** `init_db()` still calls `Base.metadata.create_all` at startup, which predates Alembic. On a *fresh* database `create_all` will build tables already containing any column a later migration adds, and `alembic upgrade head` then fails with "duplicate column name". Until `create_all` is removed (planned for the cutover), the rule is: on a fresh DB, `alembic stamp head` after first startup, or run `alembic upgrade head` *before* ever starting the app.

Two deliberate non-tables: **weak areas** are derived on read from `skill_stats.accuracy` (`crud.get_weak_areas`, threshold 75%, merged with the user's declared areas), and **the mistakes journal** is derived from `test_answers` where `is_correct = 0`. Don't add tables for either — duplicated state drifts.

- **SRS** (`crud.schedule_next_review`): simplified SM-2. quality <3 resets to a 1-day interval; otherwise 1 → 3 → `interval * ease`, capped at 180 days. `interval_days >= 21` marks the card `mastered`. `ease` follows the SM-2 formula, floored at 1.3.
- **Adaptive difficulty** (`crud._update_skill_stats`): 3 consecutive sessions at ≥85% raises `current_difficulty` one step (A2→B1→B2→C1), a session below 50% lowers it one.

### Auth

There is none. `deps.get_current_user` resolves/creates the single user named `settings.student_name` and provisions their 10-day plan and skill rows on first request. It's the one seam to change if real auth is ever added.

### Frontend — two of them, mid-migration

**Legacy (in production):** `frontend/index.html` + `frontend/app.js`, Tailwind via Play CDN, no build step, no framework. Served by FastAPI at `/` via a `StaticFiles` mount. This is what users see today and it still works — do not break it.

**Replacement (being built):** `web/` — React 19 + Vite 7 + TypeScript + Tailwind v4. An SPA in `web/` rather than `frontend/` because Vite requires `index.html` at its own root, which would collide with the legacy file.

```bash
cd web && npm install && npm run dev     # http://localhost:5173/
cd web && npm run build                  # tsc --noEmit && vite build -> web/dist
cd web && npm run typecheck              # tsc --noEmit alone
```

**It is still a shell.** `web/src/App.tsx` is the Phase-0 "are the wires connected?" screen: it calls `GET /api/health` via `web/src/api/client.ts` and renders a status row per subsystem. There is no routing and no feature UI yet — `react-router-dom` is installed but unused, and `/api` is the only backend call. Don't go looking for the chat/test UI in `web/`; it lives in `frontend/app.js` until Phase 4.

The Vite dev server proxies `/api` and `/ws` to `localhost:8000`, and `base` is `/app/` for builds only. (`/ws` has **no backend counterpart yet** — the proxy is there for the planned real-time voice channel.) In the container, `vite build` output is copied to **`/web_dist`** and served by `main.py` under `/app` — deliberately outside `/app`, because the `./backend:/app` bind mount would otherwise shadow it. There is no `web` service in compose; the image ships a multi-stage build (node:22-alpine → python:3.11-slim, which is why the build context is the repo root, not `./backend`). The Dockerfile uses `npm ci` when `package-lock.json` is present and falls back to `npm install` otherwise, and `.dockerignore` excludes `**/node_modules` so the host's (possibly foreign-platform) modules can't clobber the container install.

`/app/{path}` serves a real file if one exists and falls back to `index.html` otherwise, so client-side routing survives a refresh. Resolved paths are checked with `is_relative_to(_web_root)`, so `../` traversal can't escape `web_dist`. If `/web_dist` was never built, `/app` answers **503 with the expected path and the rebuild command** — deliberately not a 404, so the misconfiguration names itself instead of looking like a missing route. The legacy `/` mount and the `/app` routes are independent — each legacy surface gets deleted only once its React replacement lands.

**The `/` mount must stay last in `main.py`.** Mounting `/` before the routers would swallow `/api/...`. There's a fallback placeholder page when `index.html` is absent — keep the ordering intact when editing `main.py`.

State lives in one `state` object (conversation id, passage, `tests` Map, TTS blob cache). `app.js` also holds `SAMPLE_PASSAGES` — three offline IELTS reading texts for the co-pilot. When a passage is open, every message sends it as `extra_context`, and the mode flips to `reading`. TTS has a two-level cache: a `Map` of blob URLs in the browser, and hashed MP3s in `data/tts_cache/` on the server.

Drag-and-drop intentionally supports tap-to-select-then-tap-target as well as HTML5 drag, because `dragstart` doesn't fire on mobile browsers.

### Voice

STT (`services/stt.py`) is local faster-whisper, lazily loaded under a lock and warmed in the background at startup; audio decoding uses the bundled PyAV, so no system `ffmpeg`. **TTS (`services/tts.py`) is not local** — `edge-tts` calls Microsoft's free cloud endpoint and needs internet. Only `synthesize()` would need replacing to go fully offline (piper-tts), nothing else.

Both heavy startup jobs (Ollama model check/pull, Whisper warm-up) are background tasks — the API accepts requests immediately. `GET /api/health` reports per-subsystem status and returns `degraded` when Ollama is down or the model is missing.

## Configuration

Every tunable lives in `config.py` (`pydantic-settings`, `.env` at repo root). Don't hardcode values elsewhere — add a setting. Frontend equivalents live in `CONFIG` in `app.js`.

## Gotchas

- `docker-compose.yml` currently has the ollama `deploy:` block **active** with an NVIDIA GPU reservation. The README describes it as commented out — the file disagrees. On a machine without the NVIDIA container runtime, `docker compose up` fails on that service; comment the block out for CPU-only.
- The backend bind-mounts `./backend:/app` and `./frontend:/app/frontend:ro`. Frontend edits therefore need no rebuild, but **backend edits do *not* hot-reload** — the compose `backend` service sets no `command:` override and the Dockerfile `CMD` is `uvicorn main:app --host 0.0.0.0 --port 8000` with no `--reload`. Editing a `.py` file changes nothing until `docker compose restart backend`. (A comment in `docker-compose.yml` claims hot-reload; the CMD disagrees.) `requirements.txt` changes need `up -d --build backend`.
- Because `./backend:/app` hides everything the image put under `/app`, the built React SPA lives at `/web_dist`, outside the mount. Never move it back under `/app`; it will vanish silently and `/app` will 404.
- File-watchers are unnecessary but a re-`up` picks up `docker-compose.yml`/`.env` changes.
- Empty `backend/data/` and `backend/frontend/` directories are Docker artifacts from the bind mount, not source. Untracked and harmless; don't commit content into them.
- `data/` (SQLite, uploaded audio, TTS cache) is gitignored — never commit it, and it holds real student data.
- Default model is `qwen2.5:7b-instruct` on CPU: expect slow first tokens. Before blaming code, check `ollama list` and `docker compose ps` for `healthy`.
