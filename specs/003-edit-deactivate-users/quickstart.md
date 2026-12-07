# Quickstart: Edit and Deactivate Users (feature 003)

Setup and run as in features 001 and 002: `npm install`, `npm run api` (port 3000; restart it to load the new routes), `npm run web` (port 5173), `npm test`.
Seed logins: see the README. Use a throwaway API/database if you do not want to change your dev data (`API_URL`, see the README).

## Scenarios (map to the spec's stories; full allow/deny matrix in [contracts/api.md](contracts/api.md))
1. **Story 1 – edit**: Hannah (HR) → Users tab → edit Sam: change name and manager. The list shows the change. Mark no longer sees Sam under Team (or sees him, if the manager was changed to Mark). Entering Eve's email for Sam is refused with a message and nothing changes.
2. **Story 2 – deactivate**: sign in as Eve in a second browser window; as Hannah deactivate Eve. Eve's window shows the sign-in page on her next action; logging in as Eve says the account is deactivated. Reactivate Eve: login works again and her earlier attendance and leave are still there. Eve is marked "Deactivated" in Hannah's Users, Everyone and Balances views while deactivated.
3. **Story 3 – guard rails**: Hannah cannot deactivate herself or change her own role; with one active HR user, no one can deactivate or demote them. Deactivating Mark while Eve and Sam report to him succeeds: Eve and Sam now show no manager, Hannah sees and decides their leave, and Mark's Team (if he signs in after reactivation) is empty until HR assigns reports again.
4. **Denials**: Eve and Mark get 403 on `PATCH /users/:id` and both POST endpoints; `DELETE /users/:id` returns 403 even for HR; the edit controls are not shown to them.
5. **Add user**: Add-user and edit dropdowns do not list deactivated managers.

Expected: every scenario behaves as stated and `npm test` passes.
