# Phase 5 — Investor Portal and Admin Terminal

Wires the Phase 3–4 services into screens. **No migrations. No new financial logic.** Every figure shown is produced by the database.

## Admin terminal (`/admin/investments/...`)
Navigation entries appear only for people holding the matching read permission; every page also re-checks on the server.
- **Funds & FX** — funds (create as *proposed* only), FX/price max age, currencies, FX rates (draft → approve by a different person).
- **Accounting** — periods, chart of accounts, NAV exclusion flag, journals, journal detail (post by a different person, discard, reversal draft, replace draft lines), trial balance.
- **Capital** — commitments, calls, receipts, subscription requests, issue units, unit register (read-only).
- **Portfolio** — instruments, holdings (quantities only; approval by a different person).
- **Valuation & NAV** — valuation batches (prepare → review → approve, three people), batch detail, NAV compute / publish / supersede / discard.

All mutations go through ONE route, `POST /api/admin/investments/fa/[action]`, driven by the declarative registry `src/lib/investments/actions.ts`. Each action maps to exactly one SECURITY DEFINER function. The route validates shapes and forwards; the database re-checks permission, maker-checker, status and data rules. Clients cannot choose `data_status` or source fields, and **no action can activate a fund**.

## Investor portal (`/investor/...`)
Overview, Holdings, Performance, Transactions, Statements (printable account summary), Documents (download via existing audited signed-URL flow, `/api/investor/documents/[id]/download`).
- Server-side guard on every page (`requireInvestor`): anonymous → /login; no linked profile / not verified → explanatory panel; verified → data.
- Data is read under row-level security, which only exposes **operational** data of the investor's own verified profile. While the fund is proposed every page shows an honest "nothing to show yet" state. No illustrative or simulated figure is ever displayed. The old illustrative `/investor` placeholder is replaced.

## Files
Added: reportService, actions registry, fa components, investor lib/components/pages, FA route, investor download route, tests, `scripts/db-tests/phase5.mjs`.
Modified: `(dashboard)/layout.tsx` (title for /investor/*), `admin/investments/layout.tsx` (nav), `admin/investments/page.tsx` (planned-modules list), `format.ts` (+`fmtDecimal`), `(dashboard)/investor/page.tsx` (replaced).
Deleted: none.

## Install
Extract over the repo (after Phases 1–4). No migration to run. `npm run build`.

## Known limitations
- The `(dashboard)` layout is a client component (pre-existing); it is not the security boundary. Investor pages enforce access server-side themselves, but the layout's own client-side check still runs first.
- Investors cannot read the `funds` table (staff-only RLS), so the portal labels the fund with its fixed name. A multi-fund future needs a small read policy/view (separate approved change).
- RPC-returned numerics (trial balance, investor holding valuation) arrive as JSON numbers; table reads use `::text`. Very large values (> ~1e11 with decimals) could lose precision in those few displays.
- Statements are a derived view, not an official statement. Transactions show unit-register issuances only (receipts/commitments are staff-only data). Investor-side document upload is not included. Investor names in admin lists show short ids if the role lacks `investor_profiles:read`.
- Annualised return is intentionally not provided.
- The fund remains **Proposed**; no part of the app can activate it.
