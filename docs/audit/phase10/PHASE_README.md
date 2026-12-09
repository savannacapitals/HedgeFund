# Phase 10 — Risk register (internal)

**Scope.** A register of the risks the firm has identified: owner, likelihood x impact rating, mitigation plan, review date, and an independent decision to accept or close. It is a register of staff judgements, not a risk model: it calculates no exposure, VaR or limit, defines no thresholds, and is not legal or investment advice. Nothing is seeded.

## What it adds
- **Migration `00032_risk_register.sql`** (additive): tables `risk_items` (score is a generated column, likelihood x impact) and `risk_events` (append-only, keeps the rating at each step), permission resource `risk` (read / manage / approve), and six SECURITY DEFINER functions: `create_risk`, `update_risk`, `reassess_risk`, `record_risk_treatment`, `accept_risk`, `close_risk`. RLS on and forced; clients have SELECT only.
- **Workflow:** identified -> mitigating (the OWNER records the plan) -> accepted or closed by a DIFFERENT person than the owner, with a reason. Re-rating keeps a full history; re-rating an ACCEPTED risk withdraws the acceptance (it was given for the old rating) and returns it to identified. An accepted risk cannot change owner. Closed risks are immutable; nothing is deleted.
- **Who can do what:** administrator and compliance officer manage and approve; portfolio manager and operations officer manage; analyst, fund accountant and auditor read. Investors have no access.
- **Admin page `/admin/investments/risk`:** a likelihood x impact count grid of open risks, views (Needs attention / Mine / Accepted / All / Closed), per-risk history, forms. Overview tiles: "Risk reviews overdue" and "Risks without a plan or decision". The "Not yet available" list now holds only Fund activation (a separate approval; no action in the app can activate a fund).
- 6 registry actions in `actions.ts` (the drift test checks them against the migration).

## Not changed
The public `/investments/risk` page keeps its reviewed static content and is unrelated to this register.

## Files
Added: migration 00032, `scripts/db-tests/phase10.mjs`, `src/lib/investments/risk.ts` (+ test), `src/app/admin/investments/risk/page.tsx`.
Modified: `investmentPermissions.ts`, `actions.ts`, `reportService.ts`, admin layout and overview page, `permissions.test.ts` (Phase 10 test; risk added to the read-only-roles exemption), `scripts/db-tests/phase5.mjs` (loads 00031-00032).
Deleted: none. Phase 9 docs preserved in `docs/audit/phase9/`.

## Install
1. Extract over the repo (after Phases 1–9).
2. **Apply migration `00032`** (SQL editor or `supabase db push`). Not applied by extracting. Until it is applied the Risk page says the register could not be loaded; the overview tiles show a dash.
3. No environment changes. `npm run build`.

## Known limitations
- No reminders or notifications; overdue reviews appear in the register and on the overview.
- Ratings are judgements; there is no scoring policy, appetite or limit, and no link to portfolio or NAV data. Those would be separate, explicit decisions.
- No attachments; mitigation and reasons are written notes.
- Acceptance and closure cannot be undone; re-rate (accepted) or add a new risk instead.
- Fund activation remains a separate approval and is not in the app.
- Payments remain deferred. Rotate `POCHI_WEBHOOK_SECRET` (exposed in `docs/manual-payments.env.example`) before payments resume.
