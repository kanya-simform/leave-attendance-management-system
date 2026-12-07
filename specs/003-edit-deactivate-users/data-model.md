# Data Model: Edit and Deactivate Users (extends 001)

## User (collection `users`)
| Field | Type | Rules |
|-------|------|-------|
| id | integer | auto-assigned, never reused, never deleted |
| name | string | non-empty, trimmed |
| email | string | valid email, unique case-insensitively across all users |
| password | string | plain text (POC); never returned; not editable here |
| role | `"employee"` \| `"manager"` \| `"hr"` | editable by HR only |
| managerId | integer \| null | null, or an **active** user with role `manager` other than the user; always null for role `hr`; set to null automatically when its manager is deactivated or stops being a manager (any user, active or deactivated) |
| active | boolean | new field; missing = true; set false by deactivate, true by reactivate |

Public view (`publicUser`): all fields except `password`, with `active` always present as a boolean.

## State transitions
```
active --deactivate--> deactivated   (HR; all sessions revoked)
deactivated --reactivate--> active   (HR; no manager check needed: stale links were already cleared)
manager deactivated or demoted --> every user with managerId = that manager gets managerId = null (same write)
```
No other transitions; no removal.

## Invariants (checked on every edit, deactivate, reactivate)
1. Emails unique (case-insensitive).
2. At least one active HR user always exists.
3. When a manager is deactivated or changed away from manager, their reports' `managerId` is cleared in the same write (never refused); reactivating or re-promoting them restores no reports.
4. For every user, active or deactivated, `managerId` is null or refers to an active manager (enforced when the link is set and by invariant 3).
5. The caller cannot deactivate themselves or change their own role.

## Session (in-memory token map, existing)
`token → userId`. Deactivation deletes every entry for that userId.
