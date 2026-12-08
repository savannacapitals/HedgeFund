# Changelog — Phase 8
## Added
- Migration 00030: `my_upload_profile`, `register_my_investor_document`, own-uploads read policy.
- `/investor/verification` page and `POST /api/investor/documents`.
- "Sent by investor" tag, reject-reason warning and "Documents to review" column in the admin.
- Tests: `uploads.test.ts` (3), `scripts/db-tests/phase8.mjs` (25).
## Changed
- Investor "Verification in progress" panel links to the new page; investor nav has a Verification tab.
## Removed
- Nothing. Earlier migrations untouched.
