// Database tests for migration 00048 (scheduled redemptions). Runs the REAL migration SQL (00018-00027, 00048) on PGlite.
//   npm i --no-save @electric-sql/pglite ; node scripts/db-tests/phase11.mjs
// All people, funds and amounts are SIMULATED test data.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../supabase/migrations");
const db = new PGlite();
let pass = 0, fail = 0;
const ok = (n, c, x = "") => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}${c ? "" : "  " + x}`); };
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated; grant usage on schema public to anon, authenticated;
  create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security;
  create table public.profiles (id uuid primary key, email text unique not null, role text default 'learner');
`);
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-7]|48)_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));
const U = {};
for (const n of ["admin", "admin2", "acct", "ops", "inv", "inv2", "nobody"]) U[n] = (await db.query("insert into public.profiles (id, email) values (gen_random_uuid(), $1) returning id", [`${n}@example.test`])).rows[0].id;
const as = async (who, fn) => { await db.exec("reset role"); if (who) { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]); await db.exec("set role authenticated"); } try { return await fn(); } finally { await db.exec("reset role"); } };
const q = (s, p) => db.query(s, p).then((r) => r.rows);
const fails = async (fn) => { try { await fn(); return { threw: false }; } catch (e) { return { threw: true, code: e.code, msg: e.message }; } };
const refused = async (fn, re) => { const r = await fails(fn); return r.threw && (!re || re.test(r.msg)); };
const day = async (n) => (await q("select (current_date + $1::int)::text d", [n]))[0].d;

await q("select public.bootstrap_first_investment_admin('admin@example.test')");
const grant = (t, role) => as("admin", () => q("select public.grant_investment_role($1,$2)", [U[t], role]));
await grant("admin2", "investment_admin"); await grant("acct", "fund_accountant"); await grant("ops", "operations_officer");
await db.query("insert into public.investment_role_assignments (user_id, role, granted_by) values ($1,'investor',$2), ($3,'investor',$2)", [U.inv, U.admin, U.inv2]);

// Setup as superuser: an active fund, two verified investors, and register entries back-dated (foreign keys and append-only triggers are off for setup only).
const fund = (await q("insert into public.funds (name, slug, status) values ('Simulated Redemption Fund', 'sim-redemption', 'active') returning id"))[0].id;
const prof = async (u, name) => (await q("insert into public.investor_profiles (user_id, full_name, email, country, investor_category, verification_status, eligibility_status, verified_at) values ($1,$2,$3,'Kenya','Individual investor','verified','eligible', now()) returning id", [U[u], name, `${u}@example.test`]))[0].id;
const P1 = await prof("inv", "Simulated Investor One"), P2 = await prof("inv2", "Simulated Investor Two");
await db.exec("set session_replication_role = replica");
const lot = (p, units, ageDays) => q("insert into public.unit_register_entries (fund_id, investor_profile_id, entry_type, units, unit_price, amount, currency, subscription_request_id, data_status, issued_by, created_at) values ($1,$2,'issuance',$3,100,$4,'KES',gen_random_uuid(),'operational',$5, now() - ($6::int || ' days')::interval)", [fund, p, units, units * 100, U.admin, ageDays]);
await lot(P1, 1000, 400); await lot(P1, 500, 100); await lot(P2, 200, 10);
await q("insert into public.fund_interests (fund_id, investor_profile_id, units, data_status) values ($1,$2,1500,'operational'), ($1,$3,200,'operational')", [fund, P1, P2]);
await db.exec("set session_replication_role = origin");

const D120 = await day(120), D300 = await day(300), D10 = await day(10);
// ---- terms
ok("with no terms nothing can be scheduled", await refused(() => as("admin", () => q("select public.schedule_dealing_date($1,$2::date)", [fund, D120])), /terms first/));
ok("only manage permission sets terms", await refused(() => as("ops", () => q("select public.set_redemption_terms($1,12,90)", [fund])), /permission/) && await refused(() => as("inv", () => q("select public.set_redemption_terms($1,12,90)", [fund])), /permission/));
ok("terms are validated", await refused(() => as("admin", () => q("select public.set_redemption_terms($1,-1,90)", [fund])), /holding period/) && await refused(() => as("admin", () => q("select public.set_redemption_terms($1,12,400)", [fund])), /notice period/));
await as("admin", () => q("select public.set_redemption_terms($1,12,90)", [fund]));
ok("terms saved and audited", (await q("select lockup_months, notice_days from public.fund_redemption_terms where fund_id=$1", [fund]))[0].notice_days === 90 && (await q("select 1 from public.investment_audit_log where action='redemption_terms.set'")).length === 1);

