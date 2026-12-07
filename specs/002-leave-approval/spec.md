# Feature Specification: Leave Requests & Approval

**Feature Branch**: `002-leave-approval`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Leave approval. Employees and managers can raise leave requests; HR cannot. Two types: planned (must be raised at least 2 working days before) and unplanned (can be applied the same day). A request covers a date range, counted in working days (Mon-Fri). Managers approve or reject their direct reports' requests. HR can approve or reject anyone's. A manager's own leave is decided by their own manager, or by HR if they have none. Nobody decides their own request. Requesters can cancel their own pending requests."

**Relationship to 001**: Feature 001 listed leave management as out of scope. This feature adds it; everything else in 001 is unchanged.

## Clarifications

### Session 2026-12-06

- Q: How much leave does each person get, and how is it tracked? → A: Each Employee and Manager has a yearly balance of 13 days of planned leave and 5 days of unplanned leave, tracked separately by type; HR has no balance because HR cannot raise leave.
- Q: When are days deducted from the balance? → A: Only when a request is approved; pending, rejected, and cancelled-while-pending requests never change the balance.
- Q: What if a request needs more days than the remaining balance of its type? → A: It is refused.
- Q: Are half days supported? → A: Yes; a request can be a full day or a half day. A single-day request can be 0.5 day, and a multi-day request can start and/or end with a half day, each counted as 0.5 working day.
- Q: Can approved leave be cancelled, and by whom? → A: The requester can cancel their own approved leave that has not started yet, with no approver needed; the days are restored to the balance of its type. Approved leave that has already started cannot be cancelled.
- Q: Who can see balances? → A: Each person sees their own balances; HR sees everyone's.
- Q: Should an approval be refused if the requester's balance is by then too low? → A: Yes; the approval is refused with a clear message and the request stays pending, so a balance never goes below zero.
- Q: When does the yearly balance reset, and what happens to unused days? → A: Balances reset on 1 January to 13 planned and 5 unplanned days. Up to 2 unused planned days carry over into the next year; unused unplanned days do not carry over.
- Q: Should approving earlier-year leave be refused if it would leave a later year's balance below zero (because it shrinks the carried-over days that year relied on)? → A: Yes; the approval is refused with a clear message and the request stays pending, so no year's balance is ever below zero.
- Q: When planned leave is raised on a Saturday or Sunday, what is the earliest start date? → A: Tuesday. Working days are counted forward from the day of the request (Monday is day 1, Tuesday is day 2), so a Saturday or Sunday request behaves like a Friday request.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Raise and track my leave (Priority: P1)

An Employee or Manager raises a leave request choosing a type (planned or unplanned), a start and end date, and an optional reason. They see all their own requests with status (pending, approved, rejected, cancelled) and any decision comment, and can cancel a request that is still pending.

**Why this priority**: Without raising requests there is nothing to approve, and this is where both timing rules live.

**Independent Test**: Sign in as an Employee, raise a planned request with enough notice and an unplanned request starting today, see both as pending, cancel one. Try a planned request with too little notice and see it refused.

**Acceptance Scenarios**:

1. **Given** a signed-in Employee or Manager, **When** they raise a planned request whose start date is at least 2 working days after today, **Then** it is created as pending.
2. **Given** a planned request whose start date is less than 2 working days away (or in the past), **When** submitted, **Then** it is refused with a message explaining the notice rule.
3. **Given** today is a working day, **When** a user raises an unplanned request starting today, **Then** it is created as pending.
4. **Given** an unplanned request whose start date is not today, **When** submitted, **Then** it is refused with a message that future leave must be planned.
5. **Given** a request whose end date is before its start date, or that contains no working days, **When** submitted, **Then** it is refused.
6. **Given** a user who already has a pending or approved request overlapping the dates, **When** they submit another, **Then** it is refused.
7. **Given** a pending request of mine, **When** I cancel it, **Then** it shows as cancelled and can no longer be approved or rejected.
8. **Given** HR, **When** they try to raise a request, **Then** it is refused and no leave-request screen is offered.
9. **Given** a single-day request marked as a half day, **When** submitted, **Then** it is created counting 0.5 day.
10. **Given** a multi-day request that starts and/or ends on a half day, **When** submitted, **Then** it counts the working days between, with each half-day end counting 0.5.
11. **Given** a request that needs more days than the remaining balance of its type (13 planned / 5 unplanned per year), **When** submitted, **Then** it is refused with a message showing the remaining balance.
12. **Given** a pending request, **When** it is created, rejected or cancelled, **Then** the balance does not change.

