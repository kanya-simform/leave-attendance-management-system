# Project rules

- Every new feature MUST go through Spec Kit: `/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`
  (`/speckit-clarify` and `/speckit-analyze` optional). Never hand-write files under `specs/`, and never write feature code
  before its spec, plan and tasks exist. Constitution: `.specify/memory/constitution.md`.
- Tests use their own fixture (`tests/seed.fixture.json`); `server/db.json` is dev data and may change.
