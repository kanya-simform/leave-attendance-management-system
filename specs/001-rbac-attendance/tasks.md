---

description: "Task list for RBAC Attendance Management (POC)"
---

# Tasks: RBAC Attendance Management (POC)

**Input**: Design documents from `/specs/001-rbac-attendance/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: Included. Constitution Principle V requires every permission to be verified for an allowed and a denied role; the test matrix is in [contracts/api.md](contracts/api.md).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1 = sign in + attendance, US2 = manager team view, US3 = HR all-view + user management
- Paths are relative to the repository root (single package: `server/`, `src/`, `tests/`)

## Phase 1: Setup

- [X] T001 Create `package.json` (`"type":"module"`; scripts `api`, `web`, `build`, `test` = `node --test tests/`) and install `react`, `react-dom`, `json-server@0.17`, dev: `vite`, `@vitejs/plugin-react`
- [X] T002 [P] Create `vite.config.js` (React plugin; dev proxy `/api` → `http://localhost:3000` stripping the `/api` prefix) and `index.html` with `src/main.jsx` entry
- [X] T003 [P] Create seed `server/db.json` with 1 HR, 1 Manager, 2 Employees reporting to the Manager (logins in quickstart.md) and empty `attendance`; fields per data-model.md `User.*`

---

## Phase 2: Foundational (blocks all stories)

**⚠️ No user story work can begin until this phase is complete**

- [X] T004 Implement `server/auth.js`: `POST /login` returning `{token, user}` (random token kept in an in-memory map), `POST /logout` revoking it, and an `authenticate` middleware that returns 401 without a valid `Authorization: Bearer` token and sets `req.user`; helper that strips `password` from any user object (FR-001, FR-012)
- [X] T005 [P] Implement `server/rbac.js`: single home for role rules — `visibleUserIds(user, db)` (employee: self; manager: self + users with `managerId` = user id; hr: all, per data-model.md "Visibility scope") and `canAddUsers(user)` (hr only) (FR-003, FR-007, FR-008, FR-010)
- [X] T006 Implement `server/app.js` exporting `createApp(dbPath)`: json-server `router` used only as the data store, body parser, public `/login`, then `authenticate`, route registration points for later stories, and a final catch-all returning 403 `{error}` so raw json-server routes (`/db`, PATCH/PUT/DELETE, etc.) are unreachable (FR-011); and `GET /me`
- [X] T007 [P] Implement `server/index.js` starting `createApp('server/db.json')` on port 3000
- [X] T008 [P] Implement `src/api.js` (fetch wrapper under `/api` adding the bearer token from `sessionStorage`, throwing `Error(json.error)` on non-2xx) and `src/style.css` base styles
- [X] T009 Implement `src/App.jsx` shell: session state (login result in `sessionStorage`), logout, header showing name and role, and a tab list driven by role (only tabs the role may use; FR-013); tab bodies are added by later stories
- [X] T010 Create `tests/helpers.js`: copies `server/db.json` to a temp file, starts `createApp(tempPath)` on an ephemeral port, and offers `login(email,password)` and `call(token, method, path, body)` helpers

**Checkpoint**: API boots, unauthenticated requests get 401, unknown routes get 403.

---

## Phase 3: User Story 1 - Sign in and record my attendance (Priority: P1) 🎯 MVP

**Goal**: Any role signs in, checks in/out once a day, and sees own history.

**Independent Test**: quickstart scenario 1 — sign in as Eve, check in, check out, see the row; wrong password refused; logout locks screens.

### Tests for User Story 1

- [X] T011 [P] [US1] In `tests/auth.test.js`: valid login returns token and user without `password`; wrong password → 401; protected endpoint without token → 401; after `/logout` the token → 401 (FR-001, FR-012)
- [X] T012 [P] [US1] In `tests/attendance.test.js`: employee, manager and hr each can check in then out; second check-in → 409; check-out before check-in → 409; second check-out → 409; `GET /attendance` for an employee returns only their own rows, newest first; another employee's rows absent (FR-004, FR-005, FR-006)

### Implementation for User Story 1

- [X] T013 [US1] Add to `server/app.js` (or a new `server/attendance.js` registered from it) `POST /attendance/check-in` and `POST /attendance/check-out`: always act on `req.user`, server-derived local `YYYY-MM-DD` date and ISO timestamps, enforce one record per `Attendance.userId` + `Attendance.date`, set `Attendance.checkOut` only once, return 409 with a clear message on invalid transitions (data-model.md state transitions)
- [X] T014 [US1] Add `GET /attendance` restricted by `visibleUserIds` from `server/rbac.js`, sorted newest first (initially exercised as own-scope for employees)
- [X] T015 [P] [US1] Create `src/pages/Login.jsx` (email/password form, error message, shows seed logins as a POC hint) and wire it into `src/App.jsx`
- [X] T016 [US1] Create `src/pages/MyAttendance.jsx`: Check in / Check out buttons enabled per today's record state, table of own records (date, in, out); show server error messages; add as the first tab for every role in `src/App.jsx`