---

### User Story 2 - Approve or reject leave (Priority: P2)

A Manager sees pending leave requests from their direct reports, and HR sees pending requests from everyone. An approver approves or rejects a pending request, optionally adding a comment. A Manager's own leave is decided by their own manager (if they have one) or by HR; nobody can decide their own request.

**Why this priority**: Completes the approval loop and exercises the role rules.

**Independent Test**: Eve (who reports to Mark) raises leave; Mark sees and approves it; Eve sees it approved with his comment. HR rejects another pending request. Mark cannot decide his own request, or a request from someone who does not report to him.

**Acceptance Scenarios**:

1. **Given** a pending request from a direct report, **When** their Manager approves or rejects it, **Then** its status changes, and the decider, time and comment are recorded and visible to the requester.
2. **Given** a pending request from anyone, **When** HR approves or rejects it, **Then** the same happens.
3. **Given** a Manager, **When** they try to decide a request from someone who is not their direct report, or their own request, **Then** it is refused.
4. **Given** an Employee, **When** they try to approve or reject any request, **Then** it is refused.
5. **Given** a request that is not pending (approved, rejected or cancelled), **When** anyone tries to decide it, **Then** it is refused.
6. **Given** a Manager who has their own manager, **When** they raise leave, **Then** that manager and HR can decide it; **if** they have no manager, only HR can.
7. **Given** any user listing leave, **Then** they see only their own requests plus, for approvers, those they may decide.
8. **Given** a pending request, **When** it is approved, **Then** its days are deducted from the requester's balance of that type.
9. **Given** an approval that would take the requester's balance of that type below zero in the request's year or in any later year (by reducing carry-over), **When** an approver tries it, **Then** it is refused with a message and the request stays pending.

---

### User Story 3 - See balances and cancel approved leave (Priority: P3)

Each Employee and Manager sees their own remaining planned and unplanned balances. HR sees everyone's balances. A requester can cancel their own approved leave before it starts, with no approver, and the days return to their balance.

**Why this priority**: Makes balances visible and lets people undo approved leave; builds on stories 1 and 2.

**Independent Test**: Eve has leave approved for a future date; her planned balance drops by that many days; she cancels it and the balance is restored. HR lists balances for everyone. Mark cannot see Sam's balance.

**Acceptance Scenarios**:

1. **Given** an Employee or Manager, **When** they open their leave view, **Then** they see remaining planned and unplanned days for the year.
2. **Given** HR, **When** they view balances, **Then** they see every Employee's and Manager's remaining planned and unplanned days.
3. **Given** a Manager or Employee, **When** they request another person's balance, **Then** it is refused.
4. **Given** the requester's own approved leave that starts after today, **When** they cancel it, **Then** it becomes cancelled, no approver is involved, and its days are restored to the balance of its type.
5. **Given** approved leave that starts today or earlier, **When** the requester tries to cancel it, **Then** it is refused.
6. **Given** someone other than the requester, **When** they try to cancel approved leave, **Then** it is refused.

---

### Edge Cases

