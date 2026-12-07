# Test report — Phase 6
| Check | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| ESLint (temporary next/core-web-vitals config) on changed dirs | no warnings or errors |
| `node scripts/run-tests.cjs` | 74/74 pass (72 + strategy action test + Phase 6 permission test) |
| DB phase2 / phase3 / phase4 | 74 / 174 / 113 pass |
| DB phase5 (report reads incl. strategies, on migrations 00018–00028) | 26/26 pass |
| DB phase6 (new): permissions, RLS isolation (anon denied), maker-checker incl. editor rule, immutability trigger, replace-on-publish, discard/archive, no delete, audit rows, no approval vocabulary | 50/50 pass |
| `next build` (mocked fonts, dummy env) | passes; `/admin/investments/strategies` listed; public strategy pages unchanged |
| Render smoke (mock Supabase) | strategies and funds pages 200, no runtime errors; public `/investments/strategies` 200 |
Not tested: real Supabase, concurrency, the page against a live database with the migration applied.
