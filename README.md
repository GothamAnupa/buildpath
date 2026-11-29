# BuildPath

AI Project Execution Companion — turns a project idea into a personalised, day-wise roadmap and adaptively re-plans it as you work. *(BuildPath is a temporary name.)*

See [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for requirements, architecture, schema, API and phases.

## Repo
| Path | Contents |
|---|---|
| `backend/` | FastAPI + SQLAlchemy 2.0 async + Alembic |
| `mobile/` | Flutter (Android) with Riverpod |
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

## Mobile
```bash
cd mobile
flutter pub get
flutter analyze && flutter test
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8000/api/v1
```

## Configuration
Copy `.env.example` → `backend/.env`. Supabase and Gemini credentials are pending; the backend starts and passes tests without them. Never commit real credentials.
