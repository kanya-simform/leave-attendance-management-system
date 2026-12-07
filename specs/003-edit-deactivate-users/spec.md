# Feature Specification: Edit and Deactivate Users

**Feature Branch**: `003-edit-deactivate-users`

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "HR can edit a user's name, email, role and manager, and can deactivate or reactivate a user. Deactivated users cannot log in and their active sessions end immediately. Users are never hard-deleted. Nobody except HR can edit or deactivate users."

## Clarifications

### Session 2026-12-07

- Q: What happens to a manager's direct reports when that manager is deactivated or stops being a Manager? → A: They are automatically reassigned to HR: their manager is cleared (no manager), so HR decides their leave and the former manager no longer sees their attendance. Deactivating such a manager is not refused (replaces the earlier refusal in FR-215). Reactivating the manager does not give the reports back.
- Q: What happens to a deactivated user's own manager link when that manager is deactivated? → A: It is cleared too, so reactivating a user never fails because of their manager.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Edit a user's details (Priority: P1)

HR corrects or updates a person's name, email, role or manager (for example after a promotion or a team change) without having to recreate the account, so their attendance and leave history stay attached to them.

**Why this priority**: Changing role and manager is how reporting lines stay correct, which drives who sees whose attendance and who approves whose leave. It is the core of the feature.

**Independent Test**: As HR, open the user list, change Sam's manager to another manager and his name, and confirm the change is shown; log in as the new manager and see Sam's attendance; as an Employee or Manager, confirm editing is not possible.

**Acceptance Scenarios**:

1. **Given** HR is signed in and a user exists, **When** HR changes that user's name, email, role or manager to valid values, **Then** the change is saved and shown immediately in the user list.
2. **Given** an Employee reports to Manager A, **When** HR reassigns them to Manager B, **Then** Manager B sees their attendance and leave requests and Manager A no longer does.
3. **Given** HR enters an email already used by another user, **When** HR saves, **Then** the change is refused with a clear message and nothing changes.
4. **Given** a signed-in Employee or Manager, **When** they try to edit any user (including themselves) through the app or directly through the API, **Then** the attempt is refused.
5. **Given** HR chooses a manager who is not an active Manager, **When** HR saves, **Then** the change is refused with a clear message.

---

### User Story 2 - Deactivate and reactivate a user (Priority: P2)

HR deactivates someone who has left or should no longer have access, and can reactivate them later. A deactivated person can no longer sign in and any session they have open stops working straight away. Their history is kept.

**Why this priority**: Removing access is the main security need, but it only matters once users can be managed (Story 1).

**Independent Test**: Sign in as Eve in one session, deactivate Eve as HR, confirm Eve's open session is rejected on its next request and a new login fails; reactivate Eve and confirm a new login works and her earlier attendance and leave are still there.

**Acceptance Scenarios**:

1. **Given** an active user with an open session, **When** HR deactivates them, **Then** their next request through that session is refused as signed out.
2. **Given** a deactivated user, **When** they try to log in with correct credentials, **Then** login is refused with a message that the account is deactivated.
3. **Given** a deactivated user, **When** HR reactivates them, **Then** they can log in again with their existing credentials and their earlier attendance and leave history is intact.
4. **Given** an Employee or Manager, **When** they try to deactivate or reactivate any user through the app or directly through the API, **Then** the attempt is refused.
5. **Given** any user, **When** anyone tries to delete them, **Then** no way to do so exists and the request is refused.

---

### User Story 3 - Keep reporting lines and access safe (Priority: P3)

The system stops HR from accidentally leaving the organisation in a broken state: no HR lockout, and no one reporting to a deactivated or non-manager person (their reports move to HR automatically).

**Why this priority**: These guard rails prevent hard-to-fix mistakes but do not block the main flows.

**Independent Test**: With only one active HR user, try to deactivate or demote them and confirm it is refused; deactivate a manager who still has active direct reports and confirm the reports now have no manager, HR sees and decides their leave, and the former manager no longer sees their attendance.

**Acceptance Scenarios**:

1. **Given** exactly one active HR user, **When** HR tries to deactivate that user or change their role, **Then** it is refused with a clear message.
2. **Given** HR is signed in, **When** HR tries to deactivate their own account, **Then** it is refused.
3. **Given** a Manager with active direct reports, **When** HR deactivates them or changes their role away from Manager, **Then** the change succeeds and each of those reports has no manager from then on, so HR decides their leave and the former manager no longer sees their attendance.
4. **Given** that manager is later reactivated (or set back to Manager), **When** HR looks at the earlier reports, **Then** they still have no manager until HR assigns one.
5. **Given** a deactivated user, **When** HR looks for a manager to assign to someone, **Then** deactivated users are not offered.

### Edge Cases

