# Final Implementation Sequence

Reconciles the phase list from both source documents (they align almost 1:1) against what the repo audit actually found. Each phase ships as its own ZIP per the delivery protocol and stops for approval before the next begins.

| # | ZIP | Phase name | Primary output |
|---|---|---|---|
| 0 | `Savanna_Phase_00_Audit.zip` | Repository audit | This documentation (done — this ZIP) |
| 1 | `Savanna_Phase_01_Public_Investment_Experience.zip` | Public investment website | `/investments` pages, flagship fund presentation (status: Proposed), nav/footer updates, a minimal investor-enquiry submission (table + public form, no admin workflow yet) |
| 2 | `Savanna_Phase_02_Investor_Relations.zip` | Investor relations | Enquiry management/workflow in `/admin/investments/investors` (or similar), investor verification status tracking, secure-document scaffolding |
| 3 | `Savanna_Phase_03_Fund_Accounting.zip` | Financial foundation | `currencies`, `fund_currency_settings`, `fx_rates`, `chart_of_accounts`, `journal_entries`, `journal_lines`, commitments/subscriptions/ownership-register tables, the FX + ledger service layer, test runner introduced |
| 4 | `Savanna_Phase_04_Portfolio_Valuation_NAV.zip` | Portfolio & NAV | `portfolio_valuations`, `valuation_batches`, `fund_nav_records`, NAV engine, performance/return calculations, investor reporting |
| 5 | `Savanna_Phase_05_Investor_Portal_Admin.zip` | Investor portal + admin terminal | Wire `/investor/*` and `/admin/investments/*` to the real services from Phases 3–4, server-side auth on every investor data page |

## Why this order

- **Phase 1 before any accounting work** — it's pure content/UI against the existing design system, touches no sensitive data, and gives you something to look at and approve the direction on before any schema or money logic exists. Low risk, fast feedback.
- **Phase 2 before Phase 3** — investor relations (who is this investor, are they verified, what's their category) has to exist before commitments/subscriptions can reference a investor record meaningfully. It's also still no real money movement.
- **Phase 3 before Phase 4** — NAV math is meaningless without a chart of accounts and journal to value against. Ledger first, valuation second.
- **Phase 5 last** — it only connects existing, already-tested services to the UI; it shouldn't contain new financial logic of its own, which keeps the riskiest phase (wiring real data in front of investors) as thin as possible.

## One judgment call, flagged for your approval before Phase 1 starts

Doc 2's public-website spec (§3A, item 9) lists "Private investor enquiries" as a section on the main `/investments` page, but doc 2's phase roadmap puts enquiry *management* in Phase 2. I'm reading this as: **Phase 1 ships the public enquiry form and the table it writes to (receive-only), Phase 2 adds the admin review/status workflow on top of that same table.** That avoids a dead-end form in Phase 1 (something has to receive the submissions) without pulling Phase 2's admin UI forward. Tell me if you'd rather Phase 1 skip the form entirely (e.g. a `mailto:`/contact-page link instead) and push the whole thing to Phase 2.

## What does NOT move until explicitly approved later

Per both documents' non-negotiable rules, none of these happen automatically at any phase boundary:
- Real fund subscriptions, capital calls, or collection of investor funds.
- Treating a "Proposed" fund as approved/operational, or fabricating AUM, returns, holdings, investor counts, fees, or regulatory status.
- Unrestricted investor withdrawals.
- Any change to the four existing non-negotiables: Academy payments, existing homepage/Research functionality, service-role key exposure, or RLS bypass.

## File-change plan (high-level, confirmed against current structure)

- **New:** `src/app/(public)/investments/**`, `src/app/admin/investments/**`, `src/app/(dashboard)/investor/{holdings,performance,transactions,statements,documents}/**`, `src/lib/investments/**`, `supabase/migrations/00018_*` onward.
- **Modified (small, additive diffs only):** `src/lib/nav.ts` (add Investments link), `src/components/SiteHeader.tsx`/`SiteFooter.tsx` (nav entries), `src/components/admin/AdminShell.tsx` (new nav section, gated by new investment roles), `src/lib/auth/roles.ts` (if investment admin roles need to appear in the general `SECTION_ROLES` picture — see security doc for why this is likely a *separate* table instead).
- **Untouched:** everything under Academy, AI Opportunities, existing payments/webhooks, existing admin sections, `00001`–`00017` migrations.
