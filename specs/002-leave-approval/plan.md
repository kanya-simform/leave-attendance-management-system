# Implementation Plan: Leave Requests & Approval

**Branch**: `002-leave-approval` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-leave-approval/spec.md`

## Summary

Add a `leave` collection and leave endpoints to the existing role-enforcing middleware, plus Leave and Approvals tabs in the React app. Date rules (working days, notice, half days, calendar-year check) live in one pure module; balances are **derived** from approved requests (never stored), so approving or cancelling approved leave can never leave a balance out of sync. Approvals also check later years, because carry-over is derived (research.md R6a). No new dependencies.

## Technical Context

**Language/Version**: JavaScript ES modules, Node 20+ (dev: 24), React as in feature 001

**Primary Dependencies**: none added (json-server 0.17 as store, existing middleware)

**Storage**: `server/db.json`, new collection `leave`; balances computed, not stored

**Testing**: `node --test` with an injected clock (`createApp(dbPath, { now, leaveStartYear })`) so date rules are deterministic; fixture `tests/seed.fixture.json`

**Target Platform**: local dev, modern desktop browser

**Project Type**: web application (extends 001)

**Performance Goals**: SC-106 (balances visible within 5 s) is trivially met at this scale

**Constraints**: no new packages; reuse auth and `users.managerId`; all rules server-side

**Scale/Scope**: ≤ 20 users, a few hundred leave records

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | How the plan satisfies it |
|-----------|--------|---------------------------|
| I. Minimal Scope | PASS | Only FR-101..FR-121 from the approved spec; no holidays, accrual/proration, notifications |
| II. Server-Enforced RBAC | PASS | Raise/decide/cancel/list/balance rules in middleware; catch-all 403 still blocks raw routes |
| III. Simple, Fixed Stack | PASS | Zero new dependencies |
| IV. Spec-Driven Flow | PASS | specify → clarify → plan → tasks → implement, via the real commands |
| V. Verifiable Role Behavior | PASS | Allow/deny matrix in contracts/api.md |

Post-design re-check: PASS. Complexity Tracking empty.

## Project Structure

### Documentation (this feature)

```text
specs/002-leave-approval/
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
├── workdays.js     # NEW pure date helpers (working days, add/count, half-day days, overlap, same-year)
├── balance.js      # NEW derived balances: allowance(year,type), used, remaining, carry-over, wouldStayNonNegative(userId, request) for the later-year approval check
├── leave.js        # NEW registerLeave(app, db, { now, leaveStartYear }) — endpoints + rules
├── rbac.js         # + canDecideLeave(user, request, db)
├── app.js          # createApp(dbPath, { now, leaveStartYear }) registers leave routes
└── db.json         # + "leave": []
src/
├── pages/Leave.jsx        # NEW balances, raise form (incl. half days), my requests, cancel (pending/approved)
├── pages/Approvals.jsx    # NEW pending to decide + decided history
├── pages/Balances.jsx     # NEW HR: everyone's balances
└── App.jsx                # tabs: employee/manager +Leave; manager/hr +Approvals; hr +Balances
tests/
├── workdays.test.js, balance.test.js, leave.test.js   # NEW
└── seed.fixture.json      # + "leave": []
```

**Structure Decision**: extend the existing single-package layout; one module per concern; pure modules (`workdays`, `balance`) unit-tested without HTTP.

## Complexity Tracking

No constitution violations; nothing to justify.
