# Test Report — Phase 1

| Check | Result | Notes |
|---|---|---|
| `npx tsc --noEmit` | Pass | Zero errors |
| `npm test` | Pass, 15/15 | Enquiry validation (consent, category, interests, email, length, card/credential screening, no client-controlled status/ID fields, non-object input) and content guard (no %, amounts, authorisation or target-return claims; fund and all strategies Proposed/unapproved; undecided terms marked). All test data simulated. |
| Migration 00018 | Pass | Executed on a real Postgres engine (PGlite): valid insert OK; bad email, uppercase email, bad category, empty interests, short name, bad status all rejected; `updated_at` trigger works; anon and authenticated can neither read nor insert. |
| ESLint | Pass on new/changed files | Run with a temporary `next/core-web-vitals` config that is NOT shipped (repo has none). 0 warnings/errors. |
| `next build` | Pass | All new routes compile; 6 strategy pages prerendered. **Caveat:** this sandbox blocks Google Fonts, so the build used Next's font-mocking. Please run `npm run build` on your machine/Vercel to confirm with real fonts. |
| Runtime checks | Pass | All 7 investments URLs 200; unknown strategy 404; existing `/`, `/research` still 200. API: empty body returns 422 with field errors; honeypot returns silent 200 without storing; invalid JSON 400; with no service key it fails closed with 503. Form shows field errors and server error alert. |
| Visual/responsive | Pass | Desktop dark/light, 390px mobile: no horizontal overflow. Header verified without overlap at 901, 920, 960, 1024, 1180px. |

## Not tested
- A real end-to-end insert through the API into your Supabase project (needs your credentials; do the smoke test in the README).
- RLS under Supabase's actual role setup (verified on PGlite with equivalent roles and grants).
- Automated browser tests, screen-reader testing, and the throttling limits under concurrent load.
- Real Playfair Display rendering (screenshots used fallback serif).
