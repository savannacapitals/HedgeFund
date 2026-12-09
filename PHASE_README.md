# Phase 11 — Admin Fund Dashboard

Route: `/admin/investments/dashboard` (nav: Investments → Dashboard). Requires `funds:read`.

## What it shows (all read live from your database; nothing is estimated)
- Header: fund switcher, Simulated / Operational mode switch (`?fund=`, `?mode=`), fund status pill (the fund stays **Proposed**; the dashboard never activates it).
- Needs-attention chips: pending commitments, capital calls, receipts, subscriptions, journals, batches, NAV drafts, verifications, documents, follow-ups, overdue/sign-off compliance, overdue risk reviews. Counts the role cannot see are omitted, never shown as 0.
- KPIs: NAV, NAV per unit (with change vs previous published NAV), units outstanding + holders, investments value (% of NAV).
- NAV-per-unit line chart (hover/touch read-out, accessible table).
- Portfolio by instrument type (latest approved valuation batch).
- Capital panel: commitments approved, receipts confirmed, subscriptions issued — per currency, never summed across currencies.
- Investor pipeline and verification status bars; highest open risks; next compliance tasks.

## Rules kept
Exact decimal math (BigInt, no floats); simulated and operational data kept separate and labelled; sections gated by existing permissions/RLS; no new migration; no new dependency (hand-written SVG charts); no payments touched.

## Files
New: `src/lib/investments/dashboard.ts`, `__tests__/dashboard.test.ts`, `src/components/investments/admin/dashboard/{LineChart,Kpi,Breakdown}.tsx`, `src/app/admin/investments/dashboard/page.tsx`.
Modified: `src/app/admin/investments/layout.tsx` (nav item), `compliance.ts`, `risk.ts` (helper param types loosened, no behaviour change).

## Install
Extract over the repo root, `npm run build`. No migration. Migrations 00029–00032 from earlier phases must already be applied.

## Known limitations
- % change is between the two latest published NAVs, not time-weighted return.
- Enquiry/profile counts cover the latest 200 rows.
- Operational view is empty until real published data exists; defaults to Operational only when published operational NAV exists, else Simulated.
- Payments remain deferred. Rotate the exposed `POCHI_WEBHOOK_SECRET` (docs/manual-payments.env.example) before payments resume.