// ---- dealing dates
ok("a date inside the notice period is refused", await refused(() => as("admin", () => q("select public.schedule_dealing_date($1,$2::date)", [fund, D10])), /at least 90 days/));
const dd120 = (await as("admin", () => q("select public.schedule_dealing_date($1,$2::date) id", [fund, D120])))[0].id;
const dd300 = (await as("admin", () => q("select public.schedule_dealing_date($1,$2::date) id", [fund, D300])))[0].id;
ok("notice deadline is the dealing date less 90 days", (await q("select (dealing_date - notice_deadline) n from public.dealing_dates where id=$1", [dd120]))[0].n === 90);
ok("a duplicate date is refused", await refused(() => as("admin", () => q("select public.schedule_dealing_date($1,$2::date)", [fund, D120])), /already exists/));
ok("investors who hold the fund see the terms and dates; others do not", (await as("inv", () => q("select 1 from public.dealing_dates"))).length === 2 && (await as("inv", () => q("select 1 from public.fund_redemption_terms"))).length === 1);
ok("a person with no holding sees nothing", (await as("nobody", () => q("select 1 from public.dealing_dates"))).length === 0);

// ---- eligibility by lock-up
const avail = async (who, p, dd) => Number((await as(who, () => q("select units u from public.investor_redeemable_units($1,$2)", [p, dd])))[0].u);
ok("only the older lot is past 12 months by the first date", (await avail("inv", P1, dd120)) === 1000);
ok("both lots are past 12 months by the later date", (await avail("inv", P1, dd300)) === 1500);
ok("an investor cannot read another's eligibility", await refused(() => as("inv", () => q("select * from public.investor_redeemable_units($1,$2)", [P2, dd120])), /Not permitted/));

// ---- requests
const req = (who, p, dd, units, all = false, note = null) => as(who, () => q("select public.request_redemption($1,$2,$3,$4,$5) id", [p, dd, units, all, note]));
ok("more than the eligible units is refused", await refused(() => req("inv", P1, dd120, "1000.5"), /at most 1000/));
ok("units must be a plain positive number", await refused(() => req("inv", P1, dd120, "-5"), /plain positive/) && await refused(() => req("inv", P1, dd120, "1e3"), /plain positive/));
ok("someone with no eligible units is refused", await refused(() => req("inv2", P2, dd120, "10"), /no units/));
ok("one investor cannot request for another", await refused(() => req("inv", P2, dd120, "10"), /Not permitted/));
ok("staff cannot request on an investor's behalf", await refused(() => req("admin", P1, dd120, "10"), /Not permitted/));
const r1 = (await req("inv", P1, dd120, "400", false, "Simulated note"))[0].id;
ok("a request is created pending review", (await q("select status, units_requested::text u from public.redemption_requests where id=$1", [r1]))[0].status === "pending_review");
ok("a second live request for the same date is refused", await refused(() => req("inv", P1, dd120, "10"), /already have a request/));
ok("requested units are no longer available", (await avail("inv", P1, dd300)) === 1100);
const r2 = (await req("inv", P1, dd300, null, true))[0].id;
ok("'all' takes everything still available", Number((await q("select units_requested::text u from public.redemption_requests where id=$1", [r2]))[0].u) === 1100);

// a date whose deadline has passed (inserted by setup)
const ddPast = (await q("insert into public.dealing_dates (fund_id, dealing_date, notice_deadline, created_by) values ($1, current_date + 20, current_date - 1, $2) returning id", [fund, U.admin]))[0].id;
ok("a request after the notice deadline is refused", await refused(() => req("inv", P1, ddPast, "10"), /deadline/));

// ---- review
const review = (who, id, action, units, note) => as(who, () => q("select public.review_redemption_request($1,$2,$3,$4)", [id, action, units, note]));
ok("an investor cannot review", await refused(() => review("inv", r1, "recommend", null, null), /permission/));
ok("a reviewer cannot approve more units than requested", await refused(() => review("admin", r1, "recommend", "500", null), /more units/));
ok("rejecting needs a reason", await refused(() => review("admin", r1, "reject", null, null), /reason/));
await review("admin", r1, "recommend", "300", "Reduced for liquidity");
ok("the reviewer recommends fewer units", (await q("select status, units_approved::text u from public.redemption_requests where id=$1", [r1]))[0].u === "300.000000");
ok("a reviewed request cannot be reviewed again", await refused(() => review("admin", r1, "recommend", null, null), /already/));

