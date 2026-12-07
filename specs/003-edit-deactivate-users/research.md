# Research: Edit and Deactivate Users

## R1. Representing deactivation
- **Decision**: `users.active` boolean; a missing field counts as active (`active !== false`). `publicUser` always returns a boolean `active`.
- **Rationale**: no migration of the user's existing `server/db.json`; nothing is ever removed (FR-212).
- **Alternatives**: `status` enum (more states than needed); `deactivatedAt` timestamp (not required by the spec).

## R2. Ending access immediately
- **Decision**: in `auth.js`: `login` returns 403 "Your account is deactivated" only after the password matches (so it does not reveal which emails exist); `revokeUser(id)` deletes every token mapped to that user, called by the deactivate handler; `authenticate` also rejects a token whose user is inactive as a second line of defence.
- **Rationale**: FR-209, FR-210; the token map is the only session store, so revoking is a single pass over it.
- **Alternatives**: only checking `active` in `authenticate` (works, but leaves dead tokens in memory); tokens with expiry (out of scope).

## R3. Endpoints
- **Decision**: `PATCH /users/:id` (edit), `POST /users/:id/deactivate`, `POST /users/:id/reactivate`. No `DELETE`; `PUT`/`DELETE` fall through to the catch-all 403.
- **Rationale**: FR-212; `PUT /users/1` and `DELETE /users/1` are already asserted 403 in the enforcement tests and keep passing.
- **Alternatives**: `PUT` (clashes with that existing check); a single `PATCH {active}` (hides two different guard-rail sets behind one call).

## R4. Edit validation (all-or-nothing)
- **Decision**: build the merged user, validate it, and only then write. Rules: name and email non-empty strings; email matches a simple `x@y.z` pattern and is unique case-insensitively among other users; role in `ROLES`; `managerId` null or an active user with role manager, not the user themself; role `hr` forces `managerId` null (an explicit non-null manager with role `hr` is a 400); unknown fields are ignored; `password` and `active` cannot be set here.
- **Rationale**: FR-203..FR-206, FR-214, FR-219.
- **Alternatives**: partial updates applied field by field (violates FR-206).

## R5. Guard rails (409)
- **Decision**: refused with 409 and a clear message only when: the target is the caller and the change is deactivation or a role change (FR-214), or the change would leave zero active HR users (FR-213, checked on the resulting state even though the self rule already makes it hard to reach). A manager with direct reports is **not** refused (FR-215 was replaced, see R6).
- **Rationale**: spec Story 3, scenarios 1 and 2.

## R6. Reassigning reports to HR when a manager is deactivated or demoted
- **Decision**: in the same handler and the same write as the change, set `managerId = null` for every user (active or deactivated) whose `managerId` equals the target, when the change is a deactivation or a role change away from `manager`. Reactivating a manager, or setting a user to `manager`, restores nothing. Reactivating any user has no manager check (their link was already cleared, or still points at an active manager).
- **Rationale**: FR-215 and FR-221. Clearing is how a user "reports to HR" in this system: `canDecideLeave` already lets HR decide anyone's leave and `visibleUserIds` shows a manager only their current reports, so no other code changes; no HR user is recorded as the manager, which would break FR-205 (HR has no manager; managers must be Managers). Clearing links of deactivated users as well keeps invariant 4 true for every user, so reactivation can never fail.
- **Alternatives**: refuse until reassigned (rejected by the clarification); point reports at a named HR user (breaks FR-205 and breaks again if that HR user is deactivated); clear only active reports (leaves stale links that block reactivation).
- **Effects**: pending leave of the reassigned reports is decided by HR from then on; the former manager stops seeing their attendance on the next request (FR-216, SC-206); already-decided requests are unchanged.

## R7. Visibility
- **Decision**: `GET /users`, `GET /attendance`, `GET /leave/balances` keep returning deactivated users' rows (FR-217); `users` and balance rows carry `active`; the UI labels deactivated people. Dropdowns of managers (edit form and add form) list only active managers; `POST /users` also rejects a deactivated manager (FR-218).
- **Rationale**: history stays reviewable; scope rules (`visibleUserIds`) are unchanged.

## R8. Leave interplay
- **Decision**: no change to leave rules. A deactivated user cannot sign in, so cannot raise, cancel or decide; their pending requests stay `pending` and remain decidable by HR or the current manager (FR-216 follows because `canDecideLeave` reads the live `managerId`). When the deactivated user is a manager, R6 moves their reports' pending requests to HR.
- **Rationale**: spec assumptions; avoids silent state changes.
