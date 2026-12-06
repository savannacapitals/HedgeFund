# Test Report — Phase 2

| Check | Result | Notes |
|---|---|---|
| `npx tsc --noEmit` | Pass | 0 errors |
| `npm test` | Pass, 28/28 | 15 from Phase 1 plus 13 new: permission matrix in code equals the SQL seed (drift guard), enquiry and verification workflow graphs equal the SQL, file-signature detection, filename/path safety |
| Database tests (`scripts/db-tests/phase2.mjs`) | Pass, 74/74 | Real migrations 00018-00022 on PGlite (a real Postgres engine) with Supabase-style roles. See list below. |
| ESLint (new/changed files) | Pass | Temporary `next/core-web-vitals` config, not shipped. 0 warnings/errors |
| `next build` | Pass | All 6 admin pages and 13 admin API routes compile. **Caveat:** Google Fonts are blocked in my sandbox, so I used Next's font mocking; please run the build on your machine. |
| Runtime, signed out | Pass | `/admin/investments` redirects to `/login`; admin API returns 401 |
| Runtime, signed in (mock Supabase, simulated data) | Pass | All 6 admin pages render (200, no horizontal overflow, no page errors). API: valid status change 200; malformed id 404; non-JSON body 415; database rule violation surfaces as 422 with its message. |
| Regression | Pass | Every other `/admin` section still has its own server guard; Phase 1 public pages, tests and build unchanged |

## Database test coverage (all simulated data)
- **Access:** bootstrap once only and not from the browser; no role = no permission; non-admin cannot grant; no self-grant or self-revoke; last admin cannot be revoked; revocation keeps history and removes access immediately; fund-scoped assignments do not grant global rights.
- **Audit:** UPDATE, DELETE and TRUNCATE all blocked (even for a superuser); clients cannot insert or call the writer; only audit readers can read; permission changes and every workflow action wrote audit rows.
- **Enquiries:** direct update/insert by staff blocked; `ip_hash` unreadable; invalid status jumps rejected; "not proceeding" needs a note; "closed" terminal; notes append-only.
- **Verification:** cannot recommend before review or before eligibility is recorded with a basis; reviewer without approve rights cannot decide; a decision with no recommendation from a *different* person fails; verified profile is frozen except by suspension; events append-only.
- **Investor isolation:** an investor sees only their own profile; another investor sees nothing; investors cannot change their own verification or write any table; link rejects an email mismatch and linking your own account.
- **Documents:** uploader cannot review their own upload; wrong-profile paths and disallowed types rejected; rejected documents cannot be published; investor sees a document only if accepted, published, their own and they are verified (access disappears on suspension); `storage_path` not selectable by clients; every download authorised and audited; no delete path; bucket private with no client storage policies.

## Not tested
- Against your actual Supabase project (policies/functions are standard Postgres, but Supabase's exact role setup is stubbed). Follow the smoke test in the README.
- Real file upload/download through Supabase Storage (needs your project); the signature-check and path logic are unit-tested, the storage calls are not.
- Concurrent updates under load, screen-reader testing, browser automation of the form actions.
- Real Playfair Display rendering (fallback serif used in sandbox screenshots).
