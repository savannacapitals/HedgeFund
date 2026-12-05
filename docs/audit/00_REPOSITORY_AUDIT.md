# Repository Audit — savannacapitals/HedgeFund

Audited from the `HedgeFund-main.zip` export (matches the repo state as uploaded). Scope per the Phase 0 brief: architecture/routing, Supabase schema, auth/authorization, investor dashboard, admin dashboard, design system, integrations/payments, dependencies/build, security weaknesses and technical debt.

---

## ⚠ Immediate action required — this is not a Phase-0-later item

`docs/manual-payments.env.example` is committed with **real values, not placeholders**:

- A real bank account number and account holder name (KCB, Thika branch)
- A real Pochi la Biashara phone number
- A live-looking `POCHI_WEBHOOK_SECRET` — a genuine secret, not a sample string

An `.env.example` file's entire purpose is to be a safe template committed to git; this one isn't safe. Two separate problems:

1. **The webhook secret is real.** If this repo has ever been pushed to GitHub (public or private — private repos get cloned, forked, and leaked too), anyone with that string can forge `x-webhook-secret` headers against your `/api/webhooks/pochi` endpoint and get payments marked as paid for free. Treat it as already compromised: **rotate `POCHI_WEBHOOK_SECRET` in Vercel now**, independent of anything else in this plan.
2. **Your bank details and phone number are in git history permanently**, not just the current file. Deleting them from the file doesn't remove them from history.

