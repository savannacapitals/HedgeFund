# Phase 9 — Compliance workflows (internal)

**Scope.** A register of the firm's own compliance tasks (periodic reviews, filings, policy reviews, training, record-keeping): who owns each, when it is due, the evidence, and an independent sign-off. It tracks work; it is not legal advice and does not certify anything as compliant. No requirement is built in or seeded: every title, reference and date is typed in by staff.

## What it adds
- **Migration `00031_compliance_workflows.sql`** (additive): tables `compliance_items` and `compliance_item_events` (append-only), permission resource `compliance` (read / manage / sign_off), and seven SECURITY DEFINER functions: `create_`, `update_`, `submit_`, `return_`, `sign_off_`, `waive_` and `cancel_compliance_item`. RLS is on and forced; clients have SELECT only.
- **Workflow:** open -> submitted (by the OWNER, with an evidence note) -> completed (signed off by a DIFFERENT person) or returned to open with a reason. A different person than the owner can waive an open or submitted task, with a reason. An open task can be cancelled with a reason. Closed tasks are immutable (trigger) and nothing is ever deleted.
- **Recurring tasks** (monthly, quarterly, annually): completing or waiving one creates the next occurrence from the previous due date (no drift; missed periods are not skipped silently).
- **Who can do what** (permissions): administrator and compliance officer manage and sign off; operations officer manages (creates, edits, submits as owner, cancels); auditor reads. Other roles and investors have no access.
- **Admin page `/admin/investments/compliance`** with views Needs attention / Mine / Awaiting sign-off / All / Closed, per-task history, and forms. Overview shows "Compliance tasks overdue" and "awaiting sign-off". "Compliance workflows" and "Investor-uploaded documents" are removed from the "Not yet available" list (the latter was built in Phase 8).
- 7 new registry actions in `actions.ts` (the drift test checks them against the migration).

## Also fixed (Phase 7 follow-up)
`listStaffOwners` now reads staff through the server (service role). Row-level security lets ordinary staff see only their own role assignment, so the owner dropdown on the enquiry follow-up form listed only the signed-in person for non-administrators. Called only from pages that have passed a permission check.

## Files
Added: migration 00031, `scripts/db-tests/phase9.mjs`, `src/lib/investments/compliance.ts` (+ test), `src/app/admin/investments/compliance/page.tsx`.
Modified: `investmentPermissions.ts`, `actions.ts`, `reportService.ts`, `investorService.ts`, admin layout (nav) and overview page, `permissions.test.ts`, `scripts/db-tests/phase5.mjs` (loads 00031 so its read-helper schema check covers the new tables).
Deleted: none. Phase 8 docs preserved in `docs/audit/phase8/`.

## Install
1. Extract over the repo (after Phases 1–8).
2. **Apply migration `00031`** (SQL editor or `supabase db push`). Not applied by extracting. Until it is applied, the Compliance page says the register could not be loaded; the overview tiles show a dash.
3. No environment changes. `npm run build`.
4. Grant roles as usual (Access page). Nobody has compliance rights beyond the roles listed above.

## Known limitations
- No reminders or email notifications; overdue tasks show in the register and on the overview.
- No file attachments: the evidence note says what was done and where the record is kept.
- Reassigning a task is only possible while it is open.
- A waiver or sign-off cannot be undone; a mistaken one needs a new task.
- Risk is still not built. Fund activation remains a separate approval and is not in the app.
- Payments remain deferred. Rotate `POCHI_WEBHOOK_SECRET` (exposed in `docs/manual-payments.env.example`) before payments resume.
