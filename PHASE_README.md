# Savanna Capitals — Phase 4: Portfolio, Valuation and NAV

Adds the portfolio, valuation and NAV engine and the read-side performance and investor-reporting functions. Like Phase 3 it is a **database and service layer only**: no pages and no API routes (Phase 5 wires the admin terminal and investor portal).

**Still true after this phase:** the fund is **Proposed**. Every record here is `simulated`; the database refuses `operational` records unless the fund is `active`, which no function can set. **Investors cannot read anything created in this phase:** the investor read policies only match `operational` data, so simulated NAVs and holdings are structurally invisible to them.

## What is in it

| Migration | Adds |
|---|---|
| `00026_portfolio_valuation_nav.sql` | permission seeds; `portfolio_instruments`, `portfolio_holdings`, `valuation_batches`, `portfolio_valuations`, `fund_nav_records`; functions to record/approve holdings, prepare/review/approve/supersede valuations, compute/publish/supersede/discard NAV; `funds.price_max_age_days`; `chart_of_accounts.excluded_from_nav` |
| `00027_performance_and_investor_reporting.sql` | `fund_nav_series`, `fund_period_return`, `investor_holding_valuation`; investor read policies (own, verified, operational only) |

TypeScript (`src/lib/investments/`): `calculations/{nav,performance}.ts` (exact BigInt decimals), `services/{portfolioService,valuationService,navService}.ts` (thin wrappers, no rules), updated `PERMISSION_MATRIX`/`Resource`.

## How NAV is defined (read this)
```
total_assets      = ledger asset balances (accounts NOT flagged excluded_from_nav, posted journals to the date, same data_status)
                  + approved portfolio valuation
total_liabilities = ledger liability balances to the date
NAV               = total_assets - total_liabilities
NAV per unit      = NAV / units outstanding, TRUNCATED to 6 places (null when there are no units)
units outstanding = unit register issuances created before the end of the valuation date
```
Investments come from the approved valuation, so **any ledger account that holds investments must be flagged `excluded_from_nav`** (`set_account_nav_exclusion`), otherwise they would be counted twice. The excluded balance is stored on each NAV record for reconciliation. Your accountant must confirm this treatment suits the fund's accounting policy.

## Rules enforced in the database
- **Holdings:** one person records a quantity, a different person approves. Approved records are final; a change is a new record on a later date.
- **Valuation:** prepared, reviewed and approved by **three different people** (also table constraints). The preparer supplies only *prices* (decimal strings), a source and a price date. Quantity always comes from the latest approved holding; the functional value is derived with an approved FX rate (same rules as journals; rounded once from unrounded inputs). Prices older than the fund's `price_max_age_days` (default 7) are refused. Review fails if a priced holding has changed since, or a holding with a quantity is unpriced.
- **NAV:** computed by the database, never typed. It is a frozen snapshot (a draft can only be discarded). It cannot be computed while draft journals dated on or before the date exist, or without an approved valuation. Publishing needs someone other than the computer of the NAV and the valuation approver. Published NAV is immutable; a correction is supersede (by someone other than the publisher) then recompute. A valuation cannot be superseded while a NAV uses it.
- **Performance:** from published NAV only, exact dates, no interpolation. Return = NAV per unit end / start - 1, truncated to 8 places. Investor holding value = units x NAV per unit, rounded half away from zero; `simple_gain` is a money amount (value - invested), not a return rate.
- Every function re-checks `auth.uid()` against the permission table, validates, and writes the audit record in the same transaction. Clients have SELECT only.

### New permissions
| Role | Phase 4 |
|---|---|
| investment_admin | everything |
| portfolio_manager | manage instruments, record holdings, prepare valuations; read NAV |
| fund_accountant | review valuations, compute NAV |
| compliance_officer | approve holdings and valuations, publish NAV |
| operations_officer, investment_analyst, auditor | read only |

## Installation
1. **Extract** into the project root, allowing overwrite. (This replaces the root `PHASE_README.md`, `CHANGELOG.md`, `TEST_REPORT.md`; the Phase 3 copies are in `docs/audit/phase3/`.)
2. **Apply migrations in order:** `00026`, `00027`. `00018`–`00025` must already be applied. Two additive changes to existing tables: a new column on `funds` (`price_max_age_days`, default 7) and on `chart_of_accounts` (`excluded_from_nav`, default false). Nothing else existing is altered.
3. No new environment variables or dependencies.
4. `npm test`, `npx tsc --noEmit`, `npm run build`.
5. Optional DB tests: `npm i --no-save @electric-sql/pglite`, then `node scripts/db-tests/phase4.mjs` (113 checks). Phases 2 and 3 suites still pass (74 and 174).

## Nothing in the app uses this yet
No screens and no routes in this phase. The functions need a signed-in user, so they cannot be exercised from the SQL editor. The tests are the proof until Phase 5; after installation nothing visible changes.

## Known limitations
- **Concurrency not proven under real parallel load** (single-connection PGlite). Row locks are used; sequential double-action cases are tested.
- **Not run against your real Supabase project**; please apply to staging first. Build used mocked Google Fonts because of my sandbox network.
- **No market-data feed.** Prices are entered by a person with a source and date; the review step is the control. No valuation hierarchy (levels 1-3) or price-challenge workflow.
- **Annualised return, money-weighted return/IRR, benchmarks and fee-adjusted returns are not provided** (annualising needs floating point and an approved convention). `simple_gain` is not a return.
- **Not built:** order/trade recording, management and performance fee accrual, distributions, investor statements as files, reconciliation reports. The `investment_strategies` table is still unassigned to any phase.
- Units outstanding use the register's creation timestamp (UTC end of the valuation date); there are no redemptions yet, so units only increase.
- A NAV needs an exact approved valuation for its date; there is no carry-forward.
- Test fixtures backdated the register entry and flipped data status as the table owner (with triggers off) only to exercise investor read access and multi-date NAVs; no shipped code can do this.
- Investor access is verified by RLS tests, not through a real signed-in session on Supabase.

## Ready for extraction: Yes
Only new and modified files are included, at their relative paths. No `node_modules`, `.next`, `.git` or environment files.
