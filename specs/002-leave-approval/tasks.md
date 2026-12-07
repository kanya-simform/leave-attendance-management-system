---

description: "Task list for Leave Requests & Approval"
---

# Tasks: Leave Requests & Approval

**Input**: Design documents from `/specs/002-leave-approval/`

**Prerequisites**: plan.md, spec.md (with Clarifications), research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: Included. Constitution Principle V requires an allowed and a denied case for every rule; the matrix is in [contracts/api.md](contracts/api.md). Tests use `tests/seed.fixture.json` and an injected clock.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1 = raise and track leave, US2 = approve or reject, US3 = balances and cancel approved leave
- Paths are relative to the repository root. "data-model.md `Leave.x`" means that field's definition in [data-model.md](data-model.md) (Leave Request); "Leave Balance" means its derived-balance section.

## Phase 1: Setup

- [X] T001 [P] Add an empty `"leave": []` collection to `server/db.json` and to `tests/seed.fixture.json` (keep all existing data in `server/db.json` untouched)

---

## Phase 2: Foundational (blocks all stories)

**⚠️ No user story work can begin until this phase is complete**

- [X] T002 [P] Create `server/workdays.js`: pure helpers on `YYYY-MM-DD` strings — `fmtLocal(date)`, `isValidDate`, `isWorkingDay` (Mon–Fri), `addWorkingDays(date, n)` (moves forward day by day from the given date and counts working days only, so Fri, Sat and Sun + 2 = Tuesday and Mon + 2 = Wednesday; research.md R4), `countWorkingDays(start, end)`, `requestDays(start, end, startHalf, endHalf)` (research.md R3), `overlaps(a, b)`, `sameYear(a, b)` (FR-102, FR-104, FR-105, FR-119)
- [X] T003 [P] Create `tests/workdays.test.js`: weekend handling, Fri/Sat/Sun + 2 working days = Tuesday and Mon + 2 = Wednesday, ranges over weekends, half-day counts (single-day 0.5; range with half start/end), invalid dates such as `2026-02-30`, overlap edges, same-year check
- [X] T004 [P] Create `server/balance.js`: derived balances per data-model.md "Leave Balance" — `allowance(db, userId, year, type)` (planned 13 + carry, unplanned 5), `used(...)` from approved requests only, `remaining(...)`, carry(y) = min(2, max(0, total(y−1) − used(y−1))) with carry(`leaveStartYear`) = 0 (research.md R1, R2), and `staysNonNegative(db, userId, request)` which tentatively counts a request as approved and checks remaining ≥ 0 for its year and, for planned leave, every later year in which the user has approved planned leave (research.md R6a) (FR-116, FR-118)
- [X] T005 [P] Create `tests/balance.test.js` using an in-memory db object: 13/5 for a new user; only approved requests reduce balance (pending, rejected, cancelled do not); half days count 0.5; carry-over of 2 when ≥ 2 planned days unused, less if fewer unused, none for unplanned, none in the start year, the 2-day cap does not compound across years; `staysNonNegative` false when approving earlier-year planned leave would shrink the carry below what approved next-year leave already uses, true otherwise, and unplanned leave only checks its own year
- [X] T006 [P] Add `canDecideLeave(user, request, db)` to `server/rbac.js` (HR any; manager only for requests whose requester's `managerId` equals their id; never the requester; employees never) (FR-108, FR-109, FR-110)
- [X] T007 Update `server/app.js`: `createApp(dbPath, { now = () => new Date(), leaveStartYear = 2026 } = {})` and register leave routes from a new `server/leave.js` (`registerLeave(app, db, { now, leaveStartYear })`) before the catch-all 403; create `server/leave.js` with the module skeleton only (FR-114)
- [X] T008 Update `tests/helpers.js`: `startApi(opts)` passes options through to `createApp`; export shared test helpers — `at(y, m, d)` (fixed local-noon clock), `planned(start, end?)`, `unplanned(start, end?)` request builders — used by the three leave test files

**Checkpoint**: unit tests for workdays and balance pass; API still boots with the catch-all 403 intact.

---

## Phase 3: User Story 1 - Raise and track my leave (Priority: P1) 🎯 MVP

**Goal**: Employees and Managers raise planned/unplanned leave (full or half days), see their requests, and cancel pending ones; HR cannot raise.

**Independent Test**: quickstart scenario 1 — raise planned and unplanned leave, see both pending; notice, unplanned-today, half-day and balance refusals; cancel a pending request.

### Tests for User Story 1

- [X] T009 [P] [US1] Create `tests/leave.raise.test.js` (fixed clocks Wed 2026-12-09, Fri 2026-12-11, Sat 2026-12-12, local noon): employee and manager raise, HR → 403; planned boundaries (Wed: Fri OK, Thu not; raised Fri: Mon refused, Tue accepted; raised Sat: Mon refused, Tue accepted; raised Mon: Tue refused, Wed accepted); unplanned today OK, tomorrow/past/weekend refused; end before start, weekend start, weekend-only range, bad date/type, reason over limit, range spanning two calendar years → 400; half days (single 0.5, half start/end, both halves on one day refused, half end on a weekend refused); overlap 409 and allowed after reject/cancel; insufficient balance → 409 (exactly remaining OK, +0.5 refused) and balance unchanged by pending; cancel pending by owner OK, others 403, non-pending 409, unknown id 404; client-supplied `userId`/`status`/`createdAt` ignored; list shows own requests only, newest first (FR-101..107, FR-111, FR-113, FR-117, FR-119)

### Implementation for User Story 1

- [X] T010 [US1] In `server/leave.js` implement `POST /leave`: role gate (employee/manager only), validate and compute per data-model.md `Leave.type`, `Leave.startDate`, `Leave.endDate`, `Leave.startHalf`, `Leave.endHalf`, `Leave.days`, `Leave.reason`; set `Leave.userId`, `Leave.status` (pending) and `Leave.createdAt` server-side; apply the notice rule, unplanned-today rule, same-calendar-year rule, overlap rule and balance check for the request's year (409 with the remaining balance in the message) (FR-101..106, FR-117, FR-119)
- [X] T011 [US1] In `server/leave.js` implement `GET /leave` (own requests for now, with `requesterName`, newest first) and `POST /leave/:id/cancel` for pending requests (requester only; 403/404/409 per contracts/api.md) updating `Leave.status` (FR-107, FR-111, FR-113)
- [X] T012 [P] [US1] Create `src/pages/Leave.jsx`: request form (type, start, end, "half day at start" and "half day at end" checkboxes, reason), "unplanned" pre-fills today, my-requests table with type, dates, days, status pill, decision comment and Cancel for pending; server errors shown inline (FR-101..107, FR-119)
- [X] T013 [US1] Wire in `src/App.jsx`: load `/leave` with the other data, add the "Leave" tab for roles `employee` and `manager` only (FR-115)

**Checkpoint**: Story 1 works end to end and is demonstrable alone (MVP).

---

## Phase 4: User Story 2 - Approve or reject leave (Priority: P2)

**Goal**: Managers decide their direct reports' requests, HR decides anyone's; approval deducts days; nobody decides their own; no year's balance ever goes below zero.

**Independent Test**: quickstart scenarios 2 and 3 — approve and reject with comments, requester sees the decision, balance changes only on approval, approval over balance (this year or a later year) is refused and stays pending.

### Tests for User Story 2

- [X] T014 [P] [US2] Create `tests/leave.decide.test.js`: manager decides a report, HR decides anyone (including a manager's); own request → 403, non-report → 403, employee → 403; unknown id 404; non-pending (approved/rejected/cancelled) → 409; decider, time and comment recorded and visible to the requester; comment over limit → 400; a manager with their own manager: that manager and HR can decide, other managers cannot; list scopes (employee own only, manager own + reports', HR all); approval deducts from the balance, rejection and pending do not; approval that would exceed the balance → 409 and the request stays pending; **later-year case** with an injected clock: next-year planned leave approved on carried-over days, then approving earlier-year planned leave that would shrink the carry-over below that use → 409 and still pending; no token → 401; raw `PATCH/PUT/DELETE /leave/1` → 403 (FR-108..114, FR-118)

### Implementation for User Story 2

- [X] T015 [US2] In `server/leave.js` implement `POST /leave/:id/approve` and `/reject` using `canDecideLeave`: set `Leave.status`, `Leave.decidedBy`, `Leave.decidedAt`, `Leave.decisionComment`; approval refuses with 409, leaving the request pending, when `staysNonNegative` from `server/balance.js` is false (FR-108..112, FR-118)
- [X] T016 [US2] Extend `GET /leave` in `server/leave.js` to include requests the caller may decide (manager: direct reports'; HR: all) alongside their own (FR-113)
- [X] T017 [P] [US2] Create `src/pages/Approvals.jsx`: pending requests from others with requester, type, dates, days, reason, optional comment box, Approve and Reject; a "Decided" table below; errors shown inline (FR-108, FR-109, FR-112)
- [X] T018 [US2] Wire the "Approvals" tab for roles `manager` and `hr` in `src/App.jsx` (FR-115)

**Checkpoint**: Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - See balances and cancel approved leave (Priority: P3)

**Goal**: People see their own balances, HR sees everyone's, and requesters can cancel their own approved leave before it starts.

**Independent Test**: quickstart scenarios 4–6 — balance drops on approval and is restored by cancelling approved future leave; started leave cannot be cancelled; HR lists all balances; carry-over into the next year.

### Tests for User Story 3

- [X] T019 [P] [US3] Create `tests/leave.balance.test.js`: `GET /leave/balance` for employee and manager returns 13/5 totals and updates after approvals; HR → 403 on `/leave/balance`; `GET /leave/balances` as HR lists all employees and managers, as manager or employee → 403; another person's balance is never returned to non-HR; bad `year` → 400; cancel approved: requester with start after today OK and balance restored; start today or earlier → 409; someone else → 403; carry-over with an injected clock in the next year (3 planned days used → planned total 15; fewer unused days → smaller carry; unplanned never carries) (FR-116, FR-120, FR-121)

### Implementation for User Story 3

- [X] T020 [US3] In `server/leave.js` extend `POST /leave/:id/cancel` for approved requests: requester only and `Leave.startDate` after today, no approver, sets `Leave.status` to cancelled so the derived balance is restored (FR-121)
- [X] T021 [US3] In `server/leave.js` implement `GET /leave/balance?year=` (employee/manager, own) and `GET /leave/balances?year=` (HR only, all employees and managers) using `server/balance.js` (FR-116, FR-120)
- [X] T022 [P] [US3] Update `src/pages/Leave.jsx`: show own planned/unplanned remaining (total, used, remaining) and a Cancel button on approved requests that start after today (FR-120, FR-121)
- [X] T023 [P] [US3] Create `src/pages/Balances.jsx`: HR table of everyone's remaining planned and unplanned days for the current year; wire the "Balances" tab for role `hr` in `src/App.jsx` (FR-120, FR-115)

**Checkpoint**: All three stories work independently and together.

---

## Phase 6: Polish & Cross-Cutting

- [X] T024 [P] Update `README.md`: leave feature summary, rules (notice incl. weekend requests, unplanned today, half days, balances 13/5 with carry-over of up to 2 planned days, cancelling approved leave, later-year approval check), the new endpoints, and the revised out-of-scope list
- [X] T025 Run `npm test` and `npm run build`; fix any failures
- [ ] T026 Walk through every scenario in `specs/002-leave-approval/quickstart.md` in a browser as each role, including the denial cases (needs a browser; stop any plain json-server on port 3000 first)
  - Partial (2026-12-06): browser-verified scenarios 1 (raise planned, Sunday unplanned refused), 2 (manager approve, balance 13→10), HR tabs/Balances, and scenario 5 denials via API. Not yet walked in browser: reject-with-comment, half-day, over-balance, planned-too-soon, cancel approved future.

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories; Phase 6 last.
- Foundational: T002 → T003; T004 needs T002; T005 needs T004; T006 is independent; T007 needs the modules it imports (T004, T006); T008 needs T007.
- US1 depends only on Foundational. US2 builds on US1's `server/leave.js` and `GET /leave` (T011). US3 builds on US2 (approval creates the used days it reports) and on `Leave.jsx` from US1.
- Within a story: tests first (they should fail), then API, then UI. Each story's tests are in their own file, so they never conflict with another story's tests.

## Parallel Examples

- Phase 2: T002, T004 (after T002), T006 together; then T003 and T005.
- US1: T009 (tests) alongside T012 (UI) once Foundational is done; T010 → T011 are sequential (same file).
- US3: T019, T022 and T023 touch different files and can run once T020/T021 are agreed.

## Implementation Strategy

- **MVP**: Phases 1–3 (US1): raising, tracking and cancelling pending leave, with notice, unplanned-today, half-day and balance rules enforced. Stop and validate.
- **Incremental**: add US2 (decisions, deductions and the later-year check), then US3 (balances and cancelling approved leave), re-running the full test suite after each.
- Every task traces to spec FR ids (noted inline), per the constitution's Spec-Driven Flow.
