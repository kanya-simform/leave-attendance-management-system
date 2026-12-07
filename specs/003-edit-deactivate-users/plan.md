# Implementation Plan: Edit and Deactivate Users

**Branch**: `003-edit-deactivate-users` | **Date**: 2026-12-07 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/003-edit-deactivate-users/spec.md`

## Summary

Add an `active` flag to users and three HR-only endpoints (edit, deactivate, reactivate) to the existing role-enforcing middleware, plus edit and deactivate controls in the Users tab. Deactivation is enforced in the auth module in two places (login refuses, and the session store drops every token of that user), so access ends immediately even if the UI is bypassed. When a manager is deactivated or demoted, everyone whose `managerId` points at them has it cleared in the same write, so those users fall under HR (FR-215), and no manager link can ever point at a deactivated or non-manager user. There is no delete endpoint: `DELETE`/`PUT` stay blocked by the catch-all 403. No new dependencies and no data migration (a missing `active` means active).

## Technical Context

**Language/Version**: JavaScript ES modules, Node 20+ (dev: 24), React as in features 001 and 002

**Primary Dependencies**: none added (json-server 0.17 as store, existing middleware)

**Storage**: `server/db.json`, existing `users` collection gains `active`; no new collection

**Testing**: `node --test` with `tests/seed.fixture.json`, same helpers as features 001 and 002

**Target Platform**: local dev, modern desktop browser

**Project Type**: web application (extends 001 and 002)

**Performance Goals**: SC-202 (edit in under 1 minute) is a UI-effort goal, trivially met

**Constraints**: no new packages; all rules server-side; sessions are the existing in-memory token map; passwords never returned

**Scale/Scope**: ≤ 20 users

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.* Constitution v1.1.0.

| Principle | Status | How the plan satisfies it |
|-----------|--------|---------------------------|
| I. Minimal Scope | PASS | Only FR-201..FR-220; no hard deletion, password reset, audit log, or bulk actions |
| II. Server-Enforced RBAC | PASS | HR-only checks in middleware; deactivation blocks login and revokes sessions on the server; no delete route; catch-all 403 unchanged for `PUT`/`DELETE` |
| III. Simple, Fixed Stack | PASS | Zero new dependencies |
| IV. Spec-Driven Flow | PASS | specify → plan → tasks → implement via the real commands |
| V. Verifiable Role Behavior | PASS | Allow/deny matrix in contracts/api.md |

Sensitive-field rule: `publicUser` still strips `password`. Post-design re-check: PASS. Complexity Tracking empty.

## Project Structure

### Documentation (this feature)

```text
specs/003-edit-deactivate-users/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── api.md
├── checklists/requirements.md
└── tasks.md             # created later by /speckit-tasks
```

### Source Code (repository root)

```text
server/
├── auth.js              # login refuses inactive; revokeUser(id); authenticate rejects inactive; publicUser adds active
├── rbac.js              # canManageUsers(user)
├── app.js               # registerUsers: PATCH /users/:id, POST /users/:id/deactivate|reactivate (clear reports' managerId); POST /users manager check
└── leave.js             # balances rows include `active`
src/pages/
├── Users.jsx            # Edit row, Deactivate/Reactivate, "Deactivated" badge, active-manager dropdowns
├── TeamAttendance.jsx   # mark deactivated people
└── Balances.jsx         # mark deactivated people
tests/
├── users.edit.test.js
├── users.deactivate.test.js
└── enforcement.test.js  # extend: DELETE/PUT /users/:id stay 403 for HR too
```

**Structure Decision**: extend the existing files, no new modules; user-management rules live next to the existing `registerUsers`, role predicates in `rbac.js` as in the earlier features.

## Complexity Tracking

None.
