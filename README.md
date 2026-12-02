# BuildPath

AI Project Execution Companion — turns a project idea into a personalised, day-wise roadmap and adaptively re-plans it as you work. *(BuildPath is a temporary name.)*

See [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for requirements, architecture, schema, API and phases.

## Repo
| Path | Contents |
|---|---|
| `backend/` | FastAPI + SQLAlchemy 2.0 async + Alembic |
| `web/` | React + TypeScript + Tailwind web app (current client) |
| `mobile/` | Flutter (Android) — preserved, frozen until the web track is done |
| `supabase/` | RLS policies / seed (later phases) |
| `docs/` | Plan and ADRs |

## Backend
```bash
cd backend
python -m venv .venv && source .venv/Scripts/activate   # Windows Git Bash; use .venv\Scripts\Activate.ps1 in PowerShell
pip install -e ".[dev]"
cp ../.env.example .env      # then edit; .env is git-ignored
pytest
uvicorn app.main:app --reload   # http://localhost:8000/api/v1/health
```
Migrations: `alembic upgrade head` (needs `DATABASE_URL`).

## Web (current focus)
```bash
cd web
npm install
cp .env.example .env.local   # VITE_API_BASE_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (publishable key; .env.local is git-ignored)
npm run dev                  # http://localhost:5173 (backend on :8000)
npm run lint && npm run typecheck && npm test && npm run build
```
Supabase: add `http://localhost:5173/auth/callback` (and your deployed origin) under Authentication > URL Configuration > Redirect URLs; enable the Google provider if you want Google sign-in.
Backend CORS: allowed origins come from `CORS_ORIGINS` (comma-separated, default `http://localhost:5173,http://127.0.0.1:5173`).

## Mobile (preserved, not under active development)
```bash
cd mobile
flutter pub get
flutter analyze && flutter test
flutter run   --dart-define=API_BASE_URL=http://10.0.2.2:8000/api/v1   --dart-define=SUPABASE_URL=https://<ref>.supabase.co   --dart-define=SUPABASE_ANON_KEY=<publishable/anon key>
```
Google sign-in: enable the Google provider in Supabase (Authentication > Providers) and add
`com.buildpath.buildpath://login-callback` to Authentication > URL Configuration > Redirect URLs.

## Configuration
Copy `.env.example` → `backend/.env`. Supabase and Gemini credentials are pending; the backend starts and passes tests without them. Never commit real credentials.
