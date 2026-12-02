# BuildPath — Implementation Plan (PRD, Architecture, Schema, API, Structure, Phases)

> **Strategy update (2026-12): web-first.** Development now targets a responsive React + TypeScript + Tailwind web app (`web/`) on the existing FastAPI + Supabase backend. The Flutter Android app (`mobile/`) is **preserved, not deleted**, and resumes after the web MVP (see "Android track"). Sections below are updated accordingly; completed backend work is reused unchanged.

## Context
Students, developers and self-learners start projects and stall. Existing AI tools generate a roadmap once and then go stale. BuildPath's differentiator is **adaptive execution**: the plan re-shapes itself around what the user actually completes.

### Status
| Item | State |
|---|---|
| Phase 0: backend foundations (FastAPI, SQLAlchemy async, Alembic, JWT/JWKS auth, health, CI) | Done, pushed |
| Phase 1 backend: `profiles` table + RLS, `GET/PATCH /me`, validation, tests (34 pass) | Done, migration `0002` applied |
| Phase 1 Flutter UI (auth + onboarding, 27 tests) | Done in code; frozen, not yet verified on a device; **not modified by the web work** |
| Phase 1W: web authentication + onboarding | **Current** |

## Locked decisions
| # | Decision |
|---|---|
| 1 | Temporary app name: **BuildPath** (Android package `com.buildpath.app`, easy to rename later) |
| 2 | **Gemini Flash** for all AI calls (cost-minimizing); model name is an env setting |
| 3 | Backend DB access: **SQLAlchemy 2.0 async + asyncpg**, Alembic for migrations |
| 4 | Scheduler may **reschedule** user-created tasks but never delete them, and never change their content without approval |
| 5 | All API keys (Gemini, Supabase service role) **server-side only**; clients (web and mobile) hold only the Supabase publishable/anon key + user JWT |
| 6 | **Personalized notifications** included in MVP. On web: in-app reminders + browser Notification API while the app is open; Web Push (service worker) is a later phase. Flutter local notifications return with the Android track. *(adapted for web-first; confirm)* |
| 7 | **Offline sync and GitHub integration deferred to V2** (MVP is online-first) |
| 8 | Implement **phase by phase**, with a review gate between phases |
| 9 | **Automated tests for every core feature**, required for each phase's exit |
| 10 | Plan saved to `docs/IMPLEMENTATION_PLAN.md` |
| 11 | **Web-first**: build the React + TypeScript + Tailwind CSS web app first; Flutter Android is preserved and resumes afterwards |
| 12 | Web stack: Vite, React, TypeScript (strict), Tailwind CSS, React Router, TanStack Query, `@supabase/supabase-js`, Vitest + Testing Library |
| 13 | The backend is the single data path for both clients; web talks to Supabase only for authentication |

Also: solo-built MVP (~8 weeks), responsive web first (mobile-width layouts are first-class), deterministic scheduler + Gemini assist, FastAPI on a free-tier host, single active project in v1 (`project_id` on all rows keeps multi-project open).

---
## 1. Product Requirements

### Personas
Student (capstone, fixed deadline, 1-2 h/day) · Developer (portfolio/side project, irregular time) · Self-learner (learns a stack by building, needs resources per task).

### Core flow
Sign up → onboarding (idea, goal, skill level, stack, deadline, hours/day, working days, reminder time) → AI roadmap (phases → milestones → day-wise tasks) → review/edit → daily "Today" view → complete/skip tasks → missed work triggers **adaptive re-plan** → dashboard → complete/archive.

### Functional requirements (MVP)
| # | Feature | Requirements |
|---|---|---|
| F1 | Roadmap generation | Gemini Flash returns structured JSON (phases, milestones, tasks with estimate in minutes, dependencies, type, priority). Pydantic-validated with one repair retry. User can regenerate or edit before accepting. |
| F2 | Day-wise tasks | Scheduler maps tasks onto calendar days using capacity. Today / Upcoming / Overdue views. Users can add their own tasks. |
| F3 | Dashboard | % complete, current milestone, streak, planned-vs-actual, days remaining, projected finish. |
| F4 | **Adaptive scheduling** | See 1.1. |
| F5 | Resources & guidance | Per-task AI explanation + suggested links (labelled "AI-suggested, unverified"). Generated on demand, cached in DB. |
| F6 | Personalized notifications | See 1.2. |
| F7 | Auth & history | Supabase Auth (email+password, Google), project list, archived/completed projects, re-open. |

