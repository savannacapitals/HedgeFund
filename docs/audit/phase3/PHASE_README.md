# Savanna Capitals — Phase 3: Fund Accounting

Adds the accounting and registry **foundation** for the Savanna Strategic Opportunities Fund: currencies, funds, versioned FX rates, a chart of accounts, a double-entry ledger, commitments, capital calls, receipts, subscription requests and an append-only unit register. It is a **database and service layer only**: no pages and no API routes. The admin screens that use it are Phase 5.

**Still true after this phase:** the fund is **Proposed**. Every financial record is tagged `simulated`, and the database refuses `operational` records unless the fund's status is `active`, which no function in this phase can set. No payment is taken or instructed, no unit price is derived from NAV (Phase 4), and nothing is visible to investors.

## What is in it

| Migration | Adds |
|---|---|
| `00023_funds_currencies_fx.sql` | permission seeds for the new modules; `currencies` (KES, USD, EUR, GBP); `funds` + `fund_currency_settings`; `create_fund`, `set_fund_fx_max_age`; `fx_rates` (insert-only, versioned, maker-checker); `create_fx_rate`, `decide_fx_rate`, `get_fx_rate` |
| `00024_chart_and_ledger.sql` | `accounting_periods`, `chart_of_accounts`, `journal_entries`, `journal_lines`; draft / edit / discard / post / reverse functions; `set_fund_functional_currency`; `fund_trial_balance` |
| `00025_commitments_subscriptions_register.sql` | `investor_commitments`, `capital_calls`, `capital_receipts`, `subscription_requests`, `unit_register_entries`, `fund_interests`; their functions; `issue_units`; `verify_register_integrity` |

TypeScript (`src/lib/investments/`): `calculations/{money,fx,units}.ts` (exact BigInt decimals, no floats), `services/{fundService,ledgerService,subscriptionService}.ts` (thin typed wrappers; no business rules), updated `PERMISSION_MATRIX`/`Resource`.

## Rules enforced in the database
- **Balanced or not posted.** Debits equal credits in the functional currency, at least two lines. Checked in `post_journal_entry` and again by a trigger, so even a direct UPDATE cannot post an unbalanced entry. There is no automatic rounding plug.
- **Posted is permanent.** Posted/reversed/discarded entries and their lines cannot be edited, deleted or truncated by any role. The only change allowed to a posted entry is `posted → reversed`, made by posting its reversal. A correction is a reversal plus a new entry.
- **FX is derived, not supplied.** A journal line carries the original amount (a decimal *string*; JSON numbers are refused) and, for a foreign currency, the id of an **approved** rate for the exact pair. The database computes `round(amount × rate, minor units)` (half away from zero). The rate must be dated on or before the posting date and no older than the fund's `fx_max_age_days` (default 0 = same day). Budget rates cannot be posted. Only direct pairs: no inversion, no triangulation. If two approved sources disagree on a date, lookup fails rather than picking one.
- **FX rates are insert-only.** A correction is a new version. Draft → approved/rejected only, by someone other than the creator; rejection needs a reason.
- **Maker-checker everywhere:** journals (poster ≠ creator and ≠ anyone who edited the draft), commitments, capital calls, receipts (confirmer ≠ recorder), subscriptions, and unit issuance (issuer ≠ preparer and ≠ approver). The checks are also table constraints.
- **Committed is not funded.** A commitment is a promise. Only a *confirmed* receipt is money received. Calls cannot exceed the commitment. Subscriptions cannot exceed the confirmed receipt, and one receipt backs one live subscription.
- **Units are issued only by an explicit call**, need an approved request, a confirmed receipt of the same investor and currency, and a verified **and** eligible investor. Units = amount ÷ unit price, **truncated** to 6 places. The register is append-only; `fund_interests` is written only by `issue_units`; `verify_register_integrity` proves they agree.
- **Amounts are text.** Receipt/commitment/subscription functions take amounts as strings and enforce the currency's minor units, so a float can never be stored.
- Every function re-checks `auth.uid()` against the permission table, validates, and writes the audit record in the same transaction. Clients have SELECT only; helper functions are not callable by clients.

### New permissions (role → what)
| Role | Phase 3 |
|---|---|
| investment_admin | everything (create funds, currencies, rates, journals, commitments, calls, receipts, subscriptions, issue units) |
| fund_accountant | rates create/approve, periods, chart, journals create/post, calls create, receipts confirm; read the rest |
| compliance_officer | approve commitments and subscriptions; read |
| operations_officer | create commitments, calls, subscriptions; record receipts; issue units |
| portfolio_manager, investment_analyst | read funds, currencies, rates |
| auditor | read everything |

## Installation
1. **Extract** into the project root, allowing overwrite. (This replaces the root `PHASE_README.md`, `CHANGELOG.md`, `TEST_REPORT.md`; the Phase 2 copies are in `docs/audit/phase2/`.)
2. **Apply migrations in order** (not applied automatically): `00023`, `00024`, `00025` via `supabase db push` or the SQL editor. **00018–00022 must already be applied.** They are additive and change no existing object.
3. No new environment variables or dependencies.
4. `npm test`, `npx tsc --noEmit`, `npm run build`.
5. Optional DB tests: `npm i --no-save @electric-sql/pglite && node scripts/db-tests/phase3.mjs` (174 checks on the real migrations). `phase2.mjs` still passes (74).

## Important: nothing in the app uses this yet
There are no screens and no routes in this phase (by the agreed sequence, Phase 5 wires the admin terminal). The functions use `auth.uid()`, so they cannot be exercised from the SQL editor either. The test suite is the proof until Phase 5; after installation, nothing visible changes.

## Known limitations
- **Concurrency is not proven under real parallel load.** PGlite is a single connection. Posting uses row locks (`FOR UPDATE`) and the second post of the same entry is tested as refused, but two simultaneous transactions were not run.
- **Not run against your real Supabase project.** The migrations run on a real Postgres engine (PGlite) with Supabase-style roles, not on Supabase itself. Please apply to a branch/staging database first. The production build used mocked Google Fonts because of my sandbox network.
- **Unit price is entered by a person with a written pricing basis.** There is no NAV yet (Phase 4), so nothing here derives a price.
- **Not built:** transfers, redemptions/withdrawals, distributions, fund termination (the register allows only `issuance`); automatic journals for receipts or issuance (a receipt can *link* a manually posted journal); FX revaluation *posting* (the `revalue()` calculation exists, with its sign convention documented and tested); restatement of a fund's functional currency after journals exist (blocked).
- **`investment_strategies`** appears in the original schema proposal but is not assigned to any phase in the sequence. I did not build it; tell me where you want it.
- Subscription approval is stored on `subscription_requests` (approver, time, note) rather than a separate `subscription_approvals` table. Same control, one fewer table.
- Test investors were inserted directly as already-verified fixtures; the verification workflow itself is covered by Phase 2's tests.
- `create_fx_rate` takes the rate as `numeric`; pass it as a string (the service wrapper's callers should) so no float is involved.
- No one can activate a fund through the app. `funds.status = 'active'` would currently need a deliberate manual change by the database owner, and that is intended to become a separate, approved step.

## Ready for extraction: Yes
Only new and modified files are included, at their relative paths. No `node_modules`, `.next`, `.git` or environment files.
