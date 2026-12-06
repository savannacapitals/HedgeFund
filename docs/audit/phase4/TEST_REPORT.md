# Test Report — Phase 4

| Check | Result | Notes |
|---|---|---|
| `npx tsc --noEmit` | Pass | 0 errors |
| `npm test` | Pass, 53/53 | 42 from Phases 1-3 plus 11 new: holding valuation, single-step rounding, NAV and NAV per unit, truncation, holding value, period return (zero/negative), chain-linking, simple gain, Phase 4 separation of duties; drift guard covers 00026 |
| Database tests (`scripts/db-tests/phase4.mjs`) | Pass, 113/113 | Real migrations 00018-00027 on PGlite with Supabase-style roles |
| Database tests (`phase3.mjs`, `phase2.mjs`) | Pass, 174/174 and 74/74 | Regression: unchanged |
| ESLint (new/changed files) | Pass | Temporary `next/core-web-vitals` config, not shipped |
| `next build` | Pass | **Caveat:** Google Fonts are blocked in my sandbox (mocked). Please run the build on your machine. |
| Runtime / UI | N/A | No pages or routes in this phase |
| Real Supabase | Not run | See PHASE_README |

## Database test coverage (all simulated data)
- **End-to-end:** ledger journals + 4,000 units issued via the Phase 3 chain -> instruments -> holdings -> three-person valuation -> NAV -> publish -> performance -> investor valuation.
- **Holdings:** permission gates; future date and float-style quantity refused; recorder cannot approve (including an administrator); rejection needs a reason; unapproved holding cannot be priced; approved holding final and undeletable; second approved quantity for a date refused.
- **Valuation:** JSON-number, stale, future-dated, missing-source, missing/wrong-date FX, unknown and duplicate lines refused; quantity from the holding and value = qty x price x rate (1,000 x 10.00 x 130 = 1,300,000.00); one live valuation per fund/date; preparer and editor cannot review; unpriced holding fails review; reviewed lines frozen; reviewer/operations cannot approve; rejection needs a reason; table constraint forces the approver to differ from the reviewer; approved valuation final.
- **NAV:** needs an approved valuation; blocked by draft journals; excluded account kept out of assets; NAV = 1,050,000 + 1,402,500 - 50,000 = 2,402,500; 4,000 units -> 600.625000 per unit; duplicate date refused; draft is a frozen snapshot; arithmetic is a table constraint; computer, valuation approver and unauthorised roles cannot publish; third person publishes; published NAV immutable, undeletable, untruncatable; double publish refused; publisher cannot supersede; valuation cannot be superseded while used; supersede then recompute flow.
- **Performance:** series in date order; return 620.125/600.625 - 1 = 0.03246618; no interpolation; inverted range refused; draft NAV never in the series.
- **Investor reporting:** holding value 4,000 x 620.125 = 2,480,500.00, invested 400,000, simple gain 2,080,500; latest NAV on or before the date; empty result for no units; simulated data invisible to investors; investors cannot read staff tables or call staff functions; cannot value another investor's holding; with operational data (fixture) an investor sees only their own interests, register and held-fund NAV; an unverified investor sees nothing; operational valuations refused for a non-active fund.
- **TS vs Postgres:** shared vectors (6 valuation, 4 NAV, 4 holding value, 5 period return) asserted in both. Expected values were generated independently with Python `Decimal`.
- **Audit and access:** each action writes an audit row (NAV publication records the publisher); `anon` cannot read any new table or call reporting functions; no direct DML for authenticated; internal builders not callable by clients. Two real defects were found by these tests during development and fixed before delivery (an ambiguous column in `investor_holding_valuation`; a test using an unpriced holding).

## Known limitations of this verification
- Concurrent transactions not run (single-connection PGlite). Not applied to a real Supabase project. Fonts mocked for the build.
