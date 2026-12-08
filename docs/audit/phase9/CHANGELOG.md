# Changelog — Phase 9
## Added
- Migration 00031: compliance tasks, event log, `compliance` permissions, seven workflow functions.
- `/admin/investments/compliance` page, navigation entry and overview tiles.
- `compliance.ts` presentation rules; 7 registry actions.
- Tests: `compliance.test.ts` (5), a Phase 9 permissions test, `scripts/db-tests/phase9.mjs` (45).
## Changed
- Overview "Not yet available" list and text. `listStaffOwners` uses the service role so every staff member sees the full owner list.
- `phase5.mjs` also loads 00031.
## Removed
- Nothing. Earlier migrations untouched.
