# Security and Permissions Architecture

## Why this is a separate system from `profiles.role`

`profiles.role` (visitor/learner/customer/researcher/editor/administrator/finance_operator) is a good fit for "which Academy/content/orders section can you see" — it's small, stable, and already wired through `SECTION_ROLES`/`getStaffAccess`. Investment roles are a different shape of problem: they're fund-specific (a portfolio manager might only be scoped to one fund), they need finer resource-level permissions (can approve subscriptions ≠ can post journals), and they need to coexist with a brand-new `investor` concept that isn't a staff role at all. Widening the existing enum to fit all of that would make the Academy/content permission model harder to reason about for no benefit. So:

```
investment_roles        -- investment_admin, portfolio_manager, investment_analyst,
                            fund_accountant, compliance_officer, operations_officer,
                            auditor, investor
investment_role_assignments
  user_id (FK → profiles), role, fund_id (nullable = applies to all funds), granted_by, granted_at
investment_permissions
  role, resource, action      -- e.g. ('fund_accountant','journal_entries','post')
```

A user can hold an ordinary `profiles.role` of `learner` *and* an `investment_role_assignments` row of `investor` at the same time — the two systems are independent, which is exactly right for someone who is both an Academy student and a fund investor.

## Server-side enforcement pattern (reuse, don't reinvent)

`getStaffAccess(allowedRoles)` in `src/lib/auth/staff.ts` already does the right thing: re-verify the session with Supabase, look up the role via the service-role client (bypasses RLS, so it can't be tricked by a investor's own restrictive RLS policies), reject before any page ships to the browser. The new `src/lib/investments/permissions/investmentPermissions.ts` should be a sibling of this, e.g. `getInvestmentAccess(userId, resource, action, fundId?)`, and every `/admin/investments/*` layout and every investor-data route handler should call it — including API routes, not just pages (the audit found no gap here in the existing admin API routes; worth holding the new ones to the same bar).

**Concretely fixes the one real gap the audit found:** the `(dashboard)` layout's client-side role check must not be trusted for `/investor/holdings` etc. Each of those pages needs a server component (or a route handler it calls) that calls `getInvestmentAccess` itself — exactly parallel to how `/admin/layout.tsx` already gates `/admin/*` server-side regardless of what the member layout's client code shows in the nav.

## RLS strategy

- Every new table gets RLS enabled in the same migration that creates it (matches existing convention — no table in `00001`–`00017` was ever created without RLS, and the new ones shouldn't be the first).
- Investor-facing tables (`fund_interests`, `fund_nav_records` read access, statements, etc.): policy restricts `select` to `investor_role_assignments` rows matching `auth.uid()` for that specific investor's own records only — never a broader "all investors" policy with an application-layer filter bolted on top.
- Staff tables (`journal_entries`, `valuation_batches`, etc.): policy checks `investment_role_assignments` for the appropriate role, optionally scoped to `fund_id`.
- **Avoiding recursive RLS:** a naive policy that queries `investment_role_assignments` from within a policy *on* `investment_role_assignments` (e.g. "admins can see all assignments") recurses. Fix: a `SECURITY DEFINER` helper function `is_investment_role(uid, role, fund_id)` with a **fixed `search_path`** (doc 2 §9 calls this out explicitly, and it's a real Postgres footgun if omitted — a mutable search_path on a SECURITY DEFINER function is a privilege-escalation vector), called from policies instead of querying the table directly inline.

## Maker-checker

Every state transition that matters financially requires two distinct actors:
- Subscription approval: the preparer (`fund_accountant` or `operations_officer`) raises `subscription_requests`; a different user with `investment_admin` or `compliance_officer` sets `subscription_approvals.approved_by` — enforced with a check constraint `approved_by != created_by`, not just a UI convention.
- Journal posting: a draft can be created by one role, but the `post_journal_entry()` function should accept an `approved_by` distinct from `created_by` for anything above a configurable threshold (or always, if you'd rather start strict and relax later — recommend starting strict).
- NAV publication: `valuation_batches.status` moves `draft → reviewed → approved` with a different actor required at `reviewed` and `approved`.

## Never-expose-service-role-key

Confirmed clean today (41 importers of `createAdminClient`, all server-only — see repository audit §3). Carrying this forward: no new file under `src/lib/investments/` should export anything that re-exports the admin client to a client component, and the Phase 1–5 code review step should explicitly re-check this each phase, the same way this audit checked it for the existing codebase.

## Audit log coverage

Every action listed in doc 2 §13 (investor verification, commitment/subscription approval, unit issuance, order/trade recording, valuation approval, journal posting, NAV publication, distribution approval, permission changes) writes one `investment_audit_log` row via the same `SECURITY DEFINER` functions that perform the action — not as a separate application-layer "please remember to log this" call, so it can't be skipped by forgetting to call a logging function from a new code path later.
