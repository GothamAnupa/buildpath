# BuildPath (AI Project Execution Companion)

Android app that turns project ideas into personalised roadmaps and **adaptively re-plans** around what the user actually completes. Full plan: `docs/IMPLEMENTATION_PLAN.md` (source of truth for scope, schema, API).

## Stack
Flutter/Dart (Riverpod, go_router, dio) · Python 3.12+/FastAPI · SQLAlchemy 2.0 async + asyncpg + Alembic · Supabase (Postgres + Auth) · Gemini Flash · flutter_local_notifications.

## Layout
- `backend/app/` — `api/v1` routers, `core` (config, security, errors), `db`, `models`, `schemas`, `services`, `scheduler` (pure engine), `ai`.
- `backend/tests/` — pytest. `backend/alembic/` — migrations.
- `mobile/lib/` — `core`, `data`, `domain`, `features/*`, `notifications`.

## Commands
- Backend (from `backend/`): `python -m venv .venv`, `pip install -e ".[dev]"`, `pytest`, `ruff check .`, `uvicorn app.main:app --reload`
- Mobile (from `mobile/`): `flutter pub get`, `flutter analyze`, `flutter test`

## Rules
- **Secrets**: all keys live in git-ignored `.env`; the app only ever holds the Supabase anon key + user JWT. Never commit credentials.
- **Scheduler**: deterministic, no AI inside. AI never owns dates. User-created tasks may be rescheduled but never deleted, and their content never changed without explicit user approval.
- **V1 is online-first.** Offline sync and GitHub integration are V2 — do not build them.
- **Phase by phase**: implement one phase at a time, stop at the review gate. Every core feature needs automated tests before the phase is done. Gemini is mocked in CI.
- Error body shape: `{code, message, details}`.

## Status
Phase 0 (foundations) done once scaffold + tests pass. Supabase integration pending credentials.
