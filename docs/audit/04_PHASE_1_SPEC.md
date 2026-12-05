# Phase 1 Specification — Public Investment Experience

Scope: public-facing content only. No investor data, no accounting, no auth changes beyond an optional public enquiry submission. This is the lowest-risk phase and the one proposed to run next, pending your approval.

## Routes (new)

```
src/app/(public)/investments/page.tsx                  -- main page, 10 sections per doc 2 §3A
src/app/(public)/investments/approach/page.tsx
src/app/(public)/investments/strategies/page.tsx
src/app/(public)/investments/strategies/[slug]/page.tsx
src/app/(public)/investments/risk/page.tsx
src/app/(public)/investments/investor-relations/page.tsx  -- includes the enquiry form (see below)
```

All under the existing `(public)` route group, so they inherit the current header/footer/layout automatically — no new layout file needed.

## Main page sections (in order, per doc 2 §3A)

1. Institutional hero
2. Investment philosophy
3. Flagship fund presentation — **Savanna Strategic Opportunities Fund, status: Proposed**
4. Multi-asset strategies (cards linking to `/investments/strategies/[slug]`)
5. Investment process
6. Risk management
7. Governance and oversight
8. Research integration (pull 2–3 recent published `research_articles` — reuses `src/lib/research/data.ts`, no new query logic)
9. Private investor enquiries (form, see below)
10. Regulatory and investment disclosures

## Content rules (hard constraints, not style suggestions)

- No AUM figure, no historical/illustrative performance numbers, no investor count, no stated minimum subscription, no fee schedule, no claim of CMA or any regulatory approval. Every one of these is explicitly listed as "do not invent" in doc 2 §3A.
- The word "Proposed" (or equivalent — "subject to final documentation", "pending regulatory approval") appears next to the fund name wherever it's presented, not just once in a footnote.
- Disclosures section extends `PRIVACY.md`/`TERMS.md` language already in the repo rather than introducing new, inconsistent legal copy.

## Investor enquiry (minimal, receive-only this phase)

```sql
-- part of 00019_investor_relations.sql
create table public.investor_enquiries (
  id uuid primary key default uuid_generate_v4(),
  full_name text not null,
  email text not null,
  country text,
  investor_category text,          -- self-declared, not verified at this stage
  investment_interests text,
  indicative_capacity text,        -- optional, free text — no numeric commitment implied
  message text,
  status text not null default 'received',  -- Phase 2 adds the rest of the workflow enum
  created_at timestamptz not null default timezone('utc', now())
);
alter table public.investor_enquiries enable row level security;
-- insert: anyone (anon or authenticated) may submit
-- select/update: no public policy at all in Phase 1 — only a service-role (admin) context can read these
--   until Phase 2 adds the staff-facing policy, so submissions are write-only from the public side.
```

Explicitly **not** collected: bank details, ID/passport numbers, KYC documents — doc 2 §10 rules this out for the public form by name.

## Design

Reuse existing tokens only: `terminal-bg/surface/border/muted/text/gold/emerald` Tailwind classes, Inter/JetBrains Mono, the Research section's serif pair *only* where a section wants an editorial feel (e.g. the philosophy section), `Card`/`MetricCard`/`ProgressBar` from `src/components/ui/`. No new npm dependency for this phase — the whole page is layout and copy, nothing that needs a charting or form library yet (the enquiry form is five plain fields).

## Navigation

- `src/lib/nav.ts`: add `{ label: "Investments", href: "/investments" }` to `MAIN_NAV`.
- `SiteHeader.tsx`/`SiteFooter.tsx`: no logic changes needed — both already render `MAIN_NAV` generically, confirmed by reading both files.

## Out of scope for this phase (confirmed against doc 2's own phase boundary)

- `/investor/*` portal pages — Phase 5.
- `/admin/investments/*` — Phase 2 onward.
- Any `currencies`/`fx_rates`/ledger table — Phase 3.
- Enquiry status workflow / admin review UI — Phase 2.

## Deliverable checklist for the Phase 1 ZIP, when you approve starting it

- New route files + `investor_enquiries` migration (`00019`, or `00018` if nothing lands first — final number confirmed against whatever's latest at that point, not assumed from this doc).
- Modified: `src/lib/nav.ts`.
- `npx tsc --noEmit` clean, `npm run build` passing on a machine with normal internet access (this sandbox's font-fetch restriction doesn't apply to your machine/Vercel).
- `PHASE_README.md`, `CHANGELOG.md`, `TEST_REPORT.md` inside the ZIP, per the delivery protocol.
- Explicit STOP for your review before Phase 2.
