# Changelog — Phase 2

## Added
- Migrations: `00019_investment_access_and_audit.sql`, `00020_investor_enquiry_workflow.sql`, `00021_investor_profiles_verification.sql`, `00022_investor_documents.sql`
- Admin pages: `src/app/admin/investments/{layout,page}.tsx`, `investors/page.tsx`, `investors/enquiries/[id]/page.tsx`, `investors/profiles/[id]/page.tsx`, `audit/page.tsx`, `access/page.tsx`
- Admin API (13 routes) under `src/app/api/admin/investments/`: `access/{grant,revoke}`, `enquiries/[id]/{status,notes,profile}`, `profiles/[id]/{eligibility,verification,link,unlink,documents}`, `documents/[id]/{download,review,visibility}`
- Components: `src/components/investments/admin/*` (AccessPanel, AdminNav, DocumentsPanel, EnquiryActions, LinkAccountPanel, NoAccess, VerificationPanel, ui)
- Library: `src/lib/investments/{adminApi,documents,format,workflow}.ts`, `permissions/{investmentPermissions,server}.ts`, `services/investorService.ts`
- Tests: `src/lib/investments/__tests__/{documents,permissions,workflow}.test.ts` (13 new unit tests)
- `scripts/db-tests/phase2.mjs` (74 database checks; optional, needs `@electric-sql/pglite` installed with `--no-save`)
- `docs/audit/phase1/*` (preserved Phase 1 docs)

## Modified (complete files included)
- `src/app/admin/layout.tsx`: also admits holders of an investment role (other sections keep their own guards).
- `src/components/admin/AdminShell.tsx`: optional `showInvestments` prop adds an "Investments" nav item.
- `tsconfig.test.json`: test include narrowed to the test files.
- `PHASE_README.md`, `CHANGELOG.md`, `TEST_REPORT.md`: replaced with Phase 2 versions.

## Database changes
New tables: `investment_audit_log`, `investment_permissions`, `investment_role_assignments`, `investor_enquiry_notes`, `investor_profiles`, `investor_verification_events`, `investor_documents`. New columns on `investor_enquiries`: `status_changed_at`, `status_changed_by`, `investor_profile_id`. New private storage bucket `investor-documents`. `FORCE ROW LEVEL SECURITY` switched off on `investor_enquiries` (see 00020). No data deleted; no existing policy weakened.

## Deleted / renamed
None.
