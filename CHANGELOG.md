# Changelog — Phase 5
## Added
- Admin screens: Funds & FX, Accounting (+journal detail), Capital, Portfolio, Valuation & NAV (+batch detail).
- Single guarded mutation route `/api/admin/investments/fa/[action]` with declarative action registry and drift tests against migrations.
- Investor portal: overview, holdings, performance, transactions, statements, documents; server-side guard; investor document download route.
- `reportService` read layer (money selected as text), `fmtDecimal`, `scripts/db-tests/phase5.mjs` (schema check of every read).
## Changed
- Admin nav shows module entries by permission; overview "not yet available" list updated.
- `/investor` illustrative placeholder replaced by real, empty-state-honest pages.
## Migrations
None.
