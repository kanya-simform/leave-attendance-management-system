# API Contract (served by the middleware on :3000; the web app reaches it at `/api/*`)

Auth: all endpoints except `POST /login` require `Authorization: Bearer <token>`.
Errors are JSON `{ "error": "<message>" }`. Passwords never appear in any response.

| Method & path | Allowed roles | Success | Failure |
|---------------|---------------|---------|---------|
| `POST /login` body `{email,password}` | public | 200 `{token, user}` | 401 invalid credentials |
| `POST /logout` | any | 204 (token revoked) | 401 |
| `GET /me` | any | 200 `user` | 401 |
| `GET /users` | any | 200 users in caller's scope (self / self+reports / all) | 401 |
| `POST /users` body `{name,email,password,role,managerId?}` | hr | 201 `user` | 400 invalid/missing fields or bad managerId, 403 non-HR, 409 duplicate email |
| `GET /attendance` | any | 200 records in caller's scope, newest first | 401 |
| `POST /attendance/check-in` | any (self only) | 201 record | 409 already checked in today |
| `POST /attendance/check-out` | any (self only) | 200 record | 409 not checked in / already checked out |
| anything else (incl. raw json-server routes, PUT/PATCH/DELETE) | — | — | 403 |

Unauthenticated requests to protected endpoints return 401 before any other check.

## Required test matrix (Constitution V)
| Rule | Allowed case | Denied case |
|------|--------------|-------------|
| FR-001 login | valid creds → token | wrong password → 401; no token → 401 |
| FR-004/005 check-in/out | employee, manager, hr each succeed | 2nd check-in 409; out before in 409; 2nd out 409 |
| FR-006 own history | each role sees own rows | another employee's rows absent |
| FR-007 team view | manager sees both reports | manager does not see non-report employee |
| FR-008 all view | hr sees every user's rows | employee/manager scoped (above) |
| FR-009/010 add user | hr 201; new user can log in | employee 403; manager 403; duplicate email 409 |
| FR-011 server enforcement | — | raw `PATCH /attendance/1`, `DELETE /users/1`, `GET /db` → 403 |
| FR-012 no passwords | `/users`, `/me`, `/login`, POST `/users` responses lack `password` | — |
