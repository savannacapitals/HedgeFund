# Changelog — Phase 4

## Added
- Migrations: `00026_portfolio_valuation_nav.sql`, `00027_performance_and_investor_reporting.sql`
- `src/lib/investments/calculations/{nav,performance}.ts`
- `src/lib/investments/services/{portfolioService,valuationService,navService}.ts`
- Tests: `src/lib/investments/__tests__/nav.test.ts`
- `scripts/db-tests/phase4.mjs` (113 database checks; optional, needs `@electric-sql/pglite` installed with `--no-save`)
- `docs/audit/phase3/*` (preserved Phase 3 docs)

## Modified (complete files included)
- `src/lib/investments/permissions/investmentPermissions.ts`: new `Resource` values (`portfolio`, `valuations`, `nav`) and the Phase 4 rows of `PERMISSION_MATRIX`.
- `src/lib/investments/__tests__/permissions.test.ts`: Phase 3 read-only assertion scoped to Phase 3 resources; new Phase 4 separation-of-duties test (the drift guard already covers 00026).
- `src/lib/investments/__tests__/vectors.json`: adds valuation, NAV, holding-value and period-return vectors (shared with the DB tests).

## Deleted
- None. Historical migrations (00001-00025) are untouched.

## Database migrations included
- `00026`, `00027` (apply in order; 00018-00025 must already be applied). Additive: two new columns with defaults (`funds.price_max_age_days`, `chart_of_accounts.excluded_from_nav`).
