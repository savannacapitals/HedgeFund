# Changelog — Phase 3

## Added
- Migrations: `00023_funds_currencies_fx.sql`, `00024_chart_and_ledger.sql`, `00025_commitments_subscriptions_register.sql`
- `src/lib/investments/calculations/{money,fx,units}.ts`: exact decimal maths, FX selection/translation/revaluation, journal preview, unit calculation
- `src/lib/investments/services/{fundService,ledgerService,subscriptionService}.ts`: thin typed wrappers over the database functions (no business rules)
- Tests: `src/lib/investments/__tests__/calculations.test.ts`, `vectors.json` (shared with the DB tests)
- `scripts/db-tests/phase3.mjs` (174 database checks; optional, needs `@electric-sql/pglite` installed with `--no-save`)
- `docs/audit/phase2/*` (preserved Phase 2 docs)

## Modified (complete files included)
- `src/lib/investments/permissions/investmentPermissions.ts`: new `Resource` values and the Phase 3 rows of `PERMISSION_MATRIX`.
- `src/lib/investments/__tests__/permissions.test.ts`: the drift guard now reads every migration that seeds `investment_permissions`; adds a Phase 3 separation-of-duties test.

## Deleted
- None. Historical migrations (00001–00022) are untouched.

## Database migrations included
- `00023`, `00024`, `00025` (apply in order; 00018–00022 must already be applied).
