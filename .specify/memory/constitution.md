<!--
Sync Impact Report
Version change: 1.0.0 → 1.1.0
Modified principles: I. Minimal Scope (out-of-scope list: user editing and "leave management" removed,
  hard deletion of users added); II. Server-Enforced RBAC (user edit/deactivate rules added)
Added sections: none
Removed sections: none
Deferred items: none
-->
# RBAC Attendance POC Constitution

## Core Principles

### I. Minimal Scope (NON-NEGOTIABLE)
The POC MUST implement only features listed in an approved spec. Anything not in a spec
(attendance corrections, reports, hard deletion of users, real authentication)
MUST NOT be built. Unrequested features are rejected in review, not merged "for later".
Rationale: this is a proof of concept; breadth dilutes the thing being proven.

### II. Server-Enforced RBAC
Authorization MUST be enforced on the server (json-server middleware), never only in the UI.
Hiding a button is a convenience; the API MUST independently reject any request the caller's
role does not permit. The three roles are Employee, Manager (also an Employee) and HR, and a
Manager MUST retain every Employee capability. Raw, unguarded json-server routes MUST NOT be
reachable by clients.
Only HR may edit or deactivate users. Deactivation MUST be enforced on the server: a deactivated
user MUST NOT be able to log in, and their active sessions MUST be revoked. Users MUST be
deactivated, never hard-deleted, so attendance and leave history stay intact.
Rationale: client-side checks are trivially bypassed, and RBAC is the point of this POC.

### III. Simple, Fixed Stack
The frontend MUST be React and the backend MUST be json-server plus a thin role middleware.
New dependencies MUST be justified in the plan; prefer the platform and the standard library
over adding packages.
Rationale: keeps the POC small, reproducible and easy to reason about.

### IV. Spec-Driven Flow
Work MUST follow Spec Kit order: constitution → specify → plan → tasks → implement.
Code MUST trace to a task, and tasks to a spec requirement. Spec changes happen in the spec
first, then flow downward.
Rationale: demonstrating the Spec Kit process is a stated goal of the POC.

### V. Verifiable Role Behavior
Each role-based rule MUST be verifiable: every permission and denial in the spec MUST have at
least one check (an automated API test or a documented manual scenario) covering both the
allowed role and a disallowed role.
Rationale: an RBAC rule that is only tested for the allowed case is not tested.

## Technology & Scope Constraints

- Auth is a POC-grade fake session; it MUST be labelled as such in the README and MUST NOT be
  presented as production-ready. Passwords MUST NOT be reused from any real system.
- Data model is limited to `users` and `attendance` unless a spec adds an entity.
- Attendance rules: one record per user per day; check-in and check-out apply to the caller only.
- Sensitive fields (e.g. passwords) MUST NOT be returned by any API response.

## Development Workflow

- Changes are small and traceable to a task in `tasks.md`.
- Before marking a task done, the author MUST run the app or its tests and confirm the behavior,
  including the denial case for any RBAC-related task.
- Complexity beyond this constitution MUST be recorded and justified in the plan.

## Governance

This constitution supersedes other project practices. Amendments require a written change to
this file with rationale and an updated version line. Versioning follows semantic versioning:
MAJOR for removed or redefined principles, MINOR for added principles or materially expanded
guidance, PATCH for clarifications. Specs, plans and tasks MUST be checked against this
constitution; violations MUST be justified in the plan or fixed.

**Version**: 1.1.0 | **Ratified**: 2026-12-06 | **Last Amended**: 2026-12-07