### 1.1 Adaptive engine
Triggers: app open on a new day with overdue work, manual "Re-plan", capacity/deadline change.
Pure, deterministic Python module (no AI inside):
1. **Carry-over:** unfinished tasks return to the pool preserving dependency order.
2. **Velocity:** rolling actual/estimated ratio (last 7 days, clamped 0.5-2.0) rescales remaining estimates.
3. **Capacity fill:** re-pack the pool onto future working days by priority, dependencies, daily capacity.
4. **Deadline check:** if projected finish > deadline: (a) propose deferring `nice` AI-generated tasks, (b) suggest more hours/day, (c) suggest extending the deadline. Must-haves are never silently dropped.
5. **Buffer:** reserve ~10-15% buffer before the deadline.
6. **Output:** a `replan` record with a diff (moved / deferred / flagged tasks, new projected finish, reason codes). Pure carry-over auto-applies; anything else needs **Apply**. Gemini Flash turns reason codes into a friendly explanation (failure-tolerant).

**User-created task rules (decision 4):**
- May be moved to a different date (rescheduling) by the engine.
- Never deleted by the engine. If they cannot fit before the deadline they stay `pending` and are flagged `unscheduled`, surfaced in the diff.
- Content (title/description/estimate) is never changed by the engine. A suggested change is stored as a `proposed_change` in the replan diff and applied only after explicit user approval.
- Same approval rule applies to AI-suggested edits of any task content.

Rule: AI never owns dates. Gemini writes content; the engine owns scheduling.

### 1.2 Personalized notifications
- User-chosen daily reminder time, working days respected, quiet hours (already stored on `profiles`).
- Content personalized from live data: today's task count and first task title, streak at risk, overdue count, milestone due soon, "re-plan available" prompt.
- Tone/frequency adapts: after 3 ignored days, shift to a gentler single nudge; after a streak milestone, a congratulation.
- The content builder is a pure, unit-tested function (`notification-context` API data -> message), shared in spirit by both clients.
- **Web:** in-app reminder banner plus the browser Notification API (permission requested at a meaningful moment, never on load) while the app is open. Reliable background delivery needs Web Push (service worker + VAPID keys); planned after the web MVP.
- **Android track:** `flutter_local_notifications`, scheduling the next 7 days locally, re-registering after reboot, handling Android 13+ permission and exact-alarm limits, timezone-aware.
- Server-side push (FCM) remains out of scope (V2).

### Non-functional
- Roadmap generation ≤ 30 s with progress UI; other calls p95 < 500 ms.
- Per-user quotas (e.g. 5 generations/day, 20 explanations/day) to cap Flash spend.
- RLS on all tables as a backstop; secrets never in the app or repo.
- Only idea/stack text sent to Gemini; no PII in prompts.

### Out of scope (V1 → V2)
Offline task completion/sync, GitHub integration, iOS, multiple concurrent projects, teams, FCM push, payments, link verification.

### Success metrics
D7 retention, % tasks done on planned day, re-plan acceptance rate, projects reaching 100%.

---
## 2. System Architecture

```
Web app (React + TS + Tailwind, online-first)  <- PRIMARY, built first
  ├─ React Router (guards), TanStack Query (server state)
  ├─ supabase-js (login → JWT, session in browser storage)  [publishable key only]
  ├─ fetch client adds Bearer JWT, uniform {code,message,details} errors
  └─ in-app + Notification API reminders
Flutter app (Android, online-first)             <- preserved, resumes after web MVP
  ├─ Riverpod, go_router, dio
  ├─ Supabase Auth SDK (login → JWT)  [publishable key only]
  └─ flutter_local_notifications + personalization service
        │ HTTPS + Bearer JWT (CORS allow-list for the web origin)
        ▼
FastAPI (Render/Railway/Cloud Run, free tier)
  ├─ JWT verification (Supabase JWKS)
  ├─ Routers → Services → Repositories (SQLAlchemy 2.0 async)
  ├─ scheduler/ (pure engine)
  ├─ ai/ Gemini Flash client (structured output, repair, quota guard)
  └─ Supabase Postgres (asyncpg, pooled connection string)
```
Decisions
- All data access goes through FastAPI (single place for logic/validation). RLS remains enabled as defense in depth.
- Roadmap insert is one transaction: a failed Gemini call or validation leaves no partial project.
- Generation is synchronous with a timeout in MVP; `generation_jobs` table exists so a job+poll upgrade needs no migration.
- Free-tier cold starts: "waking up server" UI state and a retry policy in the client.
- Task writes are plain online PATCHes with optimistic UI and rollback on failure (no outbox/sync in V1).

---
## 3. Database Schema (Supabase PostgreSQL; managed by Alembic)
All tables: `created_at`, `updated_at`, RLS `user_id = auth.uid()` (or via project ownership).

