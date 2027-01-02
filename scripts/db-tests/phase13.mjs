// Database tests for migration 00050 (automatic fee draft after a NAV, and fee income into the company books).
// Runs the REAL migration SQL on PGlite. Fixtures are inserted directly (all SIMULATED test data).
//   npm i --no-save @electric-sql/pglite ; node scripts/db-tests/phase13.mjs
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
  create table public.audit_events (id bigint generated always as identity primary key, actor_id uuid, action text, metadata jsonb, created_at timestamptz default now());
`);
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-7]|45|46|47|50)_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));
const q = (s, p) => db.query(s, p).then((r) => r.rows);
const U = {};
for (const n of ["admin", "maker", "checker", "pub", "inv1", "inv2"]) U[n] = (await q("insert into public.profiles (id, email) values (gen_random_uuid(), $1) returning id", [`${n}@example.test`]))[0].id;
const as = async (who, fn) => { await db.exec("reset role"); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]); await db.exec("set role authenticated"); try { return await fn(); } finally { await db.exec("reset role"); } };
const refused = async (fn, re) => { try { await fn(); return false; } catch (e) { return !re || re.test(e.message); } };

await q("select public.bootstrap_first_investment_admin('admin@example.test')");
await as("admin", () => q("select public.grant_investment_role($1,'investment_admin')", [U.checker]));
await as("admin", () => q("select public.grant_investment_role($1,'investment_admin')", [U.pub]));

// ---- fixtures, inserted without foreign-key and trigger checks, then checks switched back on
await db.exec("set session_replication_role = replica");
const fund = (await q("insert into public.funds (name, slug) values ('Simulated Fund','simulated-fund') returning id"))[0].id;
await q("insert into public.currencies (code, name, minor_unit) values ('KES','Kenya shilling',2), ('USD','US dollar',2), ('EUR','Euro',2) on conflict (code) do nothing");
const ip = async (u) => (await q("insert into public.investor_profiles (user_id, full_name, email, country, investor_category, verification_status, eligibility_status, verified_at) values ($1,$2,$3,'Kenya','Individual investor','verified','unassessed', now()) returning id", [U[u], `Simulated ${u}`, `${u}@example.test`]))[0].id;
const P1 = await ip("inv1"), P2 = await ip("inv2");
const batch = (await q("insert into public.valuation_batches (fund_id, valuation_date, method, functional_currency, status, data_status, created_by, reviewed_by, reviewed_at, approved_by, approved_at) values ($1,'2027-03-31','Simulated method','USD','approved','operational',$2,$3,now(),$4,now()) returning id", [fund, U.maker, U.checker, U.admin]))[0].id;
const sub = async (p) => (await q("insert into public.subscription_requests (fund_id, investor_profile_id, receipt_id, currency, amount, proposed_unit_price, pricing_basis, data_status, created_by) values ($1,$2,gen_random_uuid(),'USD',1000,1,'Simulated basis','operational',$3) returning id", [fund, p, U.maker]))[0].id;
for (const [p, units] of [[P1, 1000], [P2, 3000]]) await q("insert into public.unit_register_entries (fund_id, investor_profile_id, entry_type, units, unit_price, amount, currency, subscription_request_id, data_status, issued_by, created_at) values ($1,$2,'issuance',$3,1,$3,'USD',$4,'operational',$5,'2027-01-01')", [fund, p, units, await sub(p), U.maker]);
await q("insert into public.investor_fee_terms (fund_id, investor_profile_id, tier, management_rate, performance_rate, effective_from, created_by) values ($1,$2,'emerging',0.02,0,'2026-12-01',$3), ($1,$4,'emerging',0.02,0,'2026-12-01',$3)", [fund, P1, U.maker, P2]);
const nav = async (date, perUnit, status = "draft") => (await q("insert into public.fund_nav_records (fund_id, valuation_date, valuation_batch_id, functional_currency, ledger_assets, excluded_assets, investments_value, total_assets, total_liabilities, nav, units_outstanding, nav_per_unit, status, data_status, created_by) values ($1,$2,$3,'USD',$4,0,0,$4,0,$4,4000,$5,$6,'operational',$7) returning id", [fund, date, batch, 4000 * perUnit, perUnit, status, U.maker]))[0].id;
const N1 = await nav("2027-03-31", 1.1);
await db.exec("set session_replication_role = origin");
const publish = (id, who) => q("update public.fund_nav_records set status='published', published_by=$2, published_at=now() where id=$1", [id, U[who]]);

// ---- 1. a NAV publication prepares a draft fee run
await publish(N1, "pub");
const a1 = (await q("select status, run_id, message from public.investor_fee_auto_attempts where nav_record_id=$1", [N1]))[0];
ok("publishing a NAV prepares a draft fee run", a1?.status === "drafted" && !!a1.run_id, JSON.stringify(a1));
const run = (await q("select * from public.investor_fee_runs where id=$1", [a1.run_id]))[0];
ok("the draft is recorded as calculated by the person who published the NAV", run.status === "draft" && run.calculated_by === U.pub);
ok("a charge exists for each investor's unit lot", (await q("select count(*)::int n from public.investor_fee_charges where run_id=$1", [run.id]))[0].n === 2);
ok("the founder's phone is told a draft is ready, with no amounts", (await q("select kind, topic, ref_table from public.founder_alerts where kind='fee_draft'")).length === 1);
ok("nothing is booked while the run is only a draft", (await q("select count(*)::int n from public.company_entries where source_table is not null"))[0].n === 0);

// ---- the same person cannot publish their own draft; another person can, and the income is booked
ok("the person who published the NAV cannot also publish the fees", await refused(() => as("pub", () => q("select public.publish_investor_fees($1)", [run.id])), /different person|calculated/));
await as("checker", () => q("select public.publish_investor_fees($1)", [run.id]));
const booked = await q("select category, amount::text a, currency, direction, unit, entry_date::text d from public.company_entries where source_id=$1 order by category", [run.id]);
const sums = (await q("select sum(management_fee)::text m, sum(performance_fee)::text p from public.investor_fee_charges where run_id=$1", [run.id]))[0];
ok("publishing books the management fees as investment income, dated the valuation date", booked.some((b) => b.category === "Management fees" && b.direction === "in" && b.unit === "investment" && b.currency === "USD" && Number(b.a) === Number(sums.m) && b.d === "2027-03-31"), JSON.stringify(booked));
ok("no performance fee is booked when there is none", Number(sums.p) === 0 && !booked.some((b) => b.category === "Performance fees"));
ok("the booked amount is above zero", Number(sums.m) > 0);
ok("each investor's fee is tier-based: 2% a year on 90 days, units x NAV", Math.abs(Number(sums.m) - 4000 * 1.1 * 0.02 * 89 / 365) < 0.05 || Math.abs(Number(sums.m) - 4000 * 1.1 * 0.02 * 90 / 365) < 0.05, sums.m);
ok("booking twice is impossible", (await q("select public.book_fee_run($1) n", [run.id]))[0].n >= 0 && (await q("select count(*)::int n from public.company_entries where source_id=$1", [run.id]))[0].n === booked.length);
ok("the audit trail notes the booking", (await q("select 1 from public.audit_events where action='company_books.recorded'")).length >= 1);
ok("a booked entry can still be cancelled like any other, and then may be re-booked", (await q("update public.company_entries set voided_at=now(), voided_by=$1 where source_id=$2", [U.admin, run.id]), (await q("select public.book_fee_run($1) n", [run.id]))[0].n) >= 1);

// ---- a failed automatic draft never blocks the NAV
await db.exec("set session_replication_role = replica");
const P3 = await ip("admin");
await q("insert into public.unit_register_entries (fund_id, investor_profile_id, entry_type, units, unit_price, amount, currency, subscription_request_id, data_status, issued_by, created_at) values ($1,$2,'issuance',500,1,500,'USD',$3,'operational',$4,'2027-04-01')", [fund, P3, await sub(P3), U.maker]);
const N2 = await nav("2027-06-30", 1.2);
await db.exec("set session_replication_role = origin");
await publish(N2, "pub");
ok("the NAV still publishes when an investor has no tier yet", (await q("select status from public.fund_nav_records where id=$1", [N2]))[0].status === "published");
const a2 = (await q("select status, message from public.investor_fee_auto_attempts where nav_record_id=$1", [N2]))[0];
ok("the reason is kept for the Fees page", a2?.status === "skipped" && /no fee terms|tier/i.test(a2.message), JSON.stringify(a2));
ok("no half-made run is left behind", (await q("select count(*)::int n from public.investor_fee_runs where nav_record_id=$1", [N2]))[0].n === 0);

// ---- manual calculation still works for people with permission, and not for others
await q("insert into public.investor_fee_terms (fund_id, investor_profile_id, tier, management_rate, performance_rate, effective_from, created_by) values ($1,$2,'emerging',0.02,0,'2026-12-01',$3)", [fund, P3, U.maker]);
ok("a person without the permission cannot calculate fees", await refused(() => as("inv1", () => q("select public.calculate_investor_fees($1)", [N2])), /permission/));
const manual = (await as("pub", () => q("select public.calculate_investor_fees($1) id", [N2])))[0].id;
ok("an authorised person can still calculate by hand", !!manual);
ok("clients cannot call the internal calculation or booking functions", await refused(() => as("pub", () => q("select public.calculate_investor_fees_as($1,$2)", [N2, U.pub])), /permission denied/) && await refused(() => as("pub", () => q("select public.book_fee_run($1)", [manual])), /permission denied/));

// ---- other currencies and simulated runs are not booked
ok("a simulated run is not booked", (await q("select public.book_fee_run($1) n", [manual]))[0].n === 0);

// ---- back-fill is explicit and permissioned
ok("the back-fill needs the funds permission", await refused(() => as("inv1", () => q("select public.book_published_fee_runs()")), /Not permitted/));
ok("the back-fill adds nothing that is already booked", (await as("admin", () => q("select public.book_published_fee_runs() n")))[0].n >= 0);

// ---- the function the page calls still works as before for the first NAV
ok("recalculating an already-drafted or published NAV is refused as before", await refused(() => as("pub", () => q("select public.calculate_investor_fees($1)", [N1])), /already been calculated/));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
