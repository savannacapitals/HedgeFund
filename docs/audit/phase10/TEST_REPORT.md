# Test report — Phase 10
| Check | Result |
|---|---|
| `tsc --noEmit` | clean |
| Lint (temporary next/core-web-vitals config on the investments dirs) | no warnings or errors |
| Unit tests | 101 pass, 0 fail (7 new) |
| DB suites on PGlite, phases 2 to 10 | 74 / 174 / 113 / 30 / 50 / 49 / 25 / 45 / 37 passed, 0 failed |
| `next build` | succeeds; `/admin/investments/risk` built |
| Smoke render (mock Supabase, simulated data) | risk page (grid, filters, overdue review) and overview tiles render |
## Not tested
- Real Supabase RLS beyond the PGlite model; button clicks in a browser (the actions are covered by the registry drift test and the database tests).
