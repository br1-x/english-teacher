# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Repository guidance

SelfENG is a personal English and IELTS tutor. Multiple learners share one installation through login accounts. SQLite stores
credentials, revocable sessions and each learner’s separate profile and progress.
Require get_current_user on learning APIs and scope private records by user.id.

## Structure

- `web/`: the only frontend, built with React, TypeScript, Vite and Tailwind.
- `backend/`: FastAPI, SQLAlchemy, Alembic, AI providers and learning services.
- `backend/tests/`: pytest regression suite. Preserve tests during cleanup.
- `backend/scripts/`: manual checks for external content sources.
- `third_party/`: attribution and licenses; preserve these files.
- `docs/SETUP.md`: Windows/Linux installation and development instructions.

## Commands

Run from the repository root unless stated otherwise:

```sh
docker compose up -d --build backend
docker compose exec -T backend pytest -q
npm --prefix web ci
npm --prefix web run build
docker compose logs -f backend
```

Run a single backend test file:
```sh
docker compose exec -T backend pytest -q tests/test_grading.py
```

Run reading vocabulary matching tests (requires Node.js 22.18+):
```sh
node --experimental-strip-types --test web/tests/reading-vocabulary.test.ts
```

Copy `.env.example` to `.env` and configure an AI provider before starting.
Ollama is optional and requires `--profile ollama`; Groq and Mistral use API keys.
The app is at `/`; legacy `/app/...` URLs redirect to root routes. There is no legacy frontend.
Speaking Part 1 (`/practise/speaking`, `routers/speaking.py`) reuses the shared TTS and Whisper
transcription services; keep them shared with Listening. Transcription (`services/stt.py`) uses Groq
Whisper by default with local faster-whisper as the fallback.

For native (non-Docker) development see `docs/SETUP.md#native-development-without-docker`.
API docs are at `http://localhost:8000/docs` when the backend is running.

## Architecture

**Backend** (`backend/`) is FastAPI with async SQLAlchemy over SQLite (WAL mode). `main.py` mounts all routers, serves the built React app from `backend/frontend/` (populated by `npm run build`), and applies Alembic migrations at startup.

- `routers/` — thin HTTP layer; each router delegates to `services/` and `crud.py`.
- `services/` — business logic (placement, vocabulary, grammar, writing, TTS, STT, reading vocabulary, statistics).
- `crud.py` — all database reads/writes; `crud.check_answer` is the grading source of truth.
- `deps.py` — `get_current_user` resolves the learner from a cookie-backed server-side session (SHA-256 token hash in `AuthSession`). All learning endpoints must depend on it and scope queries by `user.id`.
- `config.py` — `Settings` (pydantic-settings); `LLM_PROVIDER` selects among groq/mistral/openrouter/dahl/intern/ollama.
- `services/diagnostic.py` — legacy fixed assessment; kept for regression tests only. Live onboarding uses `services/placement.py`.

**Frontend** (`web/`) is React + TypeScript + Vite + Tailwind. Features live under `web/src/features/` (auth, dashboard, vocabulary, grammar, reading, listening, writing, quiz, coach, etc.). `backend/frontend/` is the empty build output directory, not a source tree — the real source is `web/`.

## Change rules

- User documentation and setup templates are in English. The learning UI is
  currently in Uzbek with English exercises. Match existing code conventions.
- Never commit `.env`, API keys, learner databases, downloaded content or models.
- Keep npm's `web/package-lock.json` as the single frontend dependency lock.
- Use Alembic for schema changes and keep migrations aligned with models.
  Startup applies migrations automatically; test upgrades against a scratch DB.
- `crud.check_answer` is the backend grading source of truth; shared quiz grading
  in `web/src/features/quiz/grade.ts` must remain consistent with it.
- Placement and Grammar answer keys stay on the server. Listening transcripts
  are available after submission. Preserve retry/idempotency behavior.
- `services/diagnostic.py` is a legacy fixed assessment kept for its regression
  tests; live onboarding uses `services/placement.py` and AI-generated exercises.
- Verify Python changes with pytest and frontend changes with `npm run build`.
  Do not change learner progress merely to test a feature.
