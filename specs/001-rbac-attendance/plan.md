# Implementation Plan: RBAC Attendance Management (POC)

**Branch**: `001-rbac-attendance` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-rbac-attendance/spec.md`

## Summary

Three-role (Employee, Manager, HR) attendance POC. A Vite + React single-page app talks to a
json-server instance fronted by a small Express-style middleware that authenticates requests and
enforces every role rule on the server. json-server's own routes are never exposed directly;
the middleware owns the public API and uses json-server's router/lowdb only as the data store.

## Technical Context

**Language/Version**: JavaScript (ES modules), Node.js 20+ (dev machine runs 24), React 18/19

**Primary Dependencies**: `react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `json-server@0.17.x`
(chosen over 1.x beta because its middleware/router API is stable and documented)

**Storage**: `server/db.json` (json-server file DB), collections `users` and `attendance`

**Testing**: Node's built-in `node --test` driving the HTTP API (no extra test dependency);
manual UI scenarios in quickstart.md

**Target Platform**: Local dev (Linux/macOS/Windows), modern desktop browser

**Project Type**: web application (SPA + API in one repo, single `package.json`)

**Performance Goals**: N/A beyond SC-001 (interactive actions feel instant on localhost)

**Constraints**: POC-grade auth; no extra services; no dependency beyond those listed

**Scale/Scope**: ≤ 20 users, 3 screens' worth of UI (login, my attendance, team/all, users)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | How the plan satisfies it |
|-----------|--------|---------------------------|
| I. Minimal Scope | PASS | Only spec FR-001..FR-013; no leave/corrections/reports/user editing |
| II. Server-Enforced RBAC | PASS | All rules in `server/` middleware; UI only mirrors them; catch-all 403 blocks raw json-server routes |
| III. Simple, Fixed Stack | PASS | React + json-server + middleware; 4 runtime/dev packages beyond React itself, no test or state libraries |
| IV. Spec-Driven Flow | PASS | tasks will trace to FR ids |
| V. Verifiable Role Behavior | PASS | API test per allow/deny pair, listed in contracts and quickstart |

Post-design re-check: PASS (no violations; Complexity Tracking empty).

## Project Structure

### Documentation (this feature)

```text
specs/001-rbac-attendance/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── api.md
└── tasks.md             # created later by /speckit-tasks
```

### Source Code (repository root)

```text
package.json
vite.config.js           # dev proxy /api -> http://localhost:3000
index.html
server/
├── index.js             # starts the API on :3000
├── app.js               # createApp(dbPath): json-server router + middleware (testable)
├── auth.js              # login, token store, authenticate middleware
├── rbac.js              # scope + permission helpers (single place for role rules)
└── db.json              # seed users, empty attendance
src/
├── main.jsx
├── App.jsx              # session + role-based tab shell
├── api.js               # fetch wrapper adding the bearer token
├── pages/               # Login, MyAttendance, TeamAttendance (Manager/HR), Users (HR)
└── style.css
tests/
└── api.test.js          # allow/deny matrix per role against createApp(tempDb)
```

**Structure Decision**: single repo/package with `server/`, `src/` and `tests/`. A backend/frontend
split adds nothing at this size. The API factory `createApp(dbPath)` exists so tests run on a
temporary database without touching seed data.

## Complexity Tracking

No constitution violations; nothing to justify.
