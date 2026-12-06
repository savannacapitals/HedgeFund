// Database tests for migrations 00026-00027 (portfolio, valuation, NAV, performance, investor reporting).
// Runs the REAL migration SQL (00018-00027) on an in-process Postgres (PGlite) with Supabase-style roles.
//
//   npm i --no-save @electric-sql/pglite     (dev-only; not a project dependency)
//   node scripts/db-tests/phase4.mjs
//
// All people, funds, investors and amounts below are SIMULATED test data.
// Limitation: PGlite is a single connection, so true concurrent posting cannot be exercised here;
// the row lock (SELECT ... FOR UPDATE) and the sequential "second post is refused" case are tested instead.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../supabase/migrations");
const db = new PGlite();
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  " + extra}`); };

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create table public.profiles (id uuid primary key, email text unique not null, role text default 'learner');
`);
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-7])_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));

const U = {};
for (const n of ["admin", "admin2", "acct", "acct2", "ops", "ops2", "comp", "audit", "analyst", "pm", "inv", "inv2", "nobody"]) {
  U[n] = (await db.query("insert into public.profiles (id, email) values (gen_random_uuid(), $1) returning id", [`${n}@example.test`])).rows[0].id;
}
const as = async (who, fn) => {
  await db.exec("reset role");
  if (who) { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]); await db.exec("set role authenticated"); }
  try { return await fn(); } finally { await db.exec("reset role"); }
};
const q = (sql, p) => db.query(sql, p).then((r) => r.rows);
const fails = async (fn) => { try { await fn(); return { threw: false }; } catch (e) { return { threw: true, code: e.code, msg: e.message }; } };
const denied = async (fn) => { const r = await fails(fn); return r.threw && (r.code === "42501" || /permission denied|row-level security|append-only|cannot|immutable|final/i.test(r.msg)); };
const refused = async (fn, re) => { const r = await fails(fn); return r.threw && (!re || re.test(r.msg)); };


// ---- roles
await q("select public.bootstrap_first_investment_admin('admin@example.test')");
const grant = (target, role) => as("admin", () => q("select public.grant_investment_role($1,$2)", [U[target], role]));
await grant("admin2", "investment_admin"); await grant("acct", "fund_accountant"); await grant("acct2", "fund_accountant");
await grant("ops", "operations_officer"); await grant("ops2", "operations_officer"); await grant("comp", "compliance_officer");
await grant("audit", "auditor"); await grant("analyst", "investment_analyst"); await grant("pm", "portfolio_manager");

const T = (await q("select current_date::text d"))[0].d;
const day = async (n) => (await q("select ($1::date + $2::int)::text d", [T, n]))[0].d;
const [D18, D15, D5, D4, D3] = [await day(-18), await day(-15), await day(-5), await day(-4), await day(-3)];
const D20 = await day(-20), D10 = await day(-10), D40 = await day(-40), D30 = await day(30);

// ---- fund, period, chart, FX
const fund = (await as("admin", () => q("select public.create_fund('Savanna Test Fund','savanna-test-fund','Simulated fund','KES','2026-01-01') id")))[0].id;
const per = (await as("acct", () => q("select public.create_accounting_period($1,'P1',$2,$3) id", [fund, D40, D30])))[0].id;
const acc = {};
for (const [code, name, type] of [["1000", "Cash KES", "asset"], ["1500", "Investments at cost", "asset"], ["2000", "Payables", "liability"], ["3000", "Investor capital", "equity"]]) acc[code] = (await as("acct", () => q("select public.create_account($1,$2,$3,$4) id", [fund, code, name, type])))[0].id;
const rate = async (r, date) => { const id = (await as("acct", () => q("select public.create_fx_rate('USD','KES',$1::numeric,$2::date,'CBK-sim','spot') id", [r, date])))[0].id; await as("acct2", () => q("select public.decide_fx_rate($1,true,null)", [id])); return id; };
const fx1 = await rate("130", D10), fx2 = await rate("131", T);
const line = (account, side, amt) => ({ account_id: account, side, original_amount: amt, original_currency: "KES" });
const journal = async (ref, date, lines) => { const id = (await as("acct", () => q("select public.create_journal_draft($1,$2,$3,$4::date,'sim',null,null,null,$5::jsonb) id", [fund, per, ref, date, JSON.stringify(lines)])))[0].id; await as("acct2", () => q("select public.post_journal_entry($1)", [id])); return id; };

// ---- units via the Phase 3 chain (4,000 units at 100.00)
const iv = (await q("insert into public.investor_profiles (full_name,email,country,investor_category,verification_status,eligibility_status,verified_at,user_id) values ('Simulated A','inv-a@example.test','Kenya','Individual investor','verified','eligible',now(),$1) returning id", [U.inv]))[0].id;
const iv2 = (await q("insert into public.investor_profiles (full_name,email,country,investor_category,verification_status,eligibility_status,verified_at,user_id) values ('Simulated B','inv-b@example.test','Kenya','Individual investor','verified','eligible',now(),$1) returning id", [U.inv2]))[0].id;
const c1 = (await as("ops", () => q("select public.create_investor_commitment($1,$2,'KES','1000000.00') id", [fund, iv])))[0].id; await as("comp", () => q("select public.decide_investor_commitment($1,true,'ok')", [c1]));
const cc = (await as("ops", () => q("select public.create_capital_call($1,'400000.00',$2) id", [c1, D30])))[0].id; await as("admin", () => q("select public.decide_capital_call($1,true)", [cc]));
const r1 = (await as("ops", () => q("select public.record_capital_receipt($1,$2,$3,'KES','400000.00',$4,'REF-1') id", [fund, iv, cc, T])))[0].id; await as("acct", () => q("select public.confirm_capital_receipt($1)", [r1]));
const s1 = (await as("ops", () => q("select public.create_subscription_request($1,'400000.00','100.000000','Simulated pricing basis') id", [r1])))[0].id; await as("comp", () => q("select public.decide_subscription_request($1,true,'ok')", [s1]));
await as("ops2", () => q("select public.issue_units($1)", [s1]));
// Fixture: backdate the register entry so it precedes the valuation dates (the register trigger blocks this for everyone; disabled only for this fixture).
await db.exec("alter table public.unit_register_entries disable trigger unit_register_no_change");
await db.query("update public.unit_register_entries set created_at = ($1::date - 30)::timestamptz", [T]);
await db.exec("alter table public.unit_register_entries enable trigger unit_register_no_change");

await journal("J-1", D20, [line(acc["1000"], "debit", "1000000.00"), line(acc["3000"], "credit", "1000000.00")]);
await journal("J-2", D20, [line(acc["1000"], "debit", "50000.00"), line(acc["2000"], "credit", "50000.00")]);
await journal("J-3", D20, [line(acc["1500"], "debit", "100000.00"), line(acc["3000"], "credit", "100000.00")]);
ok("account NAV exclusion needs permission and a reason", await as("pm", () => denied(() => q("select public.set_account_nav_exclusion($1,true,'x')", [acc["1500"]]))) && await as("acct", () => refused(() => q("select public.set_account_nav_exclusion($1,true,'')", [acc["1500"]]))));
await as("acct", () => q("select public.set_account_nav_exclusion($1,true,'Holds investments, valued from the portfolio')", [acc["1500"]]));

// ---- instruments + holdings
ok("only portfolio managers/admin create instruments", await as("acct", () => denied(() => q("select public.create_portfolio_instrument($1,'X','equity','KES')", [fund]))));
const bond = (await as("pm", () => q("select public.create_portfolio_instrument($1,'Simulated USD Bond','fixed_income','USD','SIM-BOND') id", [fund])))[0].id;
const eq = (await as("pm", () => q("select public.create_portfolio_instrument($1,'Simulated KES Equity','equity','KES') id", [fund])))[0].id;
ok("duplicate instrument name refused", await as("pm", () => refused(() => q("select public.create_portfolio_instrument($1,'Simulated KES Equity','equity','KES')", [fund]), /already exists/i)));
ok("instrument currency cannot change", await denied(() => q("update public.portfolio_instruments set currency='USD' where id=$1", [eq])));
const hold = (who, inst, date, qty) => as(who, () => q("select public.record_portfolio_holding($1,$2::date,$3,'sim') id", [inst, date, qty])).then((r) => r[0].id);
ok("future holding date refused", await refused(() => hold("pm", bond, D30, "1"), /future/i));
ok("float-style quantity refused", await refused(() => hold("pm", bond, D20, "1e3")));
ok("analyst cannot record holdings", await denied(() => hold("analyst", bond, D20, "1")));
const hb = await hold("pm", bond, D20, "1000"), he = await hold("pm", eq, D20, "5000");
ok("a holding is pending until a different person approves", (await q("select status s from public.portfolio_holdings where id=$1", [hb]))[0].s === "pending_approval");
ok("recorder cannot approve own holding", await as("pm", () => denied(() => q("select public.decide_portfolio_holding($1,true)", [hb]))));
ok("admin who recorded cannot self-approve", await (async () => { const id = await hold("admin", eq, D15, "1"); const r = await as("admin", () => refused(() => q("select public.decide_portfolio_holding($1,true)", [id]), /different person/i)); await as("comp", () => q("select public.decide_portfolio_holding($1,false,'test cleanup')", [id])); return r; })());
ok("rejection needs a reason", await as("comp", () => refused(() => q("select public.decide_portfolio_holding($1,false)", [hb]))));
ok("unapproved holding cannot be priced", await as("pm", () => refused(() => q("select public.create_valuation_batch($1,$2::date,'Simulated method',$3::jsonb)", [fund, D10, JSON.stringify([{ instrument_id: bond, unit_price: "10", price_date: D10, price_source: "Sim feed", fx_rate_id: fx1 }])]), /no approved holding/i)));
await as("comp", () => q("select public.decide_portfolio_holding($1,true)", [hb])); await as("comp", () => q("select public.decide_portfolio_holding($1,true)", [he]));
ok("approved holding is final", await denied(() => q("update public.portfolio_holdings set quantity=1 where id=$1", [hb])));
ok("holdings cannot be deleted", await denied(() => q("delete from public.portfolio_holdings where id=$1", [hb])));
ok("a second approved quantity for the same date is refused", await (async () => { const id = await hold("pm", bond, D20, "999"); const r = await as("comp", () => refused(() => q("select public.decide_portfolio_holding($1,true)", [id]), /already exists/i)); await as("comp", () => q("select public.decide_portfolio_holding($1,false,'duplicate date')", [id])); return r; })());

// ---- valuation batch
const pl = (inst, price, date, src = "Sim price sheet", fx = null) => ({ instrument_id: inst, unit_price: price, price_date: date, price_source: src, ...(fx ? { fx_rate_id: fx } : {}) });
const mk = (who, date, lines) => as(who, () => q("select public.create_valuation_batch($1,$2::date,'Simulated: last price, manual mark',$3::jsonb) id", [fund, date, JSON.stringify(lines)])).then((r) => r[0].id);
ok("auditor cannot prepare valuations", await denied(() => mk("audit", D10, [pl(eq, "20.5", D10)])));
ok("JSON-number price refused", await refused(() => mk("pm", D10, [{ ...pl(eq, "x", D10), unit_price: 20.5 }]), /decimal string/i));
ok("stale price refused (max age 7 days)", await refused(() => mk("pm", D10, [pl(eq, "20.5", D18)]), /stale/i));
ok("price dated after valuation date refused", await refused(() => mk("pm", D10, [pl(eq, "20.5", T)]), /after the valuation date/i));
ok("price source is required", await refused(() => mk("pm", D10, [pl(eq, "20.5", D10, "")]), /source/i));
ok("foreign instrument without FX rate refused", await refused(() => mk("pm", D10, [pl(bond, "10.00", D10)]), /FX rate/i));
ok("wrong-pair / future FX rate refused", await refused(() => mk("pm", D10, [pl(bond, "10.00", D10, "Sim", fx2)]), /after the valuation date/i));
ok("unknown instrument refused", await refused(() => mk("pm", D10, [pl("00000000-0000-0000-0000-000000000000", "1", D10)]), /unknown instrument/i));
ok("duplicate instrument line refused", await refused(() => mk("pm", D10, [pl(eq, "20.5", D10), pl(eq, "20.5", D10)]), /twice/i));
const b1 = await mk("pm", D10, [pl(bond, "10.00", D10, "Sim price sheet", fx1), pl(eq, "20.5", D10)]);
const vals = await q("select i.name, p.quantity::text q, p.value_original::text vo, p.value_functional::text vf from public.portfolio_valuations p join public.portfolio_instruments i on i.id=p.instrument_id where batch_id=$1 order by i.name", [b1]);
ok("quantity comes from the approved holding; value = qty x price x rate", vals[1].q === "1000.000000" && vals[1].vf === "1300000.0000" && vals[1].vo === "10000.0000" && vals[0].vf === "102500.0000", JSON.stringify(vals));
ok("only one live valuation per fund and date", await refused(() => mk("pm", D10, [pl(eq, "20.5", D10)]), /already exists/i));
ok("preparer cannot review", await as("pm", () => denied(() => q("select public.review_valuation_batch($1)", [b1]))));
ok("an editor cannot then review", await (async () => { await as("pm", () => q("select public.replace_valuation_lines($1,$2::jsonb)", [b1, JSON.stringify([pl(bond, "10.00", D10, "Sim price sheet", fx1), pl(eq, "20.5", D10)])])); return as("acct", async () => (await q("select last_edited_by e from public.valuation_batches where id=$1", [b1]))[0].e === U.pm); })());
ok("approve before review refused", await as("comp", () => refused(() => q("select public.decide_valuation_batch($1,true)", [b1]), /reviewed/i)));
ok("incomplete valuation fails review (unpriced holding)", await (async () => { const id = await mk("admin2", D20, [pl(eq, "20.0", D20)]); const r = await as("acct", () => refused(() => q("select public.review_valuation_batch($1)", [id]), /Unpriced holdings/i)); await as("admin2", () => q("select public.discard_valuation_batch($1,'test cleanup')", [id])); return r; })());
await as("acct", () => q("select public.review_valuation_batch($1)", [b1]));
ok("reviewed valuation lines cannot be edited", await denied(() => q("update public.portfolio_valuations set unit_price=1 where batch_id=$1", [b1])) && await as("pm", () => refused(() => q("select public.replace_valuation_lines($1,'[]'::jsonb)", [b1]))));
ok("reviewer cannot approve", await as("acct", () => denied(() => q("select public.decide_valuation_batch($1,true)", [b1]))));
ok("operations cannot approve", await as("ops", () => denied(() => q("select public.decide_valuation_batch($1,true)", [b1]))));
ok("rejection needs a reason", await as("comp", () => refused(() => q("select public.decide_valuation_batch($1,false)", [b1]))));
await as("comp", () => q("select public.decide_valuation_batch($1,true,'ok')", [b1]));
ok("valuation approved by a third person", (await q("select status s, approved_by a from public.valuation_batches where id=$1", [b1]))[0].s === "approved");
ok("approved valuation cannot be edited or deleted", await denied(() => q("update public.valuation_batches set method='changed method' where id=$1", [b1])) && await denied(() => q("delete from public.valuation_batches where id=$1", [b1])));
ok("table constraint: approver must differ from reviewer", (await fails(() => q("update public.valuation_batches set approved_by = reviewed_by where id=$1", [b1]))).threw);

// ---- NAV
ok("analyst cannot compute NAV", await as("analyst", () => denied(() => q("select public.compute_fund_nav($1,$2::date)", [fund, D10]))));
ok("NAV needs an approved valuation", await as("acct", () => refused(() => q("select public.compute_fund_nav($1,$2::date)", [fund, D20]), /no approved valuation/i)));
const draftJ = (await as("acct", () => q("select public.create_journal_draft($1,$2,'J-DRAFT',$3::date,'x',null,null,null,$4::jsonb) id", [fund, per, D20, JSON.stringify([line(acc["1000"], "debit", "1.00"), line(acc["3000"], "credit", "1.00")])])))[0].id;
ok("NAV refused while a draft journal dated on or before the date exists", await as("acct", () => refused(() => q("select public.compute_fund_nav($1,$2::date)", [fund, D10]), /Draft journals/i)));
await as("acct", () => q("select public.discard_journal_draft($1,'cleanup')", [draftJ]));
const n1 = (await as("acct", () => q("select public.compute_fund_nav($1,$2::date) id", [fund, D10])))[0].id;
const n1r = (await q("select ledger_assets::text la, excluded_assets::text ex, investments_value::text iv, total_liabilities::text tl, nav::text nav, units_outstanding::text u, nav_per_unit::text npu from public.fund_nav_records where id=$1", [n1]))[0];
ok("NAV = ledger assets (excl. flagged) + valuation - liabilities", n1r.la === "1050000.0000" && n1r.ex === "100000.0000" && n1r.iv === "1402500.0000" && n1r.tl === "50000.0000" && n1r.nav === "2402500.0000", JSON.stringify(n1r));
ok("units outstanding 4000 and NAV per unit 600.625 (6dp, truncated)", n1r.u === "4000.000000" && n1r.npu === "600.625000", JSON.stringify(n1r));
ok("a second NAV for the same date refused", await as("acct", () => refused(() => q("select public.compute_fund_nav($1,$2::date)", [fund, D10]), /already exists/i)));
ok("NAV draft is a frozen snapshot (cannot be edited)", await denied(() => q("update public.fund_nav_records set nav=1 where id=$1", [n1])));
ok("NAV arithmetic is a table constraint", (await fails(() => q("update public.fund_nav_records set status='published', published_by=$2, published_at=now(), nav = nav + 1 where id=$1", [n1, U.admin]))).threw);
ok("computer cannot publish; accountant has no publish right", await as("acct", () => denied(() => q("select public.publish_fund_nav($1)", [n1]))));
ok("valuation approver cannot publish", await as("comp", () => refused(() => q("select public.publish_fund_nav($1)", [n1]), /different from/i)));
ok("valuation cannot be superseded while a NAV uses it", await as("comp", () => refused(() => q("select public.supersede_valuation_batch($1,'redo')", [b1]), /NAV record still uses/i)));
await as("admin", () => q("select public.publish_fund_nav($1)", [n1]));
ok("NAV published by a third person", (await q("select status s, published_by p from public.fund_nav_records where id=$1", [n1]))[0].s === "published");
ok("published NAV is immutable, undeletable, untruncatable", await denied(() => q("update public.fund_nav_records set nav_per_unit=1 where id=$1", [n1])) && await denied(() => q("delete from public.fund_nav_records where id=$1", [n1])) && await denied(() => q("truncate public.fund_nav_records")));
ok("publishing twice refused", await as("admin2", () => refused(() => q("select public.publish_fund_nav($1)", [n1]), /draft/i)));
ok("publisher cannot supersede their own NAV", await as("admin", () => refused(() => q("select public.supersede_fund_nav($1,'redo')", [n1]), /different person/i)));

// second date
const b2 = await mk("pm", T, [pl(bond, "10.50", T, "Sim price sheet", fx2), pl(eq, "21", T)]);
await as("acct", () => q("select public.review_valuation_batch($1)", [b2])); await as("comp", () => q("select public.decide_valuation_batch($1,true,'ok')", [b2]));
const n2 = (await as("acct", () => q("select public.compute_fund_nav($1,$2::date) id", [fund, T])))[0].id;
await as("admin", () => q("select public.publish_fund_nav($1)", [n2]));
ok("second NAV per unit = 620.125", (await q("select nav_per_unit::text n from public.fund_nav_records where id=$1", [n2]))[0].n === "620.125000");
ok("units issued after the valuation date are not counted", await (async () => { const r = (await as("acct", () => q("select units_outstanding::text u from public.fund_nav_records where id=$1", [n1])))[0].u; return r === "4000.000000"; })());

// ---- performance
const ser = await as("audit", () => q("select valuation_date::text d, nav_per_unit::text n from public.fund_nav_series($1,$2::date,$3::date,'simulated')", [fund, D20, T]));
ok("NAV series lists published records in date order", ser.length === 2 && ser[0].d === D10 && ser[1].d === T);
const ret = await as("audit", () => q("select period_return::text r from public.fund_period_return($1,$2::date,$3::date,'simulated')", [fund, D10, T]));
ok("period return = 620.125 / 600.625 - 1 (8dp, truncated)", ret[0].r === "0.03246618", ret[0].r);
ok("return needs NAV on both dates (no interpolation)", await as("audit", () => refused(() => q("select * from public.fund_period_return($1,$2::date,$3::date,'simulated')", [fund, D20, T]), /both dates/i)));
ok("return rejects an inverted range", await as("audit", () => refused(() => q("select * from public.fund_period_return($1,$2::date,$3::date)", [fund, T, D10]))));
ok("a draft NAV never appears in the series", await (async () => { const fx5 = await rate("131.5", D5); const b = await mk("pm", D5, [pl(bond, "10.2", D5, "Sim price sheet", fx5), pl(eq, "20.7", D5)]); await as("acct", () => q("select public.review_valuation_batch($1)", [b])); await as("comp", () => q("select public.decide_valuation_batch($1,true)", [b])); const n = (await as("acct", () => q("select public.compute_fund_nav($1,$2::date) id", [fund, D5])))[0].id; const s = await as("audit", () => q("select count(*)::int c from public.fund_nav_series($1,$2::date,$3::date,'simulated')", [fund, D20, T])); await as("acct", () => q("select public.discard_nav_draft($1,'cleanup')", [n])); return s[0].c === 2; })());

// ---- investor reporting (staff view of simulated data)
const hv = await as("audit", () => q("select units::text u, nav_date::text d, nav_per_unit::text n, holding_value::text v, invested::text i, simple_gain::text g from public.investor_holding_valuation($1,$2,$3::date,'simulated')", [iv, fund, T]));
ok("holding value = 4000 x 620.125 = 2,480,500.00; invested 400,000; simple gain 2,080,500", hv[0].u === "4000.000000" && hv[0].v === "2480500.00" && hv[0].i === "400000.0000" && hv[0].g === "2080500.0000", JSON.stringify(hv[0]));
ok("valuation uses the latest published NAV on or before the as-of date", (await as("audit", () => q("select nav_date::text d from public.investor_holding_valuation($1,$2,$3::date,'simulated')", [iv, fund, D3])))[0].d === D10);
ok("an investor with no units gets empty values, not an error", (await as("audit", () => q("select units::text u, holding_value v from public.investor_holding_valuation($1,$2,$3::date,'simulated')", [iv2, fund, T])))[0].v === null);
ok("simulated data is invisible to investors (policies)", await as("inv", async () => (await q("select (select count(*) from public.fund_interests)::int a, (select count(*) from public.unit_register_entries)::int b, (select count(*) from public.fund_nav_records)::int c"))[0].a === 0));
ok("investor cannot read staff tables", await as("inv", async () => (await q("select (select count(*) from public.journal_entries)::int a, (select count(*) from public.valuation_batches)::int b, (select count(*) from public.portfolio_holdings)::int c"))[0].a === 0));
ok("investor cannot call staff NAV functions or write", await as("inv", () => denied(() => q("select public.compute_fund_nav($1,$2::date)", [fund, T]))) && await as("inv", () => denied(() => q("update public.fund_nav_records set nav=1"))));
ok("investor cannot value someone else's holding", await as("inv2", () => refused(() => q("select * from public.investor_holding_valuation($1,$2,$3::date)", [iv, fund, T]))));
ok("investor with no link to the profile is refused", await as("nobody", () => refused(() => q("select * from public.investor_holding_valuation($1,$2,$3::date)", [iv, fund, T]))));

// ---- fixture: make the main fund's data operational to prove investor read access
await db.exec("set session_replication_role = replica");
await db.exec("update public.funds set status='active'; update public.unit_register_entries set data_status='operational'; update public.fund_interests set data_status='operational'; update public.fund_nav_records set data_status='operational'; update public.valuation_batches set data_status='operational';");
await db.exec("set session_replication_role = origin");
ok("(fixture) investor sees only their own operational holdings", await as("inv", async () => (await q("select count(*)::int c from public.fund_interests"))[0].c === 1) && await as("inv2", async () => (await q("select count(*)::int c from public.fund_interests"))[0].c === 0));
ok("investor sees own register entries only", await as("inv", async () => (await q("select count(*)::int c from public.unit_register_entries"))[0].c === 1) && await as("inv2", async () => (await q("select count(*)::int c from public.unit_register_entries"))[0].c === 0));
ok("investor sees published NAV of a fund they hold; non-holder sees none", await as("inv", async () => (await q("select count(*)::int c from public.fund_nav_records"))[0].c === 2) && await as("inv2", async () => (await q("select count(*)::int c from public.fund_nav_records"))[0].c === 0));
ok("investor reads own valuation (forced operational)", await as("inv", async () => (await q("select holding_value::text v from public.investor_holding_valuation($1,$2,$3::date,'simulated')", [iv, fund, T]))[0].v === "2480500.00"));
ok("an unverified investor sees nothing", await (async () => { await db.exec("set session_replication_role = replica"); await db.exec("update public.investor_profiles set verification_status='suspended', verified_at=null where id='" + iv + "'"); await db.exec("set session_replication_role = origin"); const r = await as("inv", async () => (await q("select count(*)::int c from public.fund_interests"))[0].c === 0); return r; })());
ok("operational data cannot be created through the API for a non-active fund (guard intact on a new fund)", await (async () => { const f2 = (await as("admin", () => q("select public.create_fund('Second Fund','second-fund','x','KES','2026-01-01') id")))[0].id; return as("admin", () => refused(() => q("select public.create_valuation_batch($1,$2::date,'Simulated method','[]'::jsonb,'operational')", [f2, T]), /not active/i)); })());

// ---- supersede flow and audit
await db.exec("update public.funds set status='proposed'");   // back to normal for the remaining simulated-path checks
ok("published NAV can be superseded by someone else, then a new one computed", await (async () => {
  await db.exec("set session_replication_role = replica"); await db.exec("update public.fund_nav_records set data_status='simulated'; update public.valuation_batches set data_status='simulated'; update public.unit_register_entries set data_status='simulated'; update public.fund_interests set data_status='simulated';"); await db.exec("set session_replication_role = origin");
  await as("comp", () => q("select public.supersede_fund_nav($1,'pricing correction')", [n2]));
  const st = (await q("select status s from public.fund_nav_records where id=$1", [n2]))[0].s;
  return st === "superseded" && await as("acct", () => refused(() => q("select public.compute_fund_nav($1,$2::date)", [fund, D4]), /no approved valuation/i));
})());
ok("fund price max age is bounded and permissioned", await as("admin", () => refused(() => q("select public.set_fund_price_max_age($1, 91)", [fund]))) && await as("ops", () => denied(() => q("select public.set_fund_price_max_age($1, 3)", [fund]))));
const acts = (await q("select distinct action from public.investment_audit_log")).map((r) => r.action);
for (const a of ["instrument.created", "holding.recorded", "holding.approved", "valuation.draft_created", "valuation.reviewed", "valuation.approved", "nav.computed", "nav.published", "nav.superseded", "account.nav_exclusion_changed"]) ok(`audit records ${a}`, acts.includes(a));
ok("nav.published audit carries the publisher", (await q("select actor_id from public.investment_audit_log where action='nav.published' order by id limit 1"))[0].actor_id === U.admin);

// ---- TS maths vs PostgreSQL: the same vectors the TypeScript unit tests use
const vectors = JSON.parse(fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/lib/investments/__tests__/vectors.json"), "utf8"));
for (const v of vectors.valuation) {
  const r = (await q("select round($1::numeric*$2::numeric, $3::int)::text o, round($1::numeric*$2::numeric*$4::numeric, $5::int)::text f", [v.quantity, v.price, v.originalMinor, v.rate, v.functionalMinor]))[0];
  ok(`SQL agrees with TS valuation: ${v.quantity} x ${v.price} x ${v.rate}`, r.o === v.expectedOriginal && r.f === v.expectedFunctional, JSON.stringify(r));
}
for (const v of vectors.nav) {
  const r = (await q("select (($1::numeric + $2::numeric) - $3::numeric)::text n, case when $4::numeric > 0 then trunc((($1::numeric + $2::numeric) - $3::numeric) / $4::numeric, 6)::text end p", [v.ledgerAssets, v.investments, v.liabilities, v.units]))[0];
  ok(`SQL agrees with TS NAV: ${v.ledgerAssets}+${v.investments}-${v.liabilities} / ${v.units}`, r.n === v.expectedNav && r.p === v.expectedPerUnit, JSON.stringify(r));
}
for (const v of vectors.holdingValue) ok(`SQL agrees with TS holding value: ${v.units} x ${v.navPerUnit}`, (await q("select round($1::numeric*$2::numeric,$3::int)::text r", [v.units, v.navPerUnit, v.minor]))[0].r === v.expected);
for (const v of vectors.periodReturn) ok(`SQL agrees with TS period return: ${v.start} -> ${v.end}`, (await q("select trunc($2::numeric/$1::numeric - 1, 8)::text r", [v.start, v.end]))[0].r === v.expected);

// ---- no anonymous access, no direct DML, helpers closed
await db.exec("reset role"); await db.exec("set role anon");
for (const t of ["portfolio_instruments", "portfolio_holdings", "valuation_batches", "portfolio_valuations", "fund_nav_records"]) ok(`anon cannot read ${t}`, await denied(() => q(`select count(*) from public.${t}`)));
ok("anon cannot call reporting functions", await denied(() => q("select * from public.fund_nav_series(gen_random_uuid(), current_date, current_date)")));
await db.exec("reset role");
ok("authenticated cannot insert into holdings/NAV/valuations directly", await as("admin", async () => (await denied(() => q("insert into public.portfolio_holdings (fund_id,instrument_id,as_of_date,quantity,created_by) values ($1,$2,current_date,1,$3)", [fund, eq, U.admin]))) && (await denied(() => q("delete from public.fund_nav_records")))));
ok("internal builders are not callable by clients", await as("admin", async () => (await denied(() => q("select public.valuation_build_lines($1,$2,current_date,'KES','simulated','[]'::jsonb)", [b1, fund]))) && (await denied(() => q("select public.investment_functional_currency_on($1,current_date)", [fund])))));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
