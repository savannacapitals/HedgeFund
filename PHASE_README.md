# Phase 8 — Investor-uploaded verification documents

**Scope.** After the Phase 7 invitation, a linked investor can send their own identity and eligibility documents from the portal, instead of by email. Review, publishing and downloading are unchanged and stay staff-only. This is the "Investor-uploaded documents" item that the admin overview listed as "Later".

## What it adds
- **Migration `00030_investor_self_upload.sql`** (additive)
  - `my_upload_profile()` — finds the caller's own linked profile from `auth.uid()` and says whether they may upload now (and why not).
  - `register_my_investor_document(...)` — records the upload on that profile only. Types allowed: identity, proof of address, source of funds, entity documents, other (agreements and statements stay staff-only). Audited as `investor_document.uploaded_by_investor`.
  - Policy `investor_documents_own_uploads_select` — an investor can read the metadata and status of the documents THEY uploaded (also before verification). Storage paths remain unreadable to clients.
- **Investor portal page `/investor/verification`** (new "Verification" tab). Reachable before verification, because it is where verification is completed. Upload form, plus "Documents you have sent" with plain-language status ("Waiting for review", "Accepted", "Needs a new copy" with the reviewer's reason).
- **`POST /api/investor/documents`** — profile comes from the database, never from the request; file type decided by the file's own first bytes (PDF/PNG/JPEG, max 10 MB); stored in the private bucket by the server; the stored file is removed if registration fails.
- **Admin**: documents sent by the investor are tagged "sent by investor"; the reject form warns that the investor will see the reason; the profiles list has a **Documents to review** column.

## Rules enforced in the database
- An upload is always `pending_review` and `internal_only`. A staff member (never the uploader) must accept it, as before. Investors cannot review, publish, download, update or delete.
- Only the caller's own linked profile can be targeted; another investor's storage path is refused.
- Rejected or suspended profiles cannot upload.
- Limits per investor: 10 documents waiting for review, 50 in total.
- No delete path exists (retention is still a legal decision).

## Files
Added: migration 00030, `scripts/db-tests/phase8.mjs`, `src/lib/investments/investor/uploads.ts` (+ test `uploads.test.ts`), `src/app/api/investor/documents/route.ts`, `src/app/(dashboard)/investor/verification/page.tsx`, `src/components/investor/UploadForm.tsx`.
Modified: `investor/server.ts` (+`myUploads`), `investorService.ts` (+`pendingDocumentCounts`), `components/investor/Gate.tsx` (link to Verification), investor `layout.tsx` (tab), `DocumentsPanel.tsx`, admin profile page and investors list page.
Deleted: none. Phase 7 docs preserved in `docs/audit/phase7/`.

## Install
1. Extract over the repo (after Phases 1–7).
2. **Apply migration `00030`** (SQL editor or `supabase db push`). Apply it before deploying: the new page and the admin list call its functions. Nothing else changes until it is applied.
3. No new environment variables. The `investor-documents` bucket from migration 00022 is used. `SUPABASE_SERVICE_ROLE_KEY` must already be set. `npm run build`.

## Known limitations
- Verified by database tests and a build/render check only. A real upload (file into Supabase Storage) was not run live from the test environment.
- No malware scanning; files are type-checked by content and size only.
- Investors cannot withdraw or delete a document; they send a corrected copy and staff reject the old one.
- No email/notification to staff when a document arrives; the profiles list shows the count.
- A rejection reason is shown to the investor, so staff should write it for them.
- Payments remain deferred. Rotate `POCHI_WEBHOOK_SECRET` (exposed in `docs/manual-payments.env.example`) before payments resume.