// ---- approval
const decide = (who, id, yes, note) => as(who, () => q("select public.decide_redemption_request($1,$2,$3)", [id, yes, note]));
ok("the reviewer cannot also approve", await refused(() => decide("admin", r1, true, null), /different person/));
ok("operations cannot approve", await refused(() => decide("ops", r1, true, null), /permission/));
ok("a request not yet reviewed cannot be decided", await refused(() => decide("admin2", r2, true, null), /reviewed request/));
await decide("admin2", r1, true, null);
ok("approval is recorded", (await q("select status from public.redemption_requests where id=$1", [r1]))[0].status === "approved");

// ---- payment
const pay = (who, id, amt = "29500.00", cur = "KES", on = null, ref = "SIM-REF-1") => as(who, async () => q("select public.record_redemption_payment($1,$2,$3,$4::date,$5)", [id, amt, cur, on ?? (await q("select current_date::text d"))[0].d, ref]));
ok("payment cannot be recorded before the dealing date", await refused(() => pay("acct", r1), /before the dealing date/));
await q("update public.dealing_dates set dealing_date = current_date - 1, notice_deadline = current_date - 91 where id=$1", [dd120]);
ok("the approver cannot record the payment", await refused(() => pay("admin2", r1), /different person/));
const D_5 = await day(-5);
ok("the payment date cannot be before the dealing date", await refused(() => pay("acct", r1, "29500", "KES", D_5), /between the dealing date and today/));
ok("amount and reference are validated", await refused(() => pay("acct", r1, "abc"), /plain decimal/) && await refused(() => pay("acct", r1, "29500", "KES", null, "x"), /reference/) && await refused(() => pay("acct", r1, "29500", "ZZZ"), /currency/i));
await pay("acct", r1);
ok("payment is recorded against the request", (await q("select status, paid_amount::text a, payment_reference from public.redemption_requests where id=$1", [r1]))[0].a === "29500.0000");
ok("a paid request (300) and a pending one (1,100) both stay counted, leaving 100", (await avail("inv", P1, dd300)) === 100);

// ---- cancel
const cancel = (who, id) => as(who, () => q("select public.cancel_redemption_request($1)", [id]));
ok("another investor cannot cancel a request", await refused(() => cancel("inv2", r2), /Not permitted/));
await cancel("inv", r2);
ok("an investor can cancel before the deadline", (await q("select status from public.redemption_requests where id=$1", [r2]))[0].status === "cancelled");
ok("a paid request cannot be cancelled", await refused(() => cancel("inv", r1), /already paid/));
ok("cancelled units are free again", (await avail("inv", P1, dd300)) === 1200);

// ---- cancelling a date, direct writes, audit, reads
ok("a date with live requests cannot be cancelled", await refused(() => as("admin", () => q("select public.cancel_dealing_date($1,'no longer needed')", [dd120])), /Decide or reject/));
ok("a date with no live requests can be cancelled with a reason", (await as("admin", () => q("select public.cancel_dealing_date($1,'Simulated reschedule')", [dd300]))).length === 1);
ok("clients cannot write the tables directly", await refused(() => as("inv", () => q("update public.redemption_requests set units_requested = 1")), /permission denied/) && await refused(() => as("admin", () => q("delete from public.redemption_requests")), /permission denied/));
ok("even a superuser cannot delete a request", await refused(() => q("delete from public.redemption_requests"), /cannot be removed/));
ok("an investor sees only their own requests", (await as("inv", () => q("select 1 from public.redemption_requests"))).length === 2 && (await as("inv2", () => q("select 1 from public.redemption_requests"))).length === 0);
ok("every step is in the audit log", (await q("select count(*)::int n from public.investment_audit_log where action like 'redemption.%'"))[0].n >= 6);

// ---- eligibility notice helper
const rows = await as("admin", () => q("select investor_profile_id, units::text u, first_eligible_on::text d from public.redemption_newly_eligible(current_date - 1000, current_date + 400)"));
ok("the eligibility helper lists holdings whose period ends in the window", rows.length >= 1 && rows.some((r) => r.investor_profile_id === P1));
ok("the eligibility helper is staff-only", (await as("inv", () => q("select 1 from public.redemption_newly_eligible(current_date - 1000, current_date + 400)"))).length === 0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
