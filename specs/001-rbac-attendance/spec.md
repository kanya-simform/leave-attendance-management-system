# Feature Specification: RBAC Attendance Management (POC)

**Feature Branch**: `001-rbac-attendance`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Basic role-based attendance management supporting three roles: Employee, Manager (who is also an Employee) and HR. Features: login/logout with role-gated access; check in/out once a day; view own attendance history; managers view their direct reports' attendance (read-only); HR views everyone's attendance and adds users with a role and manager. Out of scope: leave, attendance corrections/approvals, reports/exports, editing/deleting users, real authentication."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in and record my attendance (Priority: P1)

Any person with an account (Employee, Manager or HR) signs in and records the start and end of their working day by checking in and checking out. They can see their own history of days, check-in times and check-out times.

**Why this priority**: This is the core of an attendance system and is shared by all three roles. On its own it is a usable MVP.

**Independent Test**: Sign in as an Employee, check in, check out, and confirm today's record appears in the history with both times. Sign out and confirm protected screens are no longer reachable.

**Acceptance Scenarios**:

1. **Given** a signed-in user who has not checked in today, **When** they check in, **Then** today's record shows a check-in time and checking in is no longer offered.
2. **Given** a user who has checked in today, **When** they check out, **Then** today's record shows a check-out time and checking out is no longer offered.
3. **Given** a user who already checked in today, **When** they try to check in again, **Then** the attempt is rejected with a clear message and no second record is created.
4. **Given** a user who has not checked in today, **When** they try to check out, **Then** the attempt is rejected with a clear message.
5. **Given** invalid credentials, **When** a person tries to sign in, **Then** access is refused with a clear message.
6. **Given** a user viewing their history, **Then** they see only their own records, newest first.

---

### User Story 2 - Manager reviews their team's attendance (Priority: P2)

A Manager can do everything an Employee can, and additionally can view (read-only) the attendance records of the people who report directly to them.

**Why this priority**: Introduces the first role-differentiated capability, which is the point of the POC.

**Independent Test**: Sign in as a Manager with two direct reports who have checked in; confirm the Manager sees their records, and that an Employee who is not a direct report is not visible.

**Acceptance Scenarios**:

1. **Given** a Manager with direct reports, **When** they open the team view, **Then** they see the attendance of those reports only, identified by name.
2. **Given** an Employee who does not report to this Manager, **When** the Manager views the team, **Then** that Employee's records are not shown or retrievable.
3. **Given** a Manager, **When** they use check-in/out and history, **Then** these work exactly as for an Employee.
4. **Given** an Employee (non-manager), **When** they try to access a team view, **Then** it is not offered and any direct request for another person's records is refused.

---

### User Story 3 - HR sees everyone and manages users (Priority: P3)

HR can view the attendance of all users and add new users, assigning each a role (Employee, Manager or HR) and, optionally, a manager.

**Why this priority**: Completes the three-role model; depends on the others being in place.

**Independent Test**: Sign in as HR, confirm all users' attendance is visible, add a new Employee under a Manager, then sign in as that Employee and as the Manager to confirm the new user can sign in and appears in the Manager's team.

**Acceptance Scenarios**:

1. **Given** HR is signed in, **When** they open the all-attendance view, **Then** records for every user are shown.
2. **Given** HR is signed in, **When** they add a user with name, email, password, role and optional manager, **Then** the user can sign in and has the permissions of that role.
3. **Given** HR adds a user whose email already exists, **When** they submit, **Then** it is rejected with a clear message.
4. **Given** a Manager or Employee, **When** they try to add a user (through the screen or directly), **Then** the request is refused and no user is created.
5. **Given** any role, **When** user lists or attendance are shown, **Then** passwords are never displayed or returned.

---

### Edge Cases

- A user checks in late in the evening or leaves a day without checking out: the record keeps a missing check-out; no automatic correction is made.
- A Manager has no direct reports: the team view shows an empty state.
- A request is made without being signed in, or after signing out: it is refused.
- A user attempts to read or change another person's records by calling the service directly, bypassing the screens: it is refused according to their role.
- HR creates a user with an unknown role or missing fields: rejected with a clear message.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST let a person sign in with email and password and sign out; invalid credentials MUST be refused.
- **FR-002**: System MUST support exactly three roles: Employee, Manager and HR; every user has one role.
- **FR-003**: A Manager MUST have every Employee capability in addition to Manager capabilities.
- **FR-004**: Any signed-in user MUST be able to check in once per calendar day and check out once after checking in, for themselves only.
- **FR-005**: System MUST reject a second check-in on the same day, and a check-out without a prior check-in or after a check-out.
- **FR-006**: Any signed-in user MUST be able to view their own attendance history (date, check-in time, check-out time), newest first.
- **FR-007**: A Manager MUST be able to view, read-only, the attendance of users whose manager is that Manager, and MUST NOT be able to view anyone else's.
- **FR-008**: HR MUST be able to view attendance of all users, read-only.
- **FR-009**: HR MUST be able to add a user with name, email, password, role and optional manager; emails MUST be unique.
- **FR-010**: Only HR MAY add users; all other roles MUST be refused.
- **FR-011**: Access rules (FR-004 to FR-010) MUST be enforced by the service itself, not merely hidden in the screens; unauthenticated requests MUST be refused.
- **FR-012**: Passwords MUST never be shown or returned in any list or response.
- **FR-013**: Screens MUST show only the navigation and actions available to the signed-in user's role.

### Key Entities

- **User**: A person with an account. Attributes: name, email (unique), password, role (Employee, Manager or HR), and optionally the Manager they report to.
- **Attendance Record**: One person's attendance for one calendar day. Attributes: the user, the date, check-in time, check-out time (empty until checked out). At most one per user per day.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user can sign in and complete a check-in in under 30 seconds.
- **SC-002**: 100% of the permission rules in this spec (each allowed action and its denied counterpart for another role) are demonstrably verified before the POC is considered done.
- **SC-003**: Across all attempts in verification, 0 cases occur where a user sees or changes records outside their role's scope, including when bypassing the screens.
- **SC-004**: Users see no password in any screen or response.
- **SC-005**: HR can add a new user who can sign in immediately, in under 1 minute.

## Assumptions

- This is a POC: sign-in uses a simplified session, not production-grade security, and is labelled as such.
- A Manager's team means direct reports only (no multi-level hierarchy).
- "Day" is the calendar date in the server's local time; no time zones, shifts, holidays or weekends logic.
- A user has at most one manager; HR and Managers may or may not have one.
- Initial users (at least one HR, one Manager with two reports) are pre-loaded so the POC can be demonstrated.
- Out of scope: leave management, attendance corrections or approvals, reports and exports, editing or deleting users, password reset, real authentication.
