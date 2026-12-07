# Data Model: Leave (extends 001)

## Leave Request (collection `leave`)
| Field | Type | Rules |
|-------|------|-------|
| id | integer | auto-assigned |
| userId | integer | the requester; always the caller; role `employee` or `manager` |
| type | `"planned"` \| `"unplanned"` | required |
| startDate | `YYYY-MM-DD` | valid date, a working day; planned: ≥ 2 working days after today; unplanned: = today |
| endDate | `YYYY-MM-DD` | valid date, ≥ startDate, in the same calendar year as startDate |
| startHalf | boolean | default false; first day counts 0.5 |
| endHalf | boolean | default false; last day counts 0.5; the end date must be a working day if true; on a single-day request exactly one of startHalf/endHalf may be true |
| days | number (0.5 steps) | server-computed: workingDays − 0.5 per half end; ≥ 0.5 |
| reason | string | optional, ≤ 200 chars |
| status | `"pending"` \| `"approved"` \| `"rejected"` \| `"cancelled"` | starts `pending` |
| createdAt | ISO timestamp | server-set |
| decidedBy | integer \| null | approver id |
| decidedAt | ISO timestamp \| null | |
| decisionComment | string \| null | optional, ≤ 200 chars |

**State transitions**
```
pending --approve/reject--> approved | rejected      (HR, or requester's manager; never the requester)
pending --cancel----------> cancelled                (requester)
approved --cancel---------> cancelled                (requester only, startDate > today)
```
No other transitions. Overlap rule: a user may not hold two pending/approved requests with overlapping dates.

## Leave Balance (derived, not stored)
| Field | Rule |
|-------|------|
| year | calendar year of the request's start date |
| planned.total | 13 + carry-over; carry(y) = min(2, max(0, total(y−1) − used(y−1))), carry(start year) = 0 |
| unplanned.total | 5, no carry-over |
| used | sum of `days` of the user's **approved** requests of that type starting in that year |
| remaining | total − used; never below 0 in any year (enforced at raise for the request's year, and at approval for the request's year **and every later year** in which the user has approved planned leave, since approval can reduce carry-over) |

Applies to Employees and Managers only; HR has no balance.

## Who can see what
| Role | Leave requests | Balances |
|------|----------------|----------|
| employee | own | own |
| manager | own + direct reports' | own |
| hr | all | everyone's |
