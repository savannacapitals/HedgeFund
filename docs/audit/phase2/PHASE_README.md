# Savanna Capitals — Phase 2: Investor Relations

Adds the internal investor-relations workflow under `/admin/investments`: enquiry management, investor profiles, a two-person verification workflow, secure investor documents, an investment permission system, an append-only audit log, and an access-management page.

**Still true after this phase:** no subscriptions, commitments, payments, units, balances or performance exist. Verification records that checks were completed; it does not allow any investment. The fund remains Proposed.

## What you get

| Area | Where | Notes |
|---|---|---|
| Overview | `/admin/investments` | Shows only what the signed-in person may do. Later modules are listed as "not yet available". |
| Enquiries + profiles | `/admin/investments/investors` | Status workflow, internal notes, create a profile from an enquiry |
| Enquiry detail | `/admin/investments/investors/enquiries/[id]` | |
| Investor profile | `/admin/investments/investors/profiles/[id]` | Eligibility, verification (two-person), documents, link login account |
| Audit log | `/admin/investments/audit` | Read-only |
| Access | `/admin/investments/access` | Grant / revoke investment roles |

### Permission model (separate from `profiles.role`)
Roles: `investment_admin`, `portfolio_manager`, `investment_analyst`, `fund_accountant`, `compliance_officer`, `operations_officer`, `auditor`, `investor`. Permissions live in the `investment_permissions` table; later phases add rows. In Phase 2:

| Role | Can do |
|---|---|
| investment_admin | everything below, plus manage access |
| compliance_officer | read enquiries/profiles; update enquiries; verification review **and approve**; review/publish/download documents; read audit |
| operations_officer | read/update enquiries; create + link profiles; verification review (recommend); upload/download documents |
| auditor | read-only: enquiries, profiles, document metadata, audit, access |
| portfolio_manager, investment_analyst, fund_accountant | nothing yet (permissions arrive with their modules) |
| investor | own profile only; no staff permissions |

### Controls enforced in the database (not just the UI)
- Every change goes through a `SECURITY DEFINER` function (fixed `search_path`) that re-checks `auth.uid()` against the permission table, validates the rule, and writes the audit record in the same transaction. Staff cannot write tables directly.
- **Verification needs two people:** a reviewer *recommends*, a *different* approver decides. Eligibility must be recorded as "eligible" with a written basis first. Nobody can act on their own investor profile. A verified profile can only be suspended, never silently edited.
- **Document accepted by someone other than the uploader.** Investor-visible only if accepted and published by someone with publish rights, and only while the investor is verified.
- **Access:** you cannot grant or revoke your own roles, and the last investment administrator cannot be revoked.
- **Audit log is append-only** for every role (UPDATE/DELETE/TRUNCATE rejected by trigger). Notes and verification events are append-only too.
- **Documents:** private bucket, no storage policies (clients cannot touch it). Uploads are checked by file signature (PDF/PNG/JPEG, 10 MB). Downloads are authorised and audited by the database, then served through a 60-second signed link; storage paths are never sent to the browser. There is no delete path.

## Installation
1. **Extract** into the project root, allowing merge/overwrite. (This replaces the root `PHASE_README.md`, `CHANGELOG.md`, `TEST_REPORT.md`; Phase 1 copies are in `docs/audit/phase1/`.)
2. **Apply migrations in order** (not applied automatically): `00019`, `00020`, `00021`, `00022`, via `supabase db push` or the SQL editor. **00018 (from Phase 1) must already be applied.** They are additive; the one change to an existing object is turning off `FORCE ROW LEVEL SECURITY` on `investor_enquiries` (explained in 00020; RLS itself stays on and clients still have no write path).
3. **Create the first investment administrator** (once, in the Supabase SQL editor):
   ```sql
   select public.bootstrap_first_investment_admin('you@yourdomain.com');
   ```
   The user must already have a Savanna account. It refuses to run again once an administrator exists. After that, use `/admin/investments/access`.
4. **Verify the storage bucket** in the Supabase dashboard: `investor-documents` exists, is **private**, and has **no policies**.
5. No new environment variables or dependencies. `SUPABASE_SERVICE_ROLE_KEY` (already used) is needed for file storage and display names only.
6. `npm test`, `npx tsc --noEmit`, `npm run build`.
7. Optional DB tests: `npm i --no-save @electric-sql/pglite && node scripts/db-tests/phase2.mjs` (74 checks, runs the real migrations on an in-process Postgres).

## Smoke test (needs your Supabase)
Submit a public enquiry → sign in as the bootstrapped admin → open Investors → move the enquiry to "Under review" → create a profile → grant a second person `compliance_officer` → confirm that person (not you) can approve a verification after you recommend it.

## Change to an existing file you should know about
`src/app/admin/layout.tsx` now also admits people who hold an investment role, so a compliance officer needs no Academy/staff role. **Every other admin section keeps its own server-side guard** (verified: academy, ai, content, orders, promotions, users via layouts; dashboard guards itself), so this grants nothing else. `AdminShell` gets one extra nav item.

## Known limitations
- Investors cannot see anything yet: the portal and investor-side upload/download are Phase 5. The database policies for that are in place and tested.
- Eligibility criteria are **not** encoded: staff record a basis in words. I did not invent a legal regime. Have counsel define the criteria.
- No document retention or deletion rule (none was specified). Documents cannot be deleted through the app.
- No malware scanning of uploads (file-signature check only).
- No email notifications on status changes.
- `fund_id` on role assignments has no foreign key until the funds table exists (Phase 3).
- Tested against PGlite (a real Postgres engine) with Supabase-style roles, and against a mock Supabase API for page rendering. Not yet exercised against your actual Supabase project; follow the smoke test.
- Pre-existing and unchanged: secrets in `docs/manual-payments.env.example` (rotate `POCHI_WEBHOOK_SECRET`).

**Ready for extraction: Yes.** STOP: awaiting your approval before Phase 3.
