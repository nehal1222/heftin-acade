# Heftin Academy — Frontend

Vite + React 19 + TypeScript + Tailwind CSS v4.

**Read `AGENTS.md` before you write code.** This is the e-examination product only (not NexGen Athlete, not Heftin IAS).

This repo currently has the **basic structure** (folders, auth client, sign-in and recovery flows, and a protected dashboard landing). Full schema, extra features, and AI add-ons are still a team plan.

## GitHub

- Repo: https://github.com/heftinai/heftin-academy-frontend.git
- Default working branch: **`dev`**
- Production branch: `main` (do not push here)
- Backend: https://github.com/heftinai/heftin-academy-backend.git

## Git workflow (required)

```bash
git clone https://github.com/heftinai/heftin-academy-frontend.git
cd heftin-academy-frontend
git checkout dev
git pull origin dev
git checkout -b feature/HAC-FE-01-project-setup
```

Branch name = your task id + short slug.

1. Push your branch.
2. Open a Pull Request **into `dev`**.
3. **Do not merge** without approval. Never merge your own PR.

## Setup

Prerequisites: Node.js 20+.

```bash
cp .env.example .env
npm install
npm run dev
```

App: http://localhost:5174  
API (backend): `VITE_API_BASE_URL` (default `http://localhost:8001/api/v1`)  
Invite activation URL: set `VITE_SIGNUP_URL` to enable the “Activate an invite token” link on the login page.

Port **5174** so it does not clash with other Heftin apps on 5173.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Local Vite server |
| `npm run build` | Typecheck + production build |
| `npm run build:firebase-dev` | Typecheck + Firebase development build with disposable test auth |
| `npm run deploy:firebase-dev` | Build and deploy the Firebase development site |
| `npm run lint` | ESLint |

Firebase Hosting also runs `npm run build:firebase-dev` automatically before a
hosting deployment, so `firebase deploy --only hosting` cannot upload a stale or
ordinary production build.

## Product (what we will build)

Prelims (objective), mains (descriptive + evaluation), exam catalog, question bank, batches, students, faculty. Students only take prelims. Mains: answer sheet required; answer key optional; difficulty required.

## Rights (Sprint 2)

Modules are fixed in code; a platform admin ticks whole modules onto an organization's ceiling, and roles are built from modules and custom modules, one role per user. Nav and routes gate on the right codes in `rights` from login and `/auth/me`. Details: `AGENTS.md`.

Plan: `docs/Sprint3.md` (phase F0, then `HAC03-FE-01`, `HAC03-FE-02` and the carried `HAC02-FE-01` to `13`). Taiga: `HAC03-FE-*` and `HAC02-FE-*` after Sprint 1 `HAC01-*`.

Read `docs/PROJECT_STRUCTURE.md` before adding screens.

Read [`docs/design-system.md`](docs/design-system.md) before building shared UI or updating design tokens.
