# Research: RBAC Attendance (POC)

## R1. json-server version
- **Decision**: `json-server@0.17.x`.
- **Rationale**: stable `jsonServer.router()`/`create()` with Express-style middleware and a
  lowdb handle (`router.db`) that the middleware uses directly. 1.x is beta with a different API.
- **Alternatives**: json-server 1.x (unstable API); plain Express + file DB (violates the
  "json-server backend" requirement).

## R2. Where role rules live
- **Decision**: the middleware owns the public API (`/login`, `/me`, `/users`, `/attendance*`) and a
  final catch-all returns 403, so json-server's generic CRUD routes are unreachable.
  Rules are centralised in `server/rbac.js`.
- **Rationale**: json-server has no authorization; letting its router handle writes would let any
  user edit any record (violates Constitution II).
- **Alternatives**: json-server-auth plugin (extra dependency, coarse per-resource rules, cannot
  express "direct reports only").

## R3. POC authentication
- **Decision**: `POST /login` returns a random opaque token kept in an in-memory map on the server;
  clients send `Authorization: Bearer <token>`. Tokens vanish on server restart. Passwords are
  plain text in `db.json` and never returned. Documented as POC-grade.
- **Rationale**: stops trivial identity forging via a user-id header at almost no cost; avoids JWT
  and hashing dependencies.
- **Alternatives**: `x-user-id` header (forgeable by anyone), JWT + bcrypt (out of POC scope).

## R4. "Day" and time handling
- **Decision**: server derives the date in server-local time as `YYYY-MM-DD`; timestamps stored as
  ISO strings. Clients never send dates or times.
- **Rationale**: matches the spec assumption and prevents clients backdating records.

## R5. One record per user per day
- **Decision**: check-in inserts `{userId, date, checkIn, checkOut:null}` only if none exists for
  (userId, date); check-out sets `checkOut` on that record once. Single-process Node plus
  synchronous lowdb writes make this race-free for the POC.
- **Alternatives**: DB unique index (json-server has none).

## R6. Frontend
- **Decision**: Vite + React with `useState`/`useEffect`; no router or state library (tabs held in
  state); Vite dev proxy forwards `/api/*` to the API to avoid CORS. Session token in
  `sessionStorage`.
- **Rationale**: minimal dependencies (Constitution III).

## R7. Testing
- **Decision**: `node --test` with global `fetch`, starting `createApp()` on an ephemeral port against
  a temp copy of the seed DB.
- **Rationale**: no test dependency; exercises the real HTTP surface where RBAC is enforced.
