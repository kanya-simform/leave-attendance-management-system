# RBAC Attendance (POC)

Employee / Manager / HR attendance tracking. React (Vite) + json-server with a role-enforcing middleware.
Built with Spec Kit; specs live in `specs/001-rbac-attendance/` (attendance), `specs/002-leave-approval/` (leave) and `specs/003-edit-deactivate-users/` (user management).

## Features

Three roles: **Employee**, **Manager** (also an Employee, so keeps every Employee capability) and **HR**.
Every rule is enforced by the API; the UI only hides what a role cannot use.

| Feature                                                     | Employee | Manager             | HR       |
| ----------------------------------------------------------- | -------- | ------------------- | -------- |
| Log in / log out                                            | ✅       | ✅                  | ✅       |
| Check in / check out (once per day, own record only)        | ✅       | ✅                  | ✅       |
| View own attendance history                                 | ✅       | ✅                  | ✅       |
| View direct reports' attendance (read-only)                 | –        | ✅                  | –        |
| View everyone's attendance (read-only)                      | –        | –                   | ✅       |
| Add users                                                   | –        | –                   | ✅       |
| Edit a user's name, email, role and manager                 | –        | –                   | ✅       |
| Deactivate / reactivate users                               | –        | –                   | ✅       |
| Raise leave (planned / unplanned, full or half days)        | ✅       | ✅                  | –        |
| View own leave balance and requests                         | ✅       | ✅                  | –        |
| Cancel own pending leave, or approved leave not yet started | ✅       | ✅                  | –        |
| Approve / reject leave                                      | –        | direct reports only | anyone's |
| View everyone's leave balances                              | –        | –                   | ✅       |

Nobody can decide their own leave request. Raw json-server routes are blocked, and passwords are never returned by the API.

## Run

```bash
npm install
npm run api   # terminal 1 -> http://localhost:3000
npm run web   # terminal 2 -> http://localhost:5173
npm test      # API role tests (use tests/seed.fixture.json, not your dev data)
```

The web proxy targets `http://localhost:3000` by default; set `API_URL` to point it at another API
(e.g. `API_URL=http://localhost:3100 npm run web`). If you changed the API code, restart `npm run api`.

### Attendance (feature 001)

- One attendance record per user per day; check-in and check-out apply to the caller only.
- Managers see their direct reports' attendance, HR sees everyone's; both are read-only.
- HR adds users (name, email, password, role, manager).

## Leave (feature 002)

Employees and managers raise **planned** or **unplanned** leave over a date range (working days = Mon–Fri, no holidays);
HR cannot raise leave. Spec: `specs/002-leave-approval/`.

- **Notice:** planned leave must start at least 2 working days after the day it is raised (raised Fri/Sat/Sun → earliest
  start Tuesday; raised Mon → Wednesday). Unplanned leave must start today, on a working day.
- **Half days:** a request may start and/or end on a half day (0.5 each); a single day can be 0.5. A request must stay
  within one calendar year.
- **Balances:** every employee and manager has 13 planned + 5 unplanned days per calendar year. Up to 2 unused planned
  days carry into the next year (unplanned never carry). Balances are derived from approved requests; days are
  deducted only when a request is approved. A request needing more than the remaining balance is refused, and an
  approval is refused if it would push this or a later year below zero.
- **Approval:** a manager approves/rejects their direct reports' requests, HR anyone's. A manager's own leave goes to
  their own manager, or HR if they have none. Nobody decides their own request.
- **Cancelling:** the requester can cancel a pending request, or approved leave that has not started (no approver
  needed; the days return to the balance).
- **UI tabs:** Employee: My attendance, Leave. Manager: My attendance, Leave, Team, Approvals. HR: My attendance,
  Everyone, Approvals, Balances, Users (no Leave tab).
- **API:** `POST /leave`, `GET /leave`, `POST /leave/:id/approve|reject|cancel`, `GET /leave/balance`,
  `GET /leave/balances` (HR). Contract: `specs/002-leave-approval/contracts/api.md`.

  ### User management (feature 003)

  HR can edit a user's name, email, role and manager, and deactivate or reactivate users. Spec: `specs/003-edit-deactivate-users/`.

- **Deactivation:** a deactivated user cannot log in (the API answers 403 "Your account is deactivated" once the password is right) and every open session of theirs ends immediately. Reactivating lets them log in again with the same credentials; old sessions stay dead.
- **Never deleted:** there is no delete. Deactivated users keep their attendance and leave history and stay visible to HR (marked "Deactivated") in People, Everyone and Balances.
- **Reporting lines:** a manager must be an _active_ Manager; HR users have no manager. When a manager is deactivated or stops being a Manager, everyone reporting to them (active or deactivated) loses their manager, so HR decides their leave. Reactivating the manager does not give the reports back.
- **Safeguards:** HR cannot deactivate themselves or change their own role, and there is always at least one active HR user. An edit is all-or-nothing, and emails stay unique (any letter case).
- **API:** `PATCH /users/:id`, `POST /users/:id/deactivate`, `POST /users/:id/reactivate` (HR only). `DELETE`/`PUT` stay blocked. Contract: `specs/003-edit-deactivate-users/contracts/api.md`.
- Existing data needs no change: a user without an `active` field counts as active. Restart `npm run api` to load the new routes.

**Verification:** 81 automated API tests cover every allow/deny rule. Browser walkthroughs have confirmed:

- Leave (`specs/002-leave-approval/quickstart.md`): raising, the weekend unplanned refusal, manager approval
  (balance 13 → 10), HR Balances/Approvals and the 403 denials. Still to walk through in the browser: reject with
  comment, half days, over-balance, planned-too-soon and cancelling approved leave (all covered by automated tests).
- User management (`specs/003-edit-deactivate-users/quickstart.md`): editing with a duplicate-email refusal,
  deactivating and reactivating, the ended session and login refusal, reports cleared when a manager is deactivated,
  the self-deactivation refusal and the 403 denials.

## Code conventions

Source files (`server/`, `src/`, `tests/`, config) contain no code comments. Behaviour and the reasoning behind it live
in the Spec Kit artifacts under `specs/` (spec, plan, research, data model, contracts) and in this README.

## Seed logins

| Role                          | Email          | Password |
| ----------------------------- | -------------- | -------- |
| HR                            | hr@co.com      | hr123    |
| Manager                       | manager@co.com | mgr123   |
| Employee (reports to Manager) | eve@co.com     | emp123   |
| Employee (reports to Manager) | sam@co.com     | emp123   |

## ⚠️ POC-grade security

Passwords are stored in plain text in `server/db.json` and sessions are in-memory tokens that reset when the
API restarts. Do not use real credentials or deploy this as is.

## Out of scope

Public holidays, leave accrual or proration, attendance corrections/approvals, reports/exports, hard deletion of users, password reset, an audit log of user changes, real auth.
