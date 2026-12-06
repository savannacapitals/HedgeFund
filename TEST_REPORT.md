# Test report — Phase 5
| Check | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| ESLint (next/core-web-vitals, temporary config) on all new/changed dirs | no warnings or errors (pre-existing warnings elsewhere untouched) |
| `node scripts/run-tests.cjs` | 72/72 pass (53 earlier + 14 actions + 5 investor) |
| DB: phase2 / phase3 / phase4 | 74 / 174 / 113 pass |
| DB: phase5 (every report SELECT and RPC runs on real migrations 00018–00027) | 25/25 pass |
| `next build` (mocked fonts, dummy Supabase env) | passes; all new routes listed |
| Render smoke test against a mock Supabase | all 8 admin pages 200 with no runtime errors; invalid UUID → 404; investor pages server-render correct operational figures (value, units, NAV/unit, 5.00% return, register row, download link) |
| Cumulative apply of original + Phases 1–5 ZIPs | only root docs and preserved docs differ |
Not tested: real Supabase/Auth, true concurrency (PGlite single connection), browser-side client layout redirect under a real session, not-linked / not-verified panels visually (covered by unit tests of the state logic).
