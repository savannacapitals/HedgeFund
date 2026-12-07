# Phase 6 — Investment Strategy Registry (internal)

**Scope note.** The protocol lists Phases 0–5 and allows additional phases. You assigned the `investment_strategies` table (proposed in the Phase 0 database architecture but never built) to Phase 6, so this phase is that and nothing else. Payment setup is deferred, as agreed.

## What it adds
- **Migration `00028_investment_strategies.sql`** — table `investment_strategies`, five SECURITY DEFINER functions (`create_strategy`, `update_strategy`, `discard_strategy`, `publish_strategy`, `archive_strategy`), a `strategies` permission resource (read / create / publish), RLS and triggers.
- **Admin page `/admin/investments/strategies`** — list, draft, edit drafts, discard, publish, archive. Uses the Phase 5 single guarded route and action registry (5 new actions, plus a `text_list` field kind).
- **Rules enforced in the database**
  - Maker-checker: the publisher must differ from the person who drafted AND from anyone who edited.
  - Published and closed content is immutable (trigger). A change is a new draft with the same slug; publishing it archives the old version in the same transaction. One published version per slug.
  - Strategies are never deleted. Archived/discarded cannot be reopened.
  - Staff-only: no policy for anon or investors. Clients have SELECT only; all writes go through the functions, which write the audit log.
  - **No approval vocabulary**: there is no column, permission or function that marks a strategy authorised, regulator-approved, active or allocated.
  - No rows are seeded. Nothing is invented.

## What it deliberately does NOT do
The public `/investments/strategies` pages keep their reviewed static content (all "Proposed / not approved") and are unchanged. Feeding public pages from the database would change statically generated, legally reviewed pages and needs its own decision. Say if you want it as a later phase.

## Files
Added: migration 00028, strategies page, `scripts/db-tests/phase6.mjs`.
Modified: `actions.ts` (+5 actions, `text_list`), `investmentPermissions.ts` (+`strategies`), `reportService.ts` (+`listStrategies`), `admin/investments/layout.tsx` (nav), `admin/investments/page.tsx` (text), `actions.test.ts`, `permissions.test.ts` (+Phase 6 test; strategies exempt from "read-only reference data" rule for PM/analyst), `scripts/db-tests/phase5.mjs` (loads 00028).
Deleted: none. Phase 5 docs preserved in `docs/audit/phase5/`.

## Install
1. Extract over the repo (after Phases 1–5).
2. **Apply migration `00028_investment_strategies.sql`** (Supabase SQL editor or `supabase db push`). It is additive; it modifies no existing table or earlier migration. Not applied by extracting the ZIP.
3. No environment changes. `npm run build`.
Until the migration is applied the new page shows "could not be loaded"; nothing else is affected.

## Known limitations
- The registry is internal reference data; it does not drive any public or investor-facing page.
- The "strategies" nav entry shows to any role holding `strategies:read` (includes auditor, operations).
- Strategy text is plain text (one item per line for lists). No rich text or attachments.
- PGlite is single-connection: concurrent publishing is covered by row locks, tested sequentially.
