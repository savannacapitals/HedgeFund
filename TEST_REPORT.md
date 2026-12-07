# Test report — Phase 7
| Check | Result |
|---|---|
| `tsc --noEmit` | clean |
| Lint (temporary next/core-web-vitals config on investments dirs) | no warnings or errors |
| Unit tests (`node scripts/run-tests.cjs`) | 85 pass, 0 fail (11 new) |
| DB suites on PGlite, phase 2 / 3 / 4 / 5 / 6 / 7 | 74 / 174 / 113 / 26 / 50 / 49 passed, 0 failed |
| `next build` | succeeds |
| Smoke render (mock Supabase, simulated data) | list, filters, enquiry and profile pages render, no page errors; overdue follow-up shown and counted |
## Not tested
- A real invitation email through Supabase Auth/SMTP.
- Real Supabase RLS beyond the PGlite model.