- A user is deactivated while holding several open sessions: all of them stop working.
- A user is deactivated while they have pending leave requests: the requests stay in the records and are not silently approved, rejected or deleted; they can still be decided by whoever is entitled to decide them.
- A manager is deactivated while a direct report has a pending leave request: the report loses their manager, so the request is decided by HR; already-decided requests are unchanged.
- A deactivated employee whose manager is deactivated or demoted later: their manager link is cleared too, so reactivating them always works and they simply have no manager.
- A user's manager is changed while their leave request is pending: the request is decided by the new manager (or HR); already-decided requests are unchanged.
- A user's role is changed to HR: they have no manager and no leave balance from then on; their earlier history is kept.
- A user's role is changed from Employee to Manager (or back) while they have a manager: the rules for who may be their manager still apply.
- HR edits a user and submits no actual change: the request succeeds with no effect.
- Email is changed to the same email in a different letter case as another user: treated as a duplicate.
- An edit is rejected: no field is partly saved.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-201**: HR MUST be able to edit any user's name, email, role and manager.
- **FR-202**: Editing MUST be refused for everyone who is not HR, including editing one's own details, and the refusal MUST be enforced independently of what the interface shows.
- **FR-203**: A user's email MUST stay unique across all users (case-insensitive); a duplicate MUST be refused with a clear message.
- **FR-204**: Name and email MUST be non-empty, and email MUST be a valid email address; role MUST be one of Employee, Manager or HR.
- **FR-205**: A user's manager, when set, MUST be an active user whose role is Manager; HR users MUST have no manager.
- **FR-206**: An edit MUST be all-or-nothing: if any field is invalid, no field is changed.
- **FR-207**: HR MUST be able to deactivate any active user and reactivate any deactivated user.
- **FR-208**: Deactivating and reactivating MUST be refused for everyone who is not HR, enforced independently of the interface.
- **FR-209**: A deactivated user MUST NOT be able to log in; the message MUST say the account is deactivated.
- **FR-210**: Deactivating a user MUST end all of their open sessions immediately, so their next request is refused as not signed in.
- **FR-211**: Reactivating a user MUST let them log in again with their existing credentials; sessions ended by deactivation are not restored.
- **FR-212**: Users MUST NOT be hard-deleted: no way to delete a user exists, and their attendance and leave history MUST remain intact and attributable to them.
- **FR-213**: The system MUST always have at least one active HR user: deactivating the last active HR user, or changing their role, MUST be refused.
- **FR-214**: HR MUST NOT be able to deactivate their own account or change their own role.
- **FR-215**: When a Manager is deactivated or their role is changed away from Manager, every user whose manager they are, active or deactivated, MUST automatically have their manager cleared (no manager), so HR decides their leave and the former manager no longer sees their attendance. This MUST NOT be refused because of direct reports.
- **FR-216**: Changing a user's manager MUST take effect immediately for visibility and approval: the new manager (and not the old one) sees the user's attendance and decides their pending leave.
- **FR-217**: Deactivated users MUST remain visible to HR in the user list, attendance and balances views, clearly marked as deactivated, so history stays reviewable.
- **FR-218**: Deactivated users MUST NOT be offered as a manager when assigning or creating users, and MUST NOT be able to raise leave or check in (they cannot sign in).
- **FR-219**: No password is shown or changed by this feature, and no API response MUST include a password.
- **FR-220**: Every permission and refusal above MUST have an automated check or documented manual scenario covering both the allowed role (HR) and a disallowed role.
- **FR-221**: Reactivating a Manager, or setting a user back to Manager, MUST NOT restore any earlier reports; HR assigns reports again if wanted. Reactivating any user MUST NOT fail because of their manager link.

### Key Entities

- **User** (existing): gains an active/deactivated status. Name, email, role and manager become editable by HR. A user is never removed; deactivated users keep all their history.
- **Session** (existing, in-memory): a signed-in period for a user; ends immediately when that user is deactivated.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-201**: After HR deactivates a user, 100% of that user's open sessions are refused on their next request and 0 new logins succeed until reactivation.
- **SC-202**: HR can change a user's role, manager, name or email, and see the result, in under 1 minute.
- **SC-203**: 100% of edit, deactivate and reactivate attempts by Employees and Managers are refused, whether attempted through the app or directly.
- **SC-204**: After deactivation and later reactivation, 100% of the user's earlier attendance and leave records are still present.
- **SC-205**: The organisation never ends up with zero active HR users, and no user, active or deactivated, ever reports to a deactivated or non-Manager person through this feature.
- **SC-206**: After a manager change, the new manager sees the user's attendance and pending leave on their next view, and the old manager no longer does.

## Assumptions

- Only HR users manage users; there is no separate admin role.
- Deactivation is the only way to remove a user; there is no hard deletion, archive or export.
- Passwords are not editable here; password reset stays out of scope (as before).
- Deactivated users stay in history views for HR and are marked as deactivated; other roles see them only where their history already shows them.
- Pending leave of a deactivated user is left untouched (not auto-rejected); deciding it follows the existing leave approval rules.
- Reassigning a deactivated or demoted manager's reports to HR means clearing their manager (a user without a manager is decided by HR, as already the case for leave); no specific HR user is recorded as their manager. Choosing a different manager afterwards is a normal edit.
- HR users have no manager and no leave balance; changing a user to HR clears their manager.
- Creating users (feature 001) keeps working as before, with the same rule that a chosen manager must be an active Manager.
- No audit log of who changed what is included (out of scope for this POC).
