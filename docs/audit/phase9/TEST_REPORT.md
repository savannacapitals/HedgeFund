# Test report — Phase 9
| Check | Result |
|---|---|
| `tsc --noEmit` | clean |
| Lint (temporary next/core-web-vitals config on the investments dirs) | no warnings or errors |
| Unit tests | 94 pass, 0 fail (6 new) |
| DB suites on PGlite, phases 2 / 3 / 4 / 5 / 6 / 7 / 8 / 9 | 74 / 174 / 113 / 28 / 50 / 49 / 25 / 45 passed, 0 failed |
| `next build` | succeeds; `/admin/investments/compliance` built |
| Smoke render (mock Supabase, simulated data) | compliance page and overview tiles render (overdue and awaiting sign-off counted) |
## Not tested
- Real Supabase RLS beyond the PGlite model; button clicks in a browser (the actions are covered by the registry drift test and the database tests).
