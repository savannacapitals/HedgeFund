# Savanna Capitals — Phase 1: Public Investment Experience

Adds the public `/investments` section for the **proposed** Savanna Strategic Opportunities Fund, a receive-only investor enquiry form with its API and database table, and the navigation/footer links. Nothing here accepts investments, deposits or commitments, and no fund data is shown (none exists).

## Contents

```
src/app/(public)/investments/          layout, overview (10 sections), approach, strategies, strategies/[slug], risk, investor-relations
src/app/api/investments/enquiries/     POST route (server-side validation, throttling, service-role insert)
src/components/investments/            ProposedBadge, SectionHeader, KeyTerms, StrategyCard, EnquiryForm, Disclosures, ...
src/lib/investments/                   content.ts (all public copy), api.ts, validation/investmentSchemas.ts, __tests__/
supabase/migrations/00018_investor_enquiries.sql
scripts/run-tests.cjs, tsconfig.test.json     dependency-free test runner
MODIFIED: src/lib/nav.ts, src/components/SiteFooter.tsx, src/app/globals.css (append only), package.json (adds "test")
docs/audit/phase0/                     your Phase 0 README/CHANGELOG/TEST_REPORT, preserved (see warning)
PHASE_README.md, CHANGELOG.md, TEST_REPORT.md   (Phase 1 versions)
```

## ⚠ Before extracting
Extracting overwrites the root `PHASE_README.md`, `CHANGELOG.md` and `TEST_REPORT.md` from Phase 0. Copies are kept in `docs/audit/phase0/`.

## Installation
1. Extract into the project root, allowing merge/overwrite.
2. **Apply the migration** (not applied automatically): `supabase db push`, or paste `supabase/migrations/00018_investor_enquiries.sql` into the Supabase SQL editor. It is additive only; it creates one table, one trigger function and indexes, and changes nothing existing.
3. **Environment:** the enquiry API uses `SUPABASE_SERVICE_ROLE_KEY`, which your app already uses (server only). Optional new variable: `ENQUIRY_HASH_SALT` (any random string) to salt the hashed address used for throttling. Optionally set `NEXT_PUBLIC_CONTACT_EMAIL` so the form shows a fallback address on error.
4. `npm install` (no new dependencies), then `npm test`, `npx tsc --noEmit`, `npm run build`.
5. Smoke test: open `/investments`, submit the form, confirm a row with status `received` in `public.investor_enquiries`.

## Design decisions to review
- **Enquiries have no anon/authenticated RLS policy at all.** The Phase 0 sketch allowed direct anonymous inserts; I tightened this so every submission passes through the server route (validation, secret screening, honeypot, throttling: 3 per email per day, 5 per hashed address per hour). Staff read/update policies come in Phase 2.
- **All copy is in `src/lib/investments/content.ts`** and guarded by tests (no percentages, amounts, authorisation claims). Undecided terms (minimum, fees, domicile, term) display "To be confirmed in final documentation"; regulatory authorisation shows "Not obtained".
- Strategies are typed static content for now; Phase 3 can move them to configurable DB records.
- The enquiry status enum already lists all seven workflow values; Phase 1 only writes `received`.

## Known limitations
- No photography: I have no licensed images, and did not fabricate any. Add your own under `public/` when available.
- Disclosure wording is drafted from your TERMS.md/PRIVACY.md language and the brief; **have counsel review it**. PRIVACY.md still has `[REPLACE]` placeholders and there is no site-wide privacy page to link from the form.
- No `next lint` config exists in the repo (unchanged from Phase 0); see TEST_REPORT.
- The pre-existing secret exposure in `docs/manual-payments.env.example` flagged in Phase 0 is still unfixed (outside this phase). Please rotate `POCHI_WEBHOOK_SECRET`.

**Ready for extraction: Yes.** STOP: awaiting your approval before Phase 2.
