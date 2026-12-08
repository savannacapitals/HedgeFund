# Changelog — Phase 10
## Added
- Migration 00032: risk register tables, `risk` permissions, six workflow functions.
- `/admin/investments/risk` page, navigation entry and overview tiles.
- `risk.ts` presentation rules; 6 registry actions.
- Tests: `risk.test.ts` (6), a Phase 10 permissions test, `scripts/db-tests/phase10.mjs` (37).
## Changed
- Overview "Not yet available" list now only Fund activation; text updated.
- `permissions.test.ts` read-only-roles rule exempts `risk`; `phase5.mjs` also loads 00031-00032.
## Removed
- Nothing. Earlier migrations untouched.