**Checkpoint**: Story 1 works end to end for all three roles and is demonstrable alone (MVP).

---

## Phase 4: User Story 2 - Manager reviews their team's attendance (Priority: P2)

**Goal**: A Manager sees direct reports' attendance read-only; others cannot.

**Independent Test**: quickstart scenario 2 — Manager sees Eve and Sam by name; a non-report is absent; an Employee has no Team tab and direct reads of others return nothing.

### Tests for User Story 2

- [X] T017 [P] [US2] In `tests/team.test.js`: manager `GET /attendance` includes both direct reports' and own rows; an employee who reports to nobody (or to another manager) created via HR is excluded; employee token sees no one else's rows; manager `GET /users` returns self + reports only (FR-007)

### Implementation for User Story 2

- [X] T018 [US2] Add `GET /users` in `server/app.js` returning users in `visibleUserIds` scope with `password` stripped (needed to show names; FR-007, FR-012) — uses `User.managerId` per data-model.md
- [X] T019 [US2] Create `src/pages/TeamAttendance.jsx`: read-only table of other users' records with employee name, empty state when none; add "Team" tab for role `manager` in `src/App.jsx`

**Checkpoint**: Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - HR sees everyone and manages users (Priority: P3)

**Goal**: HR views all attendance and adds users; everyone else is refused.

**Independent Test**: quickstart scenario 3 and 4 — HR sees all, adds a user who can log in; Employee/Manager get 403 on user creation; raw routes get 403.

### Tests for User Story 3

- [X] T020 [P] [US3] In `tests/users.test.js`: hr `POST /users` → 201 without `password` in response and the new user can log in; employee → 403; manager → 403; duplicate email (case-insensitive) → 409; missing fields, invalid role, or `managerId` not referring to a manager → 400 (FR-009, FR-010, FR-012)
- [X] T021 [P] [US3] In `tests/enforcement.test.js`: hr `GET /attendance` and `GET /users` return all records/users; with any valid token `GET /db`, `PATCH /attendance/1`, `DELETE /users/1`, `PUT /users/1` → 403; with no token → 401 (FR-008, FR-011)

### Implementation for User Story 3

- [X] T022 [US3] Add `POST /users` in `server/app.js`: guarded by `canAddUsers`; validate `User.name` non-empty, `User.email` unique case-insensitively, `User.password` required, `User.role` in the allowed set, `User.managerId` null or an existing manager (data-model.md); respond 201 with `password` stripped
- [X] T023 [P] [US3] Create `src/pages/Users.jsx`: HR-only form (name, email, password, role select, manager select limited to managers) plus users table; show server errors
- [X] T024 [US3] Wire HR tabs in `src/App.jsx`: "Everyone" (reuse `TeamAttendance` showing all returned records) and "Users" (`src/pages/Users.jsx`)

**Checkpoint**: All three stories work independently and together.

---

## Phase 6: Polish & Cross-Cutting

- [X] T025 [P] Create `README.md`: how to run (two terminals), seed logins, the POC-grade auth disclaimer required by the constitution, and the out-of-scope list
- [X] T026 Run `npm test` and `npm run build`; fix any failures
- [ ] T027 Walk through every scenario in `specs/001-rbac-attendance/quickstart.md` in a browser (as each role, including denial cases) and record results; reset `server/db.json` attendance to `[]` afterwards — NOT DONE: browser extension unavailable; API scenarios were verified through the Vite proxy with curl instead

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories; Phase 6 last.
- US1 depends only on Foundational. US2 depends on Foundational and reuses the `GET /attendance` from US1 (T014). US3 depends on Foundational and reuses `GET /users` from US2 (T018) and the `TeamAttendance` page (T019). If US2 is skipped, move T018 into US3.
- Within a story: tests first (should fail), then API, then UI.
- Within Phase 2: T004 → T006; T005, T007, T008, T010 can run alongside once T001–T003 are done; T009 needs T008.

## Parallel Examples

- After T001: T002 and T003 together.
- Foundational: T005, T007, T008 together (after T004 starts).
- US1 tests T011 and T012 together; UI task T015 alongside T013/T014.
- US3: T020, T021 together; T023 alongside T022.

## Implementation Strategy

- **MVP**: Phases 1–3 (US1) — sign in plus check-in/out for all roles; stop and validate.
- **Incremental**: add US2 (team view), then US3 (HR), re-running the full test suite after each.
- Each task is traceable to spec FR ids (noted inline) per the constitution's Spec-Driven Flow.