- Working days are Monday to Friday; public holidays are not considered. A request must start on a working day, and only working days count towards its length.
- Raised on a weekend: planned notice counts working days forward from the day it is raised (raised Friday, Saturday or Sunday, the earliest start is Tuesday; raised Monday, Wednesday); an unplanned request cannot be raised on a non-working day.
- A manager with no manager of their own: HR decides their leave.
- Approving leave in an earlier year can reduce the days carried into the next year; it is refused if a later year already relies on those days (see FR-118).
- A request spanning two calendar years is refused with a message to split it.
- Approved leave cannot be cancelled once its start date is today or earlier.
- Two pending requests may each fit the balance but not together; the balance is only checked at raising and again at approval (see FR-118).
- A half day on a non-working day does not exist: half-day ends must fall on working days.
- Rejected and cancelled requests do not block new requests for the same dates.
- A reason or comment that is too long is refused with a message.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-101**: Employees and Managers MUST be able to raise a leave request with type (planned or unplanned), start date, end date and an optional reason. HR MUST NOT be able to raise leave.
- **FR-102**: A planned request MUST start on a working day at least 2 working days after the day it is raised; otherwise it MUST be refused.
- **FR-103**: An unplanned request MUST start on the day it is raised, which MUST be a working day; otherwise it MUST be refused.
- **FR-104**: A request MUST have an end date on or after its start date and MUST contain at least 0.5 working day; working days are Monday to Friday.
- **FR-105**: A user MUST NOT have two overlapping requests that are pending or approved.
- **FR-106**: A new request MUST start as pending; the date and time it was raised is set by the system, never supplied by the user.
- **FR-107**: A requester MUST be able to cancel their own pending request, and only that.
- **FR-108**: A Manager MUST be able to approve or reject pending requests of their direct reports, optionally with a comment.
- **FR-109**: HR MUST be able to approve or reject any pending request, optionally with a comment.
- **FR-110**: Nobody MAY decide their own request, and Employees MUST NOT decide any request.
- **FR-111**: Only pending requests MAY be approved or rejected; a pending request MAY be cancelled by its requester, and an approved request MAY be cancelled only as FR-121 allows.
- **FR-112**: Each decision MUST record who decided, when, and the comment, and the requester MUST be able to see them.
- **FR-113**: Users MUST see only their own requests plus, for Managers, those of their direct reports and, for HR, all requests.
- **FR-114**: All of the above MUST be enforced by the service itself, not only hidden in the screens; unauthenticated requests MUST be refused.
- **FR-115**: Screens MUST offer leave actions only to the roles allowed to use them.
- **FR-116**: Each Employee and Manager MUST have a calendar-year balance of 13 days of planned leave and 5 days of unplanned leave, tracked separately by type, reset on 1 January. Up to 2 unused planned days MUST carry over into the next year's planned balance; unused unplanned days MUST NOT carry over. HR has no balance.
- **FR-117**: A request MUST be refused if the days it needs exceed the remaining balance of its type.
- **FR-118**: Days MUST be deducted only when a request is approved; an approval that would take the balance of its type below zero, in the request's year or in any later year through reduced carry-over, MUST be refused, leaving the request pending. Pending, rejected and cancelled-while-pending requests MUST NOT change any balance.
- **FR-119**: A request MUST be a full day or a half day: a single-day request MAY be 0.5 day, and a multi-day request MAY start and/or end with a half day; each half day counts as 0.5 working day.
- **FR-120**: Each person MUST be able to see their own remaining planned and unplanned balances, and HR MUST be able to see everyone's; nobody else's balances MAY be visible to anyone else.
- **FR-121**: A requester MUST be able to cancel their own approved leave whose start date is after today, without any approver; cancelling MUST restore its days to the balance of its type. Approved leave starting today or earlier MUST NOT be cancellable, and nobody except the requester MAY cancel it.

### Key Entities

- **Leave Request**: A user's request for time off. Attributes: requester, type (planned or unplanned), start date, end date, optional reason, whether each end is a half day, number of days (in 0.5 steps), status (pending, approved, rejected, cancelled), time raised, and decision details (decider, decision time, comment) once decided.
- **Leave Balance**: A person's remaining leave for the year, one for planned and one for unplanned leave (starting at 13 and 5 days).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-101**: A user can raise a leave request in under 1 minute.
- **SC-102**: 100% of the rules above are demonstrably verified, each allowed action with its denied counterpart, including both notice rules at their boundaries.
- **SC-103**: In verification, 0 cases occur of a user deciding a request they are not allowed to decide, or seeing requests outside their scope, including when bypassing the screens.
- **SC-104**: An approver can find and decide a pending request in under 30 seconds.
- **SC-105**: In verification, 0 cases occur where a balance goes below zero or changes for any reason other than an approval or the cancellation of approved leave, in any year.
- **SC-106**: A person can see their remaining balances within 5 seconds of opening the leave view.

## Assumptions

- Working days are Monday to Friday in server-local time; public holidays and company calendars are out of scope.
- "At least 2 working days before" means the start date is at least 2 working days after the day of the request (raised Monday, earliest start Wednesday).
- Unplanned leave must start on the day it is raised; leave for a later day must be planned.
- Out of scope: attachments, notifications, and any effect on attendance check-in.
- Balances are whole-year allowances with no accrual during the year. The year is the calendar year (1 January to 31 December). Carried-over days become part of the new year's planned balance and are used like any other planned days; they do not compound beyond the 2-day cap at the next year-end.
- A leave request must fall within a single calendar year; a person needing leave across New Year raises two requests.
- A manager's approver is their own manager, or HR when they have none; this reuses the existing manager link on users from feature 001.
- A Manager decides only their direct reports' requests (no multi-level hierarchy).
