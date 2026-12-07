---

description: "Task list for Edit and Deactivate Users"
---

# Tasks: Edit and Deactivate Users

**Input**: Design documents from `/specs/003-edit-deactivate-users/`

**Prerequisites**: plan.md, spec.md (with Clarifications), research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: Included. Constitution Principle V requires an allowed and a denied case for every rule; the matrix is in [contracts/api.md](contracts/api.md). Tests use `tests/seed.fixture.json` (seed ids: HR 1, Manager 2, Eve 3, Sam 4; extra users are created through `POST /users` inside a test).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1 = edit a user, US2 = deactivate and reactivate, US3 = guard rails and reassignment of reports
- Paths are relative to the repository root. "data-model.md `User.x`" means that field's definition in [data-model.md](data-model.md).
- No setup phase: no new dependencies, and no data migration (a missing `active` means active).

## Phase 1: Foundational (blocks all stories)

**⚠️ No user story work can begin until this phase is complete**

- [X] T001 [P] Add to `server/rbac.js`: `canManageUsers(user)` (HR only; FR-202, FR-208) and `isActive(user)` (`user.active !== false`, research.md R1)
- [X] T002 [P] Update `publicUser` in `server/auth.js` so every returned user has a boolean `active` per data-model.md `User.active` and still never includes data-model.md `User.password` (FR-219)
- [X] T003 Update `registerUsers` in `server/app.js`: add one shared helper `managerError(db, managerId, selfId)` (null/empty is fine; otherwise must be an **active** user with role manager, not `selfId`; data-model.md `User.managerId`), use it in `POST /users` (a deactivated manager now gives 400; FR-205, FR-218), and make `registerUsers` receive `auth` from `createApp` so later tasks can revoke sessions

**Checkpoint**: existing tests (`npm test`) still pass; `GET /users` responses now carry `active: true`.

---

## Phase 2: User Story 1 - Edit a user's details (Priority: P1) 🎯 MVP

**Goal**: HR can change a user's name, email, role and manager; nobody else can.

**Independent Test**: As HR change Sam's name and manager and see the change; as the new manager see Sam's attendance; as Eve or Mark every edit is refused.

- [X] T004 [P] [US1] Create `tests/users.edit.test.js` per the contracts/api.md matrix rows FR-201..FR-206 and FR-216: HR edits name/email/role/manager (200, response has no password); employee and manager get 403 including on themselves; duplicate email in another letter case 409 while re-sending a user's own email is fine; empty name, bad email, bad role 400; manager that is an employee, HR, deactivated, the user themself, or given together with role hr → 400; valid name plus invalid email changes nothing; reassigning Sam makes the new manager see his attendance and decide his pending leave while the old manager sees none; unknown id 404; role changed to hr clears `managerId`; HR changing their own role 409
- [X] T005 [US1] Implement `PATCH /users/:id` in `server/app.js`: `canManageUsers` else 403; 404 unknown; build the merged user and validate before writing (all-or-nothing, FR-206): data-model.md `User.name` and `User.email` non-empty/valid and `User.email` unique case-insensitively among other users, data-model.md `User.role` in `ROLES`, data-model.md `User.managerId` via `managerError`, role `hr` forces `managerId` null and an explicit manager with role hr is 400; ignore `password`, `active` and unknown fields; 409 when HR changes their own role (FR-214) or when the change would leave zero active HR users (FR-213)
- [X] T006 [P] [US1] Update `src/pages/Users.jsx`: an Edit action per row opening inline fields for name, email, role and manager (manager choices are active managers only), Save and Cancel, errors shown from the API; the Users tab is HR-only already, so non-HR never see it

**Checkpoint**: Story 1 works alone; `npm test` passes including `tests/users.edit.test.js`.

---

## Phase 3: User Story 2 - Deactivate and reactivate a user (Priority: P2)

**Goal**: HR can end a user's access immediately and restore it later; no one is ever deleted.

**Independent Test**: Sign in as Eve, deactivate Eve as HR, Eve's token is refused and a new login fails with "deactivated"; reactivate and she logs in again with her history intact.

