# Changelog — Phase 1

## Added
- `supabase/migrations/00018_investor_enquiries.sql`
- `src/app/(public)/investments/{layout,page}.tsx`, `approach/page.tsx`, `strategies/page.tsx`, `strategies/[slug]/page.tsx`, `risk/page.tsx`, `investor-relations/page.tsx`
- `src/app/api/investments/enquiries/route.ts`
- `src/components/investments/{Disclosures,EnquiryForm,InvestmentsSubnav,KeyTerms,ProposedBadge,ResearchIntegration,SectionHeader,StrategyCard}.tsx`
- `src/lib/investments/{content.ts,api.ts}`, `src/lib/investments/validation/investmentSchemas.ts`
- `src/lib/investments/__tests__/{enquiry,content}.test.ts`
- `scripts/run-tests.cjs`, `tsconfig.test.json`
- `docs/audit/phase0/*` (preserved Phase 0 docs)

## Modified (complete files included)
- `src/lib/nav.ts`: adds "Investments" to MAIN_NAV.
- `src/components/SiteFooter.tsx`: two links in Platform column; bottom line now notes the proposed fund is not an offer.
- `src/app/globals.css`: append-only; header spacing between 901px and 1200px so the sixth nav item fits, nowrap on header labels.
- `package.json`: adds `"test"` script only.
- `PHASE_README.md`, `CHANGELOG.md`, `TEST_REPORT.md`: replaced with Phase 1 versions.

## Deleted / renamed
None.
