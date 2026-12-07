# Changelog — Phase 7
## Added
- Migration 00029: follow-up columns, `set_enquiry_follow_up`, `log_enquiry_contact`, `investor_invitations`, `authorize_investor_invitation`, `complete_investor_invitation`.
- Onboarding pipeline checklist and next-action button (enquiry and profile pages).
- Follow-up panel, owner/next-follow-up columns and Needs follow-up / Mine / Unassigned filters.
- `POST /api/admin/investments/profiles/[id]/invite` and Invite panel with history.
- Tests: `pipeline.test.ts` (11), `scripts/db-tests/phase7.mjs` (49).
## Changed
- `actions.ts` registry (+2 actions); `investorService.ts` (new columns, `listInvitations`, `listStaffOwners`); enquiry list, enquiry and profile pages.
## Removed
- Nothing. Earlier migrations untouched.