Recommended fix (I can do this in a follow-up message, separately from Phase 1, if you'd like):
- Rotate the webhook secret in Vercel's env vars.
- Replace the example file's values with obvious placeholders (`POCHI_PHONE=0712345678`, `BANK_ACCOUNT_NUMBER=0000000000`, a fake `POCHI_WEBHOOK_SECRET` like `replace-with-output-of-openssl-rand-hex-24`).
- If the repo has ever been public, consider the old secret burned (rotating handles this) — scrubbing git history is optional and separate from rotating the live secret.

This isn't part of the investment-platform build; it's a pre-existing issue this audit surfaced. Everything below is the actual Phase 0 content.

---

## 1. Stack and build

- **Framework:** Next.js 15.5.28, App Router, React 19, TypeScript 5, Tailwind 3.
- **Backend:** Supabase (Postgres + Auth + Storage via `@supabase/ssr` and `@supabase/supabase-js`).
- **Crypto payments:** `viem`, `@scure/bip32`/`bip39`, `qrcode` — used for USDC/stablecoin checkout and an offline treasury-sweep CLI (see §6).
- **Scripts:** only `dev`, `build`, `start`, `lint` in `package.json`. No test runner is declared (confirmed — no Jest/Vitest/Playwright config or dependency anywhere in the tree).
- **Lint:** `next lint` has no ESLint config in the repo (no `.eslintrc*`, no `eslint.config.*`). Running it drops into Next's interactive "pick a config" wizard rather than linting anything — effectively non-functional in CI today.
- **Baseline verification run this session:** see `TEST_REPORT.md`. Short version: clean install, `tsc --noEmit` is clean, production build fails in *this sandbox only* because outbound access to `fonts.googleapis.com` is blocked here — not a code defect (details in that report).

## 2. Routing / architecture

Three route groups plus `/admin`, matching three audiences:

- **`(public)`** — `/`, `/research`, `/research/[slug]`, `/academy`, `/academy/courses`, `/pricing`, `/contact`, `/verify/[code]`
- **`(auth)`** — `/login`, `/register`, `/reset-password(/update)`
- **`(dashboard)`** — `/dashboard`, `/investor`, `/watchlist`, `/journal` (signed-in member area)
- **`/admin`** — staff terminal: `dashboard`, `content`, `academy`, `users`, `orders`, `promotions`, `ai`
- Separately: `/ai-opportunities/*` (public + dashboard + membership), `/community/killzone`, `/checkout/[orderId]`, `/learn/[slug]`, full `api/*` tree mirroring the above.

No `/investments` route, no `/investor/holdings|performance|transactions|statements|documents`, no `/admin/investments/*` exist yet — this is genuinely greenfield within an otherwise mature app. Nothing to conflict with.

## 3. Authentication and roles

- `profiles.role` (Postgres enum) is the single source of truth: `visitor, learner, customer, researcher, editor, administrator, finance_operator`. Defined in migration `00001_init_schema.sql`, mirrored in TypeScript at `src/lib/auth/roles.ts`.
- `src/lib/auth/roles.ts` → `SECTION_ROLES` maps each admin section (`overview, content, academy, users, orders, promotions, ai`) to the roles allowed in it. This is the real permission model for `/admin/*` today, not a flat "is staff" check.
- `src/lib/auth/staff.ts` → `getStaffAccess(allowedRoles)` is the actual enforcement point: server-side, re-verifies the user against Supabase (`auth.getUser()`, not just a cookie read), then checks `profiles.role` via the **service-role admin client** (bypasses RLS) against the allowed list. `src/app/admin/layout.tsx` calls this with `ADMIN_AREA_ROLES` and redirects/forbids before any admin page reaches the browser. **This is the pattern to extend for `/admin/investments`.**
- `src/lib/supabase/admin.ts` (the service-role client) is imported only from server files — I checked every importer (41 files); none are `"use client"` components. Good hygiene, worth preserving as a hard rule for the investment code too.
- **Gap to flag:** the `(dashboard)` layout that wraps `/dashboard`, `/investor`, `/watchlist`, `/journal` is a **client component** (`"use client"`) that determines the signed-in role via a `useEffect` calling the *browser* Supabase client. That's fine as pure UX (which nav items/title to show) because the current `/investor` page renders no real data — it's an explicit "illustrative only" placeholder. It is **not** a security boundary, and it must not become one: once `/investor/holdings` etc. carry real investor data, each of those pages needs its own server-side check in the style of `getStaffAccess`, not reliance on this layout.
- There is no `investor` value in the `user_role` enum today. Doc 2 (§9) is right that investor permissions should be a **separate system** layered on top of, not merged into, `profiles.role` — see `03_SECURITY_AND_PERMISSIONS_ARCHITECTURE.md`.
- `middleware.ts` only refreshes the Supabase session cookie on every request; it does no route gating. That's consistent with the layout/page-level checks above and doesn't need to change.

## 4. Existing investor dashboard

`src/app/(dashboard)/investor/page.tsx` is an honest, already-correctly-guarded placeholder:
- Explicit "Illustrative only · Not live data" banner.
- Every metric card shows `—` / "Not connected".
- Comment in the file literally states: *"No live portfolio balances, returns, or transactions are shown."*

This means doc 2 §2's claim that "the existing investor page... explicitly indicates that live balances, transactions and performance are not connected" is accurate and already satisfied — nothing to fix here, only to build on top of in Phase 5.

## 5. Existing admin dashboard / terminal

`src/components/admin/AdminShell.tsx` + `src/app/admin/*` give each staff role a filtered nav (via `SECTION_ROLES`) and dedicated pages for content, academy, users, orders, promotions, and AI Opportunities. `src/lib/admin/metrics.ts` computes revenue by product line (Academy / AI membership / AI assistance) grouped by currency — a reasonable pattern to extend for fund-level reporting, though it currently reads orders directly rather than from any ledger (there is no ledger yet).

## 6. Payments and integrations (existing, to preserve as-is)

Four payment rails, all **product/education payments**, none touching investor capital:
- **Manual** (Pochi la Biashara + bank transfer) — `docs/manual-payments.md`, webhook at `api/webhooks/pochi`.
- **Stablecoin** (USDT/USDC via a hosted checkout) — `docs/stablecoin-payments.md`.
- **USDC direct** — per-order deposit addresses derived from an HD wallet (`@scure/bip32`/`bip39`), swept offline via `scripts/usdc-sweep.ts`. That script is well-built: dry-run by default, verifies the mnemonic actually owns every address before doing anything, verifies the token's on-chain EIP-3009 domain separator before signing, requires typed confirmation to execute. No private keys or secrets are stored in the app or repo — the recovery phrase is typed interactively at sweep time on the operator's own machine. Good design; nothing to change.
- **Sandbox-complete** — a dev/test completion path (`api/payments/sandbox-complete`).

All of these are "Academy / AI Opportunities / membership" purchases with real money for a real product. Per the non-negotiable rules in both source docs, **none of this is to be altered**, and the new investment platform must not reuse these rails for fund subscriptions or capital calls — those need their own maker-checker-gated flow with no automatic "payment succeeded → unit issued" path (see Phase 3/4 specs).

## 7. Database (Supabase)

17 migrations, `00001` → `00017`, ~1,640 lines total. Consistent conventions worth carrying forward:
- RLS is enabled table-by-table from migration `00001` onward, with explicit named policies (no `USING (true)` found anywhere on a sensitive table).
- Monetary columns are consistently `numeric(p,s)` at the Postgres level (e.g. `numeric(12,2)` for prices, `numeric(14,2)` for payment amounts, `numeric(12,4)` for FX rates) — never `float`/`real`. The new ledger/NAV tables should follow the same convention, likely with wider precision for NAV-per-unit (see `02_DATABASE_ARCHITECTURE_PROPOSAL.md`).
- `00017_promotions.sql` does pricing math **inside a `SECURITY DEFINER` Postgres function** (`create_order_with_promotion`) rather than trusting client-sent totals — exactly the pattern doc 2 asks for with "never trust client-supplied... financial balances" and "avoid recursive RLS... with SECURITY DEFINER helper functions." There's a working precedent to copy for journal posting / NAV approval functions.
- No fund-accounting tables exist yet: no `chart_of_accounts`, `journal_entries`, `currencies`, `fx_rates`, `investor_commitments`, `fund_nav_records`, etc. Confirmed by full-text search of all 17 migrations.
- **Latest migration is `00017_promotions.sql`.** New investment migrations should start at `00018` (doc 2 suggests this numbering already; confirmed correct against the actual repo state).

## 8. TypeScript service layer

`src/lib/` is organised by domain already (`admin/`, `ai/`, `auth/`, `community/`, `payments/`, `promotions/`, `research/`, `supabase/`, `validation/`). No `src/lib/investments/` exists — creating it per doc 2 §12 is a clean addition, not a restructure.

One stray file: **`src/lib/validation/env.ts` is empty (0 bytes)**. Looks like a placeholder that was never filled in. Worth either deleting or actually implementing basic env-var validation (e.g. at boot, confirm `NEXT_PUBLIC_SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` etc. are set) — low priority, flagging as technical debt rather than blocking anything.

Monetary arithmetic in TypeScript today (`src/lib/promotions/pricing.ts`) converts to integer cents before doing any math ("whole-cent arithmetic... matches the SQL version rounding identically") rather than operating on floats directly — a sound existing pattern. The accounting engine will need more precision than 2 decimal places in places (NAV per unit), so the money/NAV helpers should generalise this (integer minor-units or a fixed-point/BigInt approach) rather than copy it verbatim — covered in the Phase 3/4 specs.

## 9. Design system

- Colour tokens are CSS variables consumed as `terminal-bg/surface/border/muted/text/gold/emerald` Tailwind utilities (`tailwind.config.ts`), defined in `globals.css`, theme-aware via `darkMode: ["class"]`.
- Fonts actually in use: Inter (sans), JetBrains Mono (mono), Georgia-fallback serif pair (`--font-headline`/`--font-editorial`, Playfair Display / Source Serif 4) scoped to the Research section only.
- Note: earlier brand notes mention Cormorant Garamond / DM Mono / Outfit — those belong to an earlier, now-superseded site build. The **current** repo's actual typefaces are the ones above; the new investment pages should match what's actually in `tailwind.config.ts` and `globals.css` today, not the older brand spec.
- Shared primitives: `src/components/ui/Card.tsx` (includes `Card` and `MetricCard`, already used by the investor placeholder), `src/components/ui/ProgressBar.tsx`. Thin — expect to add a few more (data table, status badge, currency display) rather than pull in a UI kit, per doc 2 §15's "do not introduce a large new UI dependency."

## 10. Legal/compliance scaffolding already in place

`PRIVACY.md` and `TERMS.md` already reference the Kenya Data Protection Act 2019, name the CMA relationship ("dealings with the Capital Markets Authority (CMA)" as a listed lawful basis), and use `[REPLACE: ...]` markers for unfilled legal specifics (ODPC registration number, KYC/AML document list). The investment pages' disclosures (Phase 1) and investor-relations data collection (Phase 2) should extend this existing document rather than create parallel policy language.

## 11. Risks and dependencies for the build ahead

| Risk | Where it bites | Mitigation |
|---|---|---|
| Committed real secret/PII in `.env.example` | Immediate, unrelated to this build | Rotate now (see top of this doc) |
| No investor role in `profiles.role` enum | Phase 2+ | New, separate investment-permissions table rather than widening the enum (doc 2 §9 agrees) |
| `(dashboard)` layout's auth check is client-side only | Phase 5 | Add server-side checks on each real investor data page, don't rely on the layout |
| No test runner declared | Every phase's "write tests" requirement | Phase 3 needs to introduce one (Vitest is the lightest fit for a Next 15 + TS repo with no existing config) before ledger/NAV logic ships |
| Sandbox here can't reach `fonts.googleapis.com` | This session's build verification only | Not a real defect — confirm full `npm run build` on your machine or in CI/Vercel |
| Stray empty `src/lib/validation/env.ts` | Low | Fill it in or delete it; not blocking |

Nothing above blocks starting Phase 1. The secret rotation is the one item worth doing immediately and separately from the phased build.
