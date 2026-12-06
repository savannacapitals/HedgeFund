# Test Report — Phase 3

| Check | Result | Notes |
|---|---|---|
| `npx tsc --noEmit` | Pass | 0 errors |
| `npm test` | Pass, 42/42 | 28 from Phases 1-2 plus 14 new: exact decimal maths, rounding modes, FX selection/translation, revaluation sign convention, journal preview, unit truncation, shared vectors, permission drift guard now covers 00023, Phase 3 separation of duties |
| Database tests (`scripts/db-tests/phase3.mjs`) | Pass, 174/174 | Real migrations 00018-00025 on PGlite with Supabase-style roles |
| Database tests (`scripts/db-tests/phase2.mjs`) | Pass, 74/74 | Regression: unchanged |
| ESLint (new/changed files) | Pass | Temporary `next/core-web-vitals` config, not shipped. 0 warnings/errors |
| `next build` | Pass | **Caveat:** Google Fonts are blocked in my sandbox, so Next's font mocking was used. Please run the build on your machine. |
| Runtime / UI | N/A | No pages or routes were added in this phase |
| Real Supabase | Not run | See PHASE_README, known limitations |

## Database test coverage (all simulated data)
- **Reference data / funds:** currencies seeded and permission-gated; a new fund is always `proposed`; funds cannot be activated or inserted by clients; one open functional-currency row per fund; inception date bounded; `operational` data refused while not active.
- **FX:** new rate is a draft; creator cannot approve; unapproved rates never returned; rows cannot be edited or deleted; a correction is version 2 and wins; rejection needs a reason; same-pair and zero rates refused; conflicting approved sources are refused until a source is named; max-age window; direct pairs only (no inversion).
- **Ledger:** server-side translation (100.00 x 130.0 = 13,000.00), round-half-away (129.555 -> 129.56); JSON numbers refused; too many decimals refused; zero/negative refused; single-line and unbalanced journals refused, including a direct UPDATE that tries to post one; missing, unapproved, wrong-pair, stale, future-dated FX rates refused; posting outside the period refused; operational refused for a proposed fund; duplicate reference refused.
- **Maker-checker:** preparer cannot post; an editor cannot post; a third person can; operations/auditor cannot post or create.
- **Immutability:** posted journal and lines cannot be updated, deleted, truncated or extended; discarded and reversed entries are final; reversal mirrors lines with sides swapped, is not editable, can occur once, and marks the original reversed; trial balance debits equal credits and reversed USD cash nets to zero.
- **Periods / currency:** overlapping periods refused; period cannot close with drafts; closed period refuses new drafts; functional currency change blocked once journals exist, allowed (with history) when none exist.
- **Commitments to units:** unverified or ineligible investor refused at every step; float-style and over-precise amounts refused; commitment self-approval refused; calls cannot exceed commitment; receipt must match call currency and investor; card/account-number-like reference refused; future date refused; unconfirmed receipt cannot back a subscription; receipt self-confirmation refused; receipts immutable; subscription cannot exceed receipt; one live subscription per receipt; units cannot be issued before approval, by the preparer, or by an unauthorised role; an investor who becomes ineligible blocks issuance; 400,000 / 100 = 4,000 units; 100 / 3 = 33.333333 (truncated); no double issuance; register append-only (UPDATE/DELETE/TRUNCATE) and not writable by clients; integrity check passes, and detects tampering.
- **TS vs Postgres:** the same 15 vectors are asserted in TypeScript and against SQL `round()`/`trunc()`. (Two of my hand-written expected values were wrong; an independent Python `Decimal` check caught them before they were committed.)
- **Audit & access:** every action above writes an audit row (journal posting records the approver); audit log still immutable; `anon` cannot read any new table; authenticated cannot insert into funds or journals directly; internal helper functions are not callable by clients.

## Known limitations of this verification
- Concurrent transactions were not run (single-connection PGlite).
- Not applied to a real Supabase project.
- Fonts mocked for the build.
