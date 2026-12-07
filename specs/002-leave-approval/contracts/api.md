# Leave API Contract (extends 001; `Authorization: Bearer <token>`; errors `{ "error": "<message>" }`)

All endpoints require authentication (401 otherwise). Request views include `requesterName` and `days`.

| Method & path | Roles | Success | Failure |
|---|---|---|---|
| `POST /leave` `{type,startDate,endDate,startHalf?,endHalf?,reason?}` | employee, manager | 201 request (`status: pending`) | 400 bad type/dates, weekend start, end before start, different calendar years, bad half-day flags, notice rule, unplanned not today, reason too long; 403 hr; 409 overlap or insufficient balance |
| `GET /leave` | any | 200 own + decidable requests, newest first | — |
| `POST /leave/:id/approve` `{comment?}` | hr, requester's manager | 200 request (days deducted via derivation) | 400 comment too long; 403 not allowed / own request / employee; 404; 409 not pending, or approval would take the balance below zero in the request's year or any later year (request stays pending) |
| `POST /leave/:id/reject` `{comment?}` | same | 200 request | 400; 403; 404; 409 not pending |
| `POST /leave/:id/cancel` | requester | 200 request (`cancelled`) | 403 not the requester; 404; 409 already decided-rejected/cancelled, or approved and `startDate <= today` |
| `GET /leave/balance?year=` | employee, manager | 200 `{year, planned:{total,used,remaining}, unplanned:{...}}` for the caller | 400 bad year; 403 hr |
| `GET /leave/balances?year=` | hr | 200 list `[{userId, name, role, year, planned, unplanned}]` for all employees and managers | 400 bad year; 403 non-HR |
| anything else (e.g. `PATCH/DELETE /leave/:id`) | — | — | 403 |

## Required test matrix (Constitution V)
| Rule | Allowed | Denied |
|---|---|---|
| FR-101 raise | employee, manager | hr → 403 |
| FR-102 planned notice | exactly 2 working days out; raised Fri → Tue | 1 working day, today, past; raised Fri → Mon → 400 |
| FR-103 unplanned | today (working day) | tomorrow, past, weekend → 400 |
| FR-104/119 length & half days | single day, 0.5 single day, range over a weekend, half start/end | end < start, weekend-only, both halves on one day, half end on weekend, spanning two years → 400 |
| FR-105 overlap | adjacent; same dates after reject/cancel | overlap with pending/approved → 409 |
| FR-107/111 cancel pending | requester | other user 403; rejected/cancelled → 409 |
| FR-108..110 decide | manager of requester; hr any | non-report, own, employee → 403 |
| FR-111 only pending | — | decide approved/rejected/cancelled → 409 |
| FR-112 decision recorded | requester sees decider, time, comment | — |
| FR-113 scopes | per role | employee own only; manager excludes non-reports |
| FR-116/118 balances | 13/5 start; approval deducts; reject/pending don't; carry-over min(2, left) into next year, unplanned none | — |
| FR-117/118 insufficient | exactly the remaining balance OK | one more → 409 at raise; approval over balance → 409 and still pending |
| FR-118 later years | approving earlier-year leave when no later year relies on the carry-over | approving earlier-year planned leave that would shrink the carry-over below what already-approved next-year leave uses → 409, still pending |
| FR-102 weekend notice | raised Mon → Wed start OK; raised Sat/Sun/Fri → Tue start OK | raised Sat/Sun → Mon start → 400 |
| FR-120 balance visibility | own; hr all | other's balance 403; hr own 403; non-HR list 403 |
| FR-121 cancel approved | requester, start > today, balance restored | start ≤ today → 409; non-requester → 403 |
| FR-114 | — | no token 401; raw `PATCH/PUT/DELETE /leave/1` → 403 |
