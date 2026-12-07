# User Management API Contract (extends 001; `Authorization: Bearer <token>`; errors `{ "error": "<message>" }`)

Unauthenticated requests return 401 before any other check. No response includes `password`. User views include `active` (boolean).

| Method & path | Roles | Success | Failure |
|---|---|---|---|
| `POST /login` (changed) | public | unchanged | 401 invalid credentials; **403 "Your account is deactivated"** when credentials are correct but the user is deactivated |
| `PATCH /users/:id` `{name?,email?,role?,managerId?}` | hr | 200 updated user | 400 empty name/invalid email/bad role/manager not an active manager/manager is the user/manager given for role hr; 403 non-HR; 404 unknown id; 409 duplicate email, own role change, last active HR; a role change away from manager clears the managerId of everyone reporting to them (never refused) |
| `POST /users/:id/deactivate` | hr | 200 user with `active:false`; all their sessions revoked; if they were a manager, every user whose `managerId` was theirs now has `managerId: null` | 403 non-HR; 404; 409 self, last active HR |
| `POST /users/:id/reactivate` | hr | 200 user with `active:true`; restores no reports | 403 non-HR; 404 |
| `POST /users` (changed) | hr | unchanged | 400 also when the manager is deactivated |
| `GET /users`, `GET /attendance`, `GET /leave/balances` (changed) | as before | rows for deactivated users still included, users/balance rows carry `active` | — |
| anything else, incl. `DELETE /users/:id`, `PUT /users/:id` | — | — | 403 (for every role, HR included) |

Deactivate/reactivate on a user already in that state succeeds without change (idempotent).

## Required test matrix (Constitution V)
| Rule | Allowed | Denied |
|---|---|---|
| FR-201 edit fields | HR changes name, email, role, manager | — |
| FR-202 edit | HR | employee, manager (own and others') → 403 |
| FR-203 unique email | new email, same user's own email | another user's email, different case → 409 |
| FR-204 validation | valid values | empty name, bad email, bad role → 400 |
| FR-205 manager rule | active manager, null | employee, HR, deactivated manager, self → 400; manager given with role hr → 400 |
| FR-206 all-or-nothing | — | valid name + invalid email → 400 and name unchanged |
| FR-207/208 deactivate, reactivate | HR | employee, manager → 403 |
| FR-209 login | active user, reactivated user | deactivated user → 403 (wrong password still 401) |
| FR-210 sessions | — | open token from before deactivation → 401 on next request, all tokens of that user |
| FR-211 reactivate | login works again, old token stays dead | — |
| FR-212 no delete | — | `DELETE /users/:id` as HR, employee → 403; history intact after deactivate |
| FR-213/214 HR safety | deactivating another HR while two are active | last active HR, self-deactivate, self role change → 409 |
| FR-215 reports | deactivate or demote a manager with reports → 200; reports' `managerId` becomes null (active and deactivated reports alike) | — |
| FR-216 manager change | new manager sees attendance and decides pending leave | old manager no longer sees them (empty attendance, decide → 403) |
| FR-217 visibility | HR still sees deactivated user in users, attendance, balances | — |
| FR-218 | — | assigning a deactivated manager on create → 400 |
| FR-216/221 after reassignment | HR decides the former reports' pending leave; reactivated or re-promoted manager gets no reports back; reactivating a report always → 200 | former manager: attendance of former reports empty, deciding their leave → 403 |