| Table | Key columns |
|---|---|
| `profiles` | id (PK, FK auth.users), display_name, skill_level, timezone, reminder_time, quiet_hours_start/end, hours_per_day, working_days int[], notif_enabled |
| `projects` | id, user_id, title, idea_text, goal, skill_level, tech_stack text[], start_date, deadline, hours_per_day, working_days int[], status (`draft`/`active`/`completed`/`archived`), projected_finish, velocity_factor, roadmap_version |
| `phases` | id, project_id, position, title, description |
| `milestones` | id, project_id, phase_id, position, title, due_date, status |
| `tasks` | id, project_id, milestone_id, position, title, description, task_type (`learn`/`build`/`test`/`deploy`), priority (`must`/`nice`), source (`ai`/`user`), estimate_min, actual_min, scheduled_date, original_date, status (`pending`/`done`/`skipped`/`deferred`), unscheduled bool, completed_at, depends_on uuid[], carry_count |
| `task_resources` | id, task_id, kind (`explanation`/`link`), title, url, body, source |
| `replans` | id, project_id, trigger, status (`proposed`/`applied`/`dismissed`), diff jsonb (includes `proposed_changes` needing approval), reason_codes text[], explanation, old_finish, new_finish |
| `progress_snapshots` | id, project_id, snap_date, planned_done, actual_done, minutes_planned, minutes_actual |
| `generation_jobs` | id, user_id, project_id, kind, status, prompt_hash, error, tokens |
| `usage_counters` | user_id, day, kind, count |
| `notification_events` | id, user_id, kind, scheduled_for, opened bool (feeds personalization; reported by client, optional) |

Indexes: `tasks(project_id, scheduled_date)`, `tasks(project_id, status)`, `replans(project_id, created_at desc)`, `progress_snapshots(project_id, snap_date)`. Tasks are never hard-deleted by the engine; history = `original_date` + `carry_count`.

---
## 4. API Design (FastAPI, `/api/v1`, Bearer Supabase JWT)
| Area | Endpoints |
|---|---|
| Profile | `GET/PATCH /me` |
| Projects | `POST /projects`, `GET /projects`, `GET /projects/{id}`, `PATCH /projects/{id}`, `POST /projects/{id}/archive`, `/complete` |
| Roadmap | `POST /projects/{id}/roadmap:generate`, `:accept`, `:regenerate` |
| Tasks | `GET /projects/{id}/tasks?date=&status=`, `GET /projects/{id}/today`, `PATCH /tasks/{id}`, `POST /projects/{id}/tasks` (user-created) |
| Adaptive | `POST /projects/{id}/replan`, `GET /projects/{id}/replans`, `POST /replans/{id}:apply` (body may list approved `proposed_changes`), `:dismiss` |
| Dashboard | `GET /projects/{id}/dashboard` |
| Resources | `GET /tasks/{id}/resources`, `POST /tasks/{id}/resources:generate` |
| Notifications | `GET /projects/{id}/notification-context` (tasks, streak, overdue, milestone data the app uses to build local notifications) |
| Ops | `GET /health` |

Conventions: Pydantic v2, error body `{code, message, details}`, 429 + `Retry-After` on quota, cursor pagination for history.

---
## 5. Folder Structure
```
ai-project-companion/
├─ docs/IMPLEMENTATION_PLAN.md, adr/
├─ supabase/            # RLS policies, seed (schema DDL owned by Alembic)
├─ backend/
│  ├─ app/
│  │  ├─ main.py
│  │  ├─ core/          # config, security (JWT), errors, logging
│  │  ├─ api/v1/        # routers
│  │  ├─ schemas/       # Pydantic
│  │  ├─ models/        # SQLAlchemy 2.0 models
│  │  ├─ services/      # project, roadmap, task, replan, dashboard, quota, notification_context
│  │  ├─ scheduler/     # pure engine
│  │  ├─ ai/            # gemini client, prompts/, output schemas, repair
│  │  └─ db/            # async engine/session, repositories
│  ├─ alembic/
│  ├─ tests/            # unit/, api/, ai/ (mocked Gemini), scheduler/
│  ├─ pyproject.toml, Dockerfile
├─ web/                 # PRIMARY client (Vite + React + TS + Tailwind)
│  ├─ src/
│  │  ├─ lib/           # config, supabase client, api client, errors
│  │  ├─ auth/          # AuthProvider, route guards, redirect rules
│  │  ├─ features/      # auth, onboarding, roadmap, today, dashboard, replan, resources, history, settings
│  │  ├─ components/    # shared UI (Button, Field, Spinner, Layout)
│  │  └─ test/          # setup, fakes
│  ├─ .env.example, vite.config.ts, tailwind (v4 plugin), tsconfig*.json
├─ mobile/              # Flutter Android - preserved, untouched by web work
│  ├─ lib/
│  │  ├─ core/          # theme, router, config, dio, errors
│  │  ├─ data/          # api clients, repositories
│  │  ├─ domain/        # entities
│  │  ├─ features/      # auth, onboarding, roadmap, today, dashboard, replan, resources, history, settings
│  │  └─ notifications/ # scheduler + personalization
│  ├─ test/, integration_test/
└─ .github/workflows/   # backend CI (pytest, ruff), web CI (lint, typecheck, test, build), mobile CI (analyze, test)
```

