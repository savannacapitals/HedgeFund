# Database Architecture Proposal

New migrations only, starting at `00018` (confirmed `00017_promotions.sql` is the latest in the repo). Nothing below touches `00001`–`00017`. Table list follows doc 2 §4–§7 and §11, adjusted where the audit found a reason to.

## Migration groups

| File | Contents |
|---|---|
| `00018_investment_foundation.sql` | `currencies`, `fund_currency_settings`, `fx_rates`, `investment_strategies`, base `funds` table, new role enum/permission tables (see security doc) |
| `00019_investor_relations.sql` | `investor_enquiries` (receive-only, Phase 1), `investor_profiles` (extends `profiles` 1:1 for investor-specific fields — category, verification status — without touching the existing enum), enquiry status workflow fields (Phase 2) |
| `00020_fund_commitments_and_subscriptions.sql` | `investor_commitments`, `capital_calls`, `subscription_requests`, `subscription_approvals`, `fund_interests`, `unit_register_entries` |
| `00021_multi_currency_accounting.sql` | `chart_of_accounts`, `journal_entries`, `journal_lines`, posting function(s) |
| `00022_portfolio_and_valuations.sql` | `portfolio_holdings` (or `positions`), `portfolio_valuations`, `valuation_batches` |
| `00023_nav_and_reporting.sql` | `fund_nav_records`, performance/return snapshot tables |
| `00024_investment_security_and_audit.sql` | `investment_audit_log`, permission-mapping table, any `SECURITY DEFINER` helper functions needed to avoid recursive RLS |

Exact numbering may shift slightly once Phase 1's content tables (if any) are counted, but the groupings and order won't.

## Currency and FX (`00018`)

```
currencies
  code (PK, ISO 4217, e.g. 'KES','USD','EUR','GBP')
  name, minor_unit (decimal places, e.g. 2; some currencies are 0 or 3)

fund_currency_settings
  fund_id (FK)
  functional_currency (FK → currencies.code)
  effective_from
  -- one *active* row per fund at a time; changing it is itself an audited event, not an update

fx_rates
  id
  base_currency, quote_currency (FK → currencies.code)
  rate  numeric(20,10)        -- generous precision; never rounded on write
  effective_date
  source                      -- e.g. 'manual','xe.com','central_bank' — configurable, never implicit
  rate_type                   -- e.g. 'spot','closing','budget'
  approval_status             -- 'draft'|'approved'
  created_at, approved_by, approved_at
  -- INSERT-only: a correction is a new row with a later effective_date, never an UPDATE.
  -- unique (base_currency, quote_currency, effective_date, rate_type) so history can't collide.
```

## Accounting engine (`00021`)

```
chart_of_accounts
  id, fund_id, code, name, account_type  -- asset|liability|equity|income|expense
  is_active

journal_entries
  id, fund_id, accounting_period, transaction_reference (unique per fund)
  posting_date, functional_currency
  source_transaction_type, source_transaction_id   -- what caused this entry
  status                      -- 'draft'|'posted'|'reversed'
  created_by, approved_by
  reversal_of  (FK → journal_entries.id, nullable)  -- links a reversal to what it reverses

journal_lines
  id, journal_entry_id (FK)
  account_id (FK → chart_of_accounts)
  debit numeric(20,2), credit numeric(20,2)          -- exactly one of these > 0, enforced by check constraint
  original_currency, original_amount numeric(20,2)
  fx_rate numeric(20,10)
  functional_amount numeric(20,2)                     -- original_amount converted at fx_rate
```

Posting rule, enforced in a `SECURITY DEFINER` function (`post_journal_entry(...)`), not left to application code:
- Reject if `sum(functional debits) != sum(functional credits)` for the entry.
- A `posted` entry's lines become immutable at the database level (a trigger that rejects `UPDATE`/`DELETE` on lines belonging to a posted entry); the only way to change a posted entry is a new reversing entry plus a new correcting entry, both going through the same function.
- This mirrors the existing precedent in `00017_promotions.sql`, where `create_order_with_promotion` does the authoritative math inside a `SECURITY DEFINER` function rather than trusting the caller.

## Closed-ended fund mechanics (`00020`)

```
investor_commitments     -- what an investor has agreed to contribute (not yet funded)
capital_calls             -- fund calls some or all of a commitment
subscription_requests     -- investor's request tied to a call or direct subscription
subscription_approvals    -- maker-checker: who approved, when, against what evidence
fund_interests            -- confirmed, funded ownership (units or %, per the fund's structure)
unit_register_entries     -- append-only ledger of every change to the register, never edited in place
```

Hard rule carried from both source docs into the schema itself: there is no path from `investor_commitments` or `capital_calls` to `fund_interests` that doesn't pass through `subscription_approvals` with a non-null `approved_by`. No trigger auto-creates a `fund_interests` row from a commitment or a call.

## NAV engine (`00022`/`00023`)

```
portfolio_holdings        -- current positions the fund holds (asset, quantity, currency)
valuation_batches         -- one row per valuation run: date, method, status (draft→reviewed→approved)
portfolio_valuations      -- per-holding valuation within a batch, FX-translated to functional currency
fund_nav_records
  id, fund_id, valuation_date
  total_assets, total_liabilities, nav           numeric(20,2)
  units_outstanding                               numeric(20,6)
  nav_per_unit                                    numeric(20,6)   -- wider precision than 2dp: fund-interest math needs it
  status                                          -- 'draft'|'published'
  published_at, approved_by
```

`nav_per_unit` at 6 decimal places (not 2) matters here specifically because `investor_holding_value = investor_units × nav_per_unit`, and rounding NAV-per-unit to cents before that multiplication would systematically misstate every investor's holding by a small but real amount. A `published` row is immutable (same trigger pattern as posted journals).

## Audit (`00024`)

```
investment_audit_log
  id, actor_id, action, resource_type, resource_id
  occurred_at
  previous_state jsonb, new_state jsonb
  approval_reference, correlation_id
```
Append-only: `REVOKE DELETE, UPDATE` from every role except a tightly scoped service role used only by the posting/approval functions themselves (so even an `administrator` can't edit history by hand).

## What stays general-purpose vs. fund-specific

Everything above is modelled with an explicit `fund_id` from day one, even though there's currently one fund in view (Savanna Strategic Opportunities Fund), because doc 2 §3C repeatedly says "fund-specific... permissions where necessary" and retrofitting a single-fund schema to multi-fund later is far more disruptive than including the column now and ignoring it.