- [X] T007 [P] [US2] Create `tests/users.deactivate.test.js` per the matrix rows FR-207..FR-212, FR-217: HR deactivates and reactivates (200, `active` flips, idempotent when repeated); employee and manager 403; login of a deactivated user is 403 "deactivated" with the right password and 401 with a wrong one; two open tokens of the deactivated user both get 401 on their next request; after reactivation login works, the old tokens stay dead, and earlier attendance and leave records are still returned; deactivated user still appears (with `active:false`) in HR's `GET /users`, `GET /attendance` and `GET /leave/balances`; unknown id 404; self-deactivation 409; deactivating the only active HR is 409 but deactivating a second HR works
- [X] T008 [US2] Update `server/auth.js`: `login` checks the password first and then returns 403 `{ error: 'Your account is deactivated' }` for an inactive user (401 stays for bad credentials); add and return `revokeUser(userId)` which deletes every token of that user; `authenticate` also answers 401 for a token whose user is inactive (research.md R2; FR-209, FR-210)
- [X] T009 [US2] Add to `server/app.js` `POST /users/:id/deactivate` and `POST /users/:id/reactivate`: `canManageUsers` else 403; 404 unknown; setting data-model.md `User.active` to false or true (idempotent); deactivate calls `auth.revokeUser`, refuses 409 for self (FR-214) and for the last active HR (FR-213); no `DELETE` route is added so `DELETE`/`PUT /users/:id` still hit the catch-all 403 (FR-212)
- [X] T010 [P] [US2] In `server/leave.js` add `active` (from data-model.md `User.active` via `isActive`) to each row of `GET /leave/balances` (FR-217)
- [X] T011 [P] [US2] Extend `tests/enforcement.test.js`: `DELETE /users/:id` and `PUT /users/:id` return 403 for HR, Manager and Employee, and `GET /users` after attempts still lists the user (data-model.md `User.id` never removed; FR-212)
- [X] T012 [P] [US2] Update `src/pages/Users.jsx` (Deactivate / Reactivate button per row, a "Deactivated" badge, confirm-free single click; error messages from the API shown) and mark deactivated people with the same badge in `src/pages/TeamAttendance.jsx` and `src/pages/Balances.jsx` (FR-217)

**Checkpoint**: Stories 1 and 2 both work; `npm test` passes.

---

## Phase 4: User Story 3 - Keep reporting lines and access safe (Priority: P3)

**Goal**: No HR lockout, and a deactivated or demoted manager's reports automatically move to HR (manager cleared).

**Independent Test**: With one HR, deactivating or demoting them is refused; deactivating Mark clears Eve's and Sam's manager, HR decides their pending leave, and Mark no longer sees their attendance.

- [X] T013 [P] [US3] Create `tests/users.reassign.test.js` per the matrix rows FR-213..FR-216, FR-218, FR-221: deactivating a manager who has active and deactivated reports succeeds and sets every one of their `managerId` to null; the former manager's `GET /attendance` no longer includes them and approving their pending leave is 403 while HR can decide it; demoting a manager to employee does the same; reactivating or re-promoting the manager gives no reports back; reactivating a deactivated report whose manager was deactivated is 200; the only active HR cannot be deactivated or demoted (409) and HR cannot deactivate self or change own role (409); creating a user with a deactivated manager is 400
- [X] T014 [US3] Add `releaseReports(db, managerId)` in `server/app.js` which sets data-model.md `User.managerId` to null for every user (active or deactivated) pointing at that manager, and call it in the same write path from `POST /users/:id/deactivate` (T009) and from `PATCH /users/:id` when a manager's role changes away from manager (T005) (FR-215; research.md R6)
- [X] T015 [P] [US3] Update the Add-user form in `src/pages/Users.jsx` so its manager dropdown lists active managers only (FR-218)

**Checkpoint**: all three stories work; `npm test` passes.

---

## Phase 5: Polish & cross-cutting

- [X] T016 Update `README.md`: Features table gains "Edit users" and "Deactivate / reactivate users" (HR only), a "User management (feature 003)" section (deactivation blocks login and ends sessions, never hard-deleted, reports of a deactivated or demoted manager move to HR), the new endpoints, and the 003 spec path
- [X] T017 Run `npm test` and `npm run build` and fix failures; then walk through every scenario in `specs/003-edit-deactivate-users/quickstart.md` in a browser as each role, including the denial cases (use a throwaway API and database via `API_URL`, never reset `server/db.json`)

---

## Dependencies & Execution Order

- Phase 1 (T001–T003) blocks everything; T001 and T002 are parallel, T003 follows.
- US1 → US2 → US3 touch the same `server/app.js` and `src/pages/Users.jsx`, so their implementation tasks run in story order; each story's test task can be written first (TDD) and run red.
- T014 depends on T005 and T009.
- Polish after all stories.

### Parallel opportunities
- T001 ∥ T002.
- Within a story, the test file and the UI file are independent: T004 ∥ T006, T007 ∥ T010 ∥ T011 ∥ T012 (after T008/T009 for running them), T013 ∥ T015.

## Implementation Strategy

- **MVP**: Phase 1 + User Story 1 (HR can edit users), validated by `tests/users.edit.test.js`.
- **Then** US2 (access removal, the main security need), then US3 (guard rails and reassignment).
- Mark each task `[X]` only after running the tests or the app and confirming the behavior, including the denial case.