---
## 6. Phased Implementation (~8 weeks; review gate after each phase)

Test policy: a phase is not done until its listed tests pass in CI.

**Web-first track (primary).** Backend work in each phase is shared by both clients; UI work lands in `web/`.

| Phase | Weeks | Scope | Required automated tests |
|---|---|---|---|
| 0 Foundations | 1 | **Done.** Repo, Supabase project, Alembic baseline, FastAPI skeleton, JWT verify, `/health`, CI, Flutter skeleton | JWT valid/expired/forged; health; CI green |
| 1 Backend: profile API | - | **Done.** `profiles` + RLS, `GET/PATCH /me`, validation, onboarding rules | Profile CRUD API tests; cross-user isolation; ES256/JWKS path (34 backend tests) |
| **1W Web auth & onboarding** | 1 | **Current.** `web/` scaffold (Vite, React, TS, Tailwind, Router, Query), CORS allow-list on the API, email + Google sign-in, auth callback, route guards, onboarding form, Home shell, sign-out, web CI | CORS preflight test; redirect-rule unit tests; validator tests; component tests for login/signup, onboarding and guarded navigation; `tsc`, lint, build green |
| 2 Roadmap generation | 2 | Gemini Flash structured generation + repair, scheduler v1 (initial packing), review/edit/accept UI, quotas | Scheduler unit/property tests (capacity, dependencies); Gemini contract tests with valid and malformed fixtures; transactional rollback; quota 429; component tests |
| 3 Execution loop | 1 | Today/Upcoming/Overdue, complete/skip, user-created tasks, optimistic UI | Task API tests; status transitions; user-task creation; component/hook tests |
| 4 Adaptive engine | 1.5 | Carry-over, velocity, deadline rules, replan proposals + diff UI, approval flow for content changes, snapshots | Scenario tests (missed 3 days, tight deadline, capacity change); invariant tests: user tasks never deleted, never edited without approval, must-haves never dropped; replan apply/dismiss API; diff-UI tests |
| 5 Reminders, dashboard, resources, history | 1 | Personalized reminders (in-app + Notification API), dashboard, cached task guidance, project history | Reminder content-builder unit tests (all personalization cases, quiet hours, ignored-days backoff); dashboard metric tests; resource caching test; history API tests |
| 6 Hardening & web release | 0.5 | Error/empty states, cold-start UX, accessibility pass, deploy (static host + API), Playwright E2E | E2E: sign up → onboard → generate → skip 2 days → re-plan → apply → dashboard reflects new finish |
| 7 Web Push (optional) | 1 | Service worker, VAPID, push subscription endpoints, scheduled delivery | Subscription API tests; payload builder tests |

**Android track (deferred, resumes after web phase 6).** The Flutter app in `mobile/` already contains Phase 1 UI (auth + onboarding). It is frozen: no changes except what a shared backend change forces. Remaining work: verify Phase 1 on a device (needs the Supabase Google provider, an emulator with free disk space, and the Android SDK now on `D:`), then port phases 2-6 using the same API plus local notifications. Backend contracts are the shared source of truth, so the port is UI-only.

Top risks: Gemini output reliability (P2), free-tier cold starts (P0/P6), Supabase Auth redirect-URL configuration for web origins (P1W), browser notification reliability when the tab is closed (P5, mitigated by P7).

---
## 7. Verification
- `pytest` + `ruff` (backend), `eslint` + `tsc` + `vitest` + `vite build` (web) and `flutter test` / `flutter analyze` (mobile) run in CI on every push.
- Gemini is always mocked in CI; one optional manual smoke script against the real Flash model.
- Each phase ends with a demo checklist plus a green test report before the next phase starts.

## 8. Remaining low-risk assumptions (will proceed with unless told otherwise)
- Gemini Flash model ID is read from `GEMINI_MODEL` env (not hard-coded).
- Hosting default: Render free tier for the API; static hosting (Netlify/Vercel/Cloudflare Pages) for `web/`. Google OAuth client to be created by the user.
- Android application ID is `com.buildpath.buildpath`.
- Web dev origin is `http://localhost:5173`; it must be added to Supabase Auth > URL Configuration (Redirect URLs) and to the API's `CORS_ORIGINS`.
