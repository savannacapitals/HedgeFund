# Phase 7 — Investor Onboarding Pipeline (internal)

**Why.** An admin could see an enquiry as "Received" but had no guided way to move the person to a working portal, and nowhere to follow up. This phase adds both. Nothing about the fund's status or the verification rules changes.

## What it adds
- **Migration `00029_investor_onboarding_pipeline.sql`** (additive)
  - `investor_enquiries`: `owner_id`, `last_contacted_at`, `next_follow_up_on`.
  - `set_enquiry_follow_up` (owner must be active staff; date today..+366 days; none on closed/not-proceeding enquiries).
  - `log_enquiry_contact` (channel + 3–1500 char summary; written as an immutable note; sets last contact; sets or clears next follow-up).
  - `investor_invitations` (append-only, RLS forced, readable by `investor_profiles:read`).
  - `authorize_investor_invitation` / `complete_investor_invitation` (permission `investor_profiles:link`; the invite email address comes from the database, never from the request; 10-minute resend limit after a successful send; rejected/suspended profiles cannot be invited; account linking reuses the existing email-match, no-self-link, one-profile-per-account rules).
  - All writes are audited (`enquiry.follow_up_set`, `enquiry.contact_logged`, `investor_profile.invitation_*`). No new permission resource.
- **Pipeline checklist** on every enquiry and profile: Reviewed, Qualified, Profile, Documents, Eligibility, Verified, Login linked, Portal. Exactly one "next action" button.
- **Follow-up tracking** on the enquiry page (owner, last contact, next follow-up, contact log form) and on the list (Owner and Next follow-up columns; quick filters **Needs follow-up**, **Mine**, **Unassigned**).
- **Invite to portal** panel on the profile page, with invitation history. Uses Supabase Auth `inviteUserByEmail` through the service role; the investor sets their own password on `/reset-password/update`. If the person already has an account it is linked without an email.

## Rules unchanged
Two-person verification, no self-linking, portal shows data only for a verified profile with operational data, fund never activated, no money collected.

## Files
Added: migration 00029, `scripts/db-tests/phase7.mjs`, `src/lib/investments/pipeline.ts` (+ test), invite API route, `PipelineChecklist.tsx`, `InvitePanel.tsx`.
Modified: `actions.ts` (+2 actions), `investorService.ts`, enquiry list / enquiry detail / profile pages, `actions.test.ts` drift coverage inherits automatically.
Deleted: none. Phase 6 docs preserved in `docs/audit/phase6/`.

## Install
1. Extract over the repo (after Phases 1–6).
2. **Apply migration `00029`** (SQL editor or `supabase db push`). Apply it before deploying: the enquiry pages now select the new columns and will show "could not be loaded" until it is applied.
3. Supabase dashboard, for the invite email to arrive:
   - Authentication → URL configuration: allow `<your site>/reset-password/update` as a redirect URL.
   - Authentication → Email templates → "Invite user": review the wording.
   - Configure custom SMTP (the default mailer is heavily rate-limited and not for production).
4. Optional env `NEXT_PUBLIC_SITE_URL` (http/https origin) to fix the link base; otherwise the request origin is used. `SUPABASE_SERVICE_ROLE_KEY` must already be set.
5. `npm run build`.

## Known limitations
- The invite email is sent by Supabase, not by this app; I could not send a real email from the test environment. Delivery was verified only up to the Supabase call (tested with the database side; the Auth call is untested live).
- Logging a contact without a date clears the next follow-up (stated on the form).
- Filters work over the latest 200 enquiries.
- No automatic reminders/notifications; overdue items are shown in the list.
- Payments remain deferred. Rotate `POCHI_WEBHOOK_SECRET` (exposed in `docs/manual-payments.env.example`) before payments resume.
