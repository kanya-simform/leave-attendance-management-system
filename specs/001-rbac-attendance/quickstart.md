# Quickstart: validate the POC

## Prerequisites
Node.js 20+ and npm.

## Setup and run
```bash
npm install
npm run api    # terminal 1: API on http://localhost:3000
npm run web    # terminal 2: app on http://localhost:5173
```
Run API tests: `npm test` (uses a temporary database; seed data is untouched).

## Seed logins (POC only)
| Role | Email | Password |
|------|-------|----------|
| HR | hr@co.com | hr123 |
| Manager | manager@co.com | mgr123 |
| Employee (reports to Manager) | eve@co.com | emp123 |
| Employee (reports to Manager) | sam@co.com | emp123 |

## Scenarios (map to spec stories; full allow/deny matrix in [contracts/api.md](contracts/api.md))
1. **Story 1**: sign in as Eve → Check in → Check out → today's row shows both times; check-in/out
   buttons are disabled; log out, protected screens unreachable. Wrong password is refused.
2. **Story 2**: Eve and Sam check in; sign in as Manager → Team tab lists both by name. Sign in as HR,
   add a new employee with no manager; Manager's Team view does not show them.
3. **Story 3**: sign in as HR → Everyone tab shows all records; Users tab adds a user; the new user can
   sign in. Duplicate email is rejected with a message.
4. **Denials**: as Eve, the UI has no Team or Users tab, and `curl -X POST localhost:3000/users` with Eve's
   token returns 403; `curl localhost:3000/db` returns 403 or 401.
5. **No secrets**: no response or screen contains any password.

Expected: every scenario behaves as stated; `npm test` passes.
