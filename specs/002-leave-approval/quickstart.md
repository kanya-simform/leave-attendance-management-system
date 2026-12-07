# Quickstart: Leave (feature 002)

Setup and run as in feature 001: `npm install`, `npm run api` (port 3000), `npm run web` (port 5173), `npm test`.
Seed logins: see feature 001 quickstart. Use a weekday for unplanned leave.

## Scenarios (map to the spec's stories; full allow/deny matrix in [contracts/api.md](contracts/api.md))
1. **Story 1 – raise**: Eve → Leave tab. Her balances show planned 13 and unplanned 5. Raise unplanned leave starting today (weekday) and planned leave 2+ working days ahead: both pending. Planned for tomorrow is refused with the notice message; an unplanned request for a future date is refused. A half-day request shows 0.5 day. Requesting more than the balance is refused.
2. **Story 2 – decide**: Mark (Eve's manager) → Approvals tab → approve Eve's request and reject another with a comment. Eve sees status and comment, and her planned balance drops only for the approved one. HR sees and decides everyone's requests; Mark cannot decide his own or a non-report's.
3. **Approval over balance**: with two pending requests that together exceed the balance, approving the second is refused and it stays pending. Later-year case (automated test with an injected clock): next-year planned leave is approved using carried-over days; approving more planned leave in the earlier year that would shrink the carry-over below that use is refused and stays pending.
4. **Story 3 – balances & cancel approved**: Eve cancels approved future leave with no approver; her balance is restored. Cancelling approved leave that starts today or earlier is refused. HR → Balances tab lists everyone's balances; Eve cannot see Sam's.
5. **Denials**: HR has no Leave tab and `POST /leave` as HR returns 403; a manager's `GET /leave/balances` returns 403; raw `PATCH /leave/1` returns 403.
6. **Carry-over** (automated test with an injected clock): 3 planned days used in the start year → 2 carry into the next year (planned total 15); unused unplanned days do not carry.

Expected: every scenario behaves as stated and `npm test` passes.
