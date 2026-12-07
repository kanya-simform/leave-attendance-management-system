# Data Model: RBAC Attendance (POC)

## User (`users`)
| Field | Type | Rules |
|-------|------|-------|
| id | integer | auto-assigned |
| name | string | required, non-empty |
| email | string | required, unique (case-insensitive), used to sign in |
| password | string | required; stored plain (POC); never returned by any endpoint |
| role | `"employee"` \| `"manager"` \| `"hr"` | required |
| managerId | integer \| null | optional; MUST reference an existing user with role `manager` |

**Relationships**: a user has at most one manager; a manager has many direct reports
(`users.managerId = manager.id`). Only one level (no hierarchy walk).

## Attendance Record (`attendance`)
| Field | Type | Rules |
|-------|------|-------|
| id | integer | auto-assigned |
| userId | integer | references `users.id`; always the authenticated caller on create |
| date | string `YYYY-MM-DD` | server-local date; unique together with `userId` |
| checkIn | ISO timestamp | set at creation |
| checkOut | ISO timestamp \| null | null until check-out; set once |

**State transitions** (per user per day):
`none --check-in--> checked-in --check-out--> done`. Any other transition is rejected (409).

## Visibility scope (derived, not stored)
| Role | Users visible | Attendance visible |
|------|---------------|--------------------|
| employee | self | own |
| manager | self + direct reports | own + direct reports |
| hr | all | all |

Seed: 1 HR, 1 Manager, 2 Employees reporting to the Manager (see quickstart for logins).
