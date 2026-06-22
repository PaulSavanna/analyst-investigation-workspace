# Engineering decisions

This document explains the main technical choices in the repository and the trade-offs behind them.

## 1. Explicit startup lifecycle

The backend uses a FastAPI application factory and lifespan hook:

- `create_app()` builds the application with injected settings
- the database engine and session factory are attached during startup
- demo seeding happens inside the application lifecycle, not at module import time

Why it matters:

- keeps startup behavior explicit
- improves test isolation
- avoids import-time infrastructure side effects

## 2. Thin routes, focused services

Route handlers translate HTTP concerns into domain operations.

This repo keeps responsibilities narrow:

- auth and dependency checks stay in the API layer
- request validation happens through Pydantic schemas
- business rules live in `app/services`
- persistence remains tied to SQLAlchemy models and sessions

Why it matters:

- easier to review and test
- simpler route handlers
- clearer separation between transport and domain logic

## 3. Validation at the boundary

Incoming payloads are normalized and validated before the service layer uses them.

Examples:

- case titles and subjects are trimmed and still must satisfy minimum lengths
- case event fields reject whitespace-only values
- invalid query parameters such as out-of-range log limits fail fast
- malformed bearer tokens are rejected before any protected endpoint runs

Why it matters:

- clearer failure modes
- less defensive string handling in services
- more consistent API behavior

## 4. Case review stays product-shaped

The repo stays intentionally small, but the API surface is tied to a visible flow instead of existing only for completeness:

- `GET /auth/me` restores lightweight signed-in context in the UI
- `GET /cases/{id}/events` powers the selected case timeline
- `POST /cases/{id}/events` lets the analyst add a note from the detail panel
- `PATCH /cases/{id}/status` updates the same selected case view

Why it matters:

- reduces the gap between API surface and product surface
- makes the case workflow easier to follow in the UI
- keeps the repo compact without turning endpoints into decoration

## 5. Retry semantics are state-aware

Job retry behavior is constrained. A retry succeeds only when the target job is currently in the `failed` state.

Why it matters:

- blocks nonsensical state transitions
- keeps UI behavior deterministic
- makes the rule easy to test directly at the API layer

## 6. Frontend state handling

The dashboard handles more than the happy path:

- loading state while data is fetched
- authentication errors that reset the session
- empty states for missing cases, jobs, or logs
- per-job in-flight state during retry actions
- focused loading and error states for the selected case timeline

Why it matters:

- avoids blank or ambiguous UI states
- prevents duplicate retry actions
- keeps async behavior localized in a single dashboard hook

## 7. Scope and next steps

This repository stays intentionally small. If it moved beyond a demo-sized service, the next upgrades would be:

1. database migrations
2. PostgreSQL for shared environments
3. queue-backed job execution
4. stronger user identity and authorization
5. broader integration coverage around the main flows
