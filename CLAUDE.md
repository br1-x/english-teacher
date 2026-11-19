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

Copy `.env.example` to `.env` and configure an AI provider before starting.
Ollama is optional and requires `--profile ollama`; Groq and Mistral use API keys.
The app is at `/`; legacy `/app/...` URLs redirect to root routes. There is no legacy frontend or
Speaking module. Keep shared TTS and Listening transcription services.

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
