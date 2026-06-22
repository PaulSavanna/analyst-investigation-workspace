# Investigation Workspace

![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.x-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=111)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-2.x-D71F00?logo=sqlalchemy&logoColor=white)

A compact full-stack operations dashboard for demo analyst workflows: sign in, review investigation cases, inspect recent diagnostic logs, manage case timeline notes, and retry failed jobs.

## Product snapshot

The dashboard centers on three workflows:

1. Review active investigation cases with severity and status metadata
2. Inspect the selected case timeline and append analyst notes
3. Inspect recent platform diagnostics and retry failed jobs while blocking invalid state transitions

## Interface preview

The screenshots below use the seeded local demo data.

### Desktop overview

![Desktop overview](docs/screenshots/dashboard-overview.png)

### Case timeline and job recovery

![Jobs and diagnostics](docs/screenshots/jobs-and-diagnostics.png)

### Mobile responsive layout

![Mobile responsive layout](docs/screenshots/mobile-view.png)

## Architecture

```mermaid
flowchart LR
    UI[React + Vite dashboard] -->|HTTP /api/v1| API[FastAPI routes]
    API --> DEPS[Auth + DB dependencies]
    API --> SVC[Service layer]
    SVC --> ORM[SQLAlchemy models]
    ORM --> DB[(SQLite by default)]
    API --> SCH[Pydantic schemas]
    API --> CFG[Typed settings]
```

## Repository layout

```text
app/
  api/
    routes/        FastAPI route modules
    deps.py        auth and database dependencies
  core/            typed settings and shared config
  db/              engine and session factory creation
  models/          SQLAlchemy ORM models
  schemas/         request and response contracts
  services/        business logic and demo seeding
frontend/
  src/
    api/           frontend HTTP client helpers
    components/    presentational UI pieces
    hooks/         dashboard state and async actions
    utils/         formatting helpers
tests/             API coverage for auth, validation, and job rules
```

## Stack

- **Backend:** FastAPI, SQLAlchemy, Pydantic Settings
- **Frontend:** React, Vite
- **Database:** SQLite by default
- **Tooling:** Pytest, Ruff, ESLint, Docker, GitHub Actions, a browser-based UI flow check script

## API summary

- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `GET /api/v1/health`
- `GET /api/v1/cases`
- `POST /api/v1/cases`
- `PATCH /api/v1/cases/{case_id}/status`
- `GET /api/v1/cases/{case_id}/events`
- `POST /api/v1/cases/{case_id}/events`
- `GET /api/v1/logs?limit=50`
- `GET /api/v1/jobs`
- `POST /api/v1/jobs/{job_id}/retry`

The dashboard uses `auth/me` to restore signed-in context, `GET /cases/{id}/events` to render the selected case timeline, and `POST /cases/{id}/events` to append analyst notes from the UI.

## Demo credentials

```text
username: analyst
password: change-me
```

Use `POST /api/v1/auth/login` to obtain a bearer token. Protected endpoints require the returned token in the `Authorization` header.

## Quick start

### Backend

```bash
cp .env.example .env
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload --port 8002
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend uses `VITE_API_URL` when provided and falls back to `http://localhost:8002/api/v1` in local development.

## Local Docker setup

```bash
docker compose up --build
```

This compose file is for local development. It runs the API with reload enabled and serves the frontend through the Vite dev server.

## Quality checks

```bash
ruff check .
pytest
cd frontend && npm run lint && npm run build
node scripts/ui-flow-check.mjs
```

The browser flow check exercises the primary UI path against the live app: sign in, dashboard load, case timeline rendering, session expiry handling, and retry controls that are enabled only for failed jobs.

To refresh the README screenshots from the current UI, run `node scripts/ui-flow-check.mjs --screenshots`.

## Notes and trade-offs

- Tokens are intentionally simple signed demo tokens, not a full identity system.
- SQLite keeps setup friction low for local review.
- Table creation happens during startup; for a larger service, migrations would be the next step.
- Job retry is modeled as an authenticated state transition, not a queue-backed worker.

More detail is documented in [`docs/engineering-decisions.md`](docs/engineering-decisions.md).

## License

This project is released under the [MIT License](LICENSE).
