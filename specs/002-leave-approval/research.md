# Research: Leave Requests & Approval

## R1. Balances: derived, not stored
- **Decision**: remaining(user, year, type) = allowance(year, type) − sum of days of that user's **approved** requests starting in that year.
- **Rationale**: approve, and cancelling approved leave, then automatically change the balance with no extra write (FR-118, FR-121) and drift is impossible. Pending, rejected and cancelled never count (FR-118).
- **Alternatives**: stored balance rows (must be kept in sync on every transition; carry-over would be stale for future years).

## R2. Allowance and carry-over
- **Decision**: unplanned allowance = 5 every year. Planned allowance(y) = 13 + carry(y), carry(y) = min(2, max(0, allowance(y−1) − approvedPlanned(y−1))) for y > `leaveStartYear`; carry(leaveStartYear) = 0. `leaveStartYear` defaults to 2026 (the year the feature ships) and is injectable for tests.
- **Rationale**: spec says up to 2 unused planned days carry over and unplanned never does; a fixed start year ends the recursion without needing per-user join dates (all users are treated as active since the start year; proration is out of scope).
- **Alternatives**: a per-user join date (new data not in the spec).
- **Spec gap**: the spec does not state the start year or that all users are treated as active since then; recorded here and flagged for the spec's Assumptions (analysis finding F5).

## R3. Request length and half days
- **Decision**: body has `startHalf` and `endHalf` booleans. days = workingDays(start, end) − 0.5·[startHalf] − 0.5·[endHalf]. Single-day request: exactly one of the two flags set means 0.5; both set is refused (0 days). A half-day end must fall on a working day.
- **Rationale**: matches FR-119 with no extra concepts (no AM/PM selection).

## R4. Dates and clock
- **Decision**: all dates are server-local `YYYY-MM-DD`; weekends are Sat/Sun; notice rule `start ≥ addWorkingDays(today, 2)` where counting moves forward day by day from the request day and only working days count, so a request raised Fri, Sat or Sun has Tuesday as the earliest start and Monday gives Wednesday (clarified: Tuesday for weekend requests); unplanned `start = today` and today is a working day; a request must start and end in the same calendar year (spec assumption); the clock is injected (`now`) so tests don't depend on the real date (which may be a weekend).

## R5. Who may decide, cancel, view
- **Decision**: decide = HR, or the requester's `managerId`; never the requester (FR-108..110). Cancel pending = requester; cancel approved = requester and `startDate > today` (FR-121). List = own + decidable. Own balance: employee/manager; all balances: HR only.
- **Rationale**: reuses the manager link from feature 001.

## R6. Balance checks
- **Decision**: at raise and at approval, refuse (409) if days > remaining for the request's year and type. Approval refusal leaves the request pending (clarified).
- **Rationale**: pending requests don't hold days (clarified), so the approval-time check is what keeps a balance from going negative (SC-105).

## R6a. Approval must also protect later years (clarified)
- **Decision**: because carry-over is derived (R1/R2), approving *planned* leave in year *y* can shrink the carry into *y+1*, *y+2*… Approval therefore tentatively counts the request as approved and requires `remaining ≥ 0` for year *y* and for every later year in which the user has approved planned leave (years with no approved leave cannot go negative); otherwise it is refused with 409 and the request stays pending. Unplanned leave has no carry-over, so only year *y* is checked.
- **Rationale**: keeps SC-105 true in every year without storing balances.
- **Alternatives**: freeze carry-over on 1 January (needs stored snapshots and breaks the derived-balance simplicity); allow negative balances (rejected by the spec).

## R7. Overlap
- **Decision**: ranges overlap if `aStart ≤ bEnd && bStart ≤ aEnd`; only pending and approved requests block (FR-105).
