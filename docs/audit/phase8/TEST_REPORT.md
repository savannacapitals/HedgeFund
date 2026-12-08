# Test report — Phase 8
| Check | Result |
|---|---|
| `tsc --noEmit` | clean |
| Lint (temporary next/core-web-vitals config on admin, investor, api and lib dirs) | no warnings or errors |
| Unit tests | 88 pass, 0 fail (3 new) |
| DB suites on PGlite, phases 2 / 3 / 4 / 5 / 6 / 7 / 8 | 74 / 174 / 113 / 26 / 50 / 49 / 25 passed, 0 failed |
| `next build` | succeeds; `/investor/verification` and `/api/investor/documents` built |
| Smoke render (mock Supabase, simulated data) | admin profiles list shows "1 waiting"; investor Verification page renders its server content and ships the upload form chunk |
## Not tested
- A real file upload into Supabase Storage and the full browser round trip.
- Real Supabase RLS beyond the PGlite model.
