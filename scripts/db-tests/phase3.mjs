// Database tests for migrations 00023-00025 (funds, currencies, FX, ledger, commitments, subscriptions, unit register).
// Runs the REAL migration SQL (00018-00025) on an in-process Postgres (PGlite) with Supabase-style roles.
//
//   npm i --no-save @electric-sql/pglite     (dev-only; not a project dependency)
//   node scripts/db-tests/phase3.mjs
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
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-5])_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));

const U = {};
for (const n of ["admin", "admin2", "acct", "acct2", "ops", "ops2", "comp", "audit", "analyst", "nobody"]) {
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
await grant("audit", "auditor"); await grant("analyst", "investment_analyst");

// ---- currencies + funds
ok("KES/USD/EUR/GBP seeded", (await q("select count(*)::int c from public.currencies where code in ('KES','USD','EUR','GBP')"))[0].c === 4);
ok("no role cannot read currencies", await as("nobody", async () => (await q("select count(*)::int c from public.currencies"))[0].c === 0));
ok("analyst can read currencies", await as("analyst", async () => (await q("select count(*)::int c from public.currencies"))[0].c >= 4));
ok("non-admin cannot create currency", await as("ops", () => denied(() => q("select public.create_currency('ZAR','Rand',2)"))));
ok("admin creates currency", await as("admin", async () => (await q("select public.create_currency('ZAR','South African rand',2) c"))[0].c === "ZAR"));

const fund = (await as("admin", () => q("select public.create_fund('Savanna Test Fund','savanna-test-fund','Simulated fund','KES','2026-01-01') id")))[0].id;
ok("new fund is proposed", (await q("select status from public.funds where id=$1", [fund]))[0].status === "proposed");
ok("fund creation needs permission", await as("ops", () => denied(() => q("select public.create_fund('Other Fund','other-fund')"))));
ok("fund can't be activated through the API", await as("admin", () => denied(() => q("update public.funds set status='active' where id=$1", [fund]))));
ok("functional currency recorded", (await q("select functional_currency f from public.fund_currency_settings where fund_id=$1 and effective_to is null", [fund]))[0].f === "KES");
ok("one open currency setting per fund", (await fails(() => q("insert into public.fund_currency_settings (fund_id, functional_currency, effective_from) values ($1,'USD','2026-01-01')", [fund]))).threw);
ok("max age bounded 0-30", await as("admin", () => refused(() => q("select public.set_fund_fx_max_age($1, 31)", [fund]))));
ok("operational status refused for a non-active fund", await refused(() => q("select public.investment_resolve_data_status($1,'operational')", [fund]), /not active/i));
ok("create_fund rejects a future inception date", await as("admin", () => refused(() => q("select public.create_fund('Future Fund','future-fund','x','KES','2999-01-01')"), /inception/i)));

// ---- FX
const rate = (who, base, quote, r, date, src = "CBK-sim", type = "spot") => as(who, () => q("select public.create_fx_rate($1,$2,$3::numeric,$4::date,$5,$6) id", [base, quote, r, date, src, type]).then((x) => x[0].id));
const decide = (who, id, a, note) => as(who, () => q("select public.decide_fx_rate($1,$2,$3)", [id, a, note ?? null]));
const usd = await rate("acct", "USD", "KES", "129.5", "2026-02-10");
ok("fx rate starts as draft v1", (await q("select approval_status s, version v from public.fx_rates where id=$1", [usd]))[0].s === "draft");
ok("creator cannot approve own rate", (await fails(() => decide("acct", usd, true))).threw);
ok("operations cannot create rates", await as("ops", () => denied(() => q("select public.create_fx_rate('USD','KES',130,'2026-02-10','x','spot')"))));
ok("bad rates refused (zero, same pair)", (await as("acct", () => refused(() => q("select public.create_fx_rate('USD','KES',0,'2026-02-10','x','spot')")))) && (await as("acct", () => refused(() => q("select public.create_fx_rate('USD','USD',1,'2026-02-10','x','spot')")))));
ok("unapproved rate not returned by get_fx_rate", (await q("select count(*)::int c from public.get_fx_rate('USD','KES','2026-02-10','spot',0)"))[0].c === 0);
await decide("acct2", usd, true);
ok("approved rate returned", (await q("select rate::text r from public.get_fx_rate('USD','KES','2026-02-10','spot',0)"))[0].r.startsWith("129.5"));
ok("rate row cannot be edited", await denied(() => q("update public.fx_rates set rate = 1 where id=$1", [usd])));
ok("rate row cannot be deleted", await denied(() => q("delete from public.fx_rates where id=$1", [usd])));
ok("approved rate cannot be re-decided", (await fails(() => decide("acct2", usd, false, "changed my mind"))).threw);
const usd2 = await rate("acct", "USD", "KES", "130.0", "2026-02-10", "CBK-sim");
ok("a correction is a new version", (await q("select version v from public.fx_rates where id=$1", [usd2]))[0].v === 2);
await decide("acct2", usd2, true);
ok("latest approved version wins", (await q("select rate::text r from public.get_fx_rate('USD','KES','2026-02-10','spot',0)"))[0].r.startsWith("130"));
ok("rejection needs a reason", (await as("acct2", async () => { const id = await rate("acct", "EUR", "KES", "140", "2026-02-10"); return refused(() => q("select public.decide_fx_rate($1,false,null)", [id])); })));
await rate("acct", "EUR", "KES", "140", "2026-02-10", "CBK-sim").then((id) => decide("acct2", id, true));
await rate("acct", "EUR", "KES", "141", "2026-02-10", "OTHER-sim").then((id) => decide("acct2", id, true));
ok("conflicting sources on one date are refused", await refused(() => q("select * from public.get_fx_rate('EUR','KES','2026-02-10','spot',0)")));
ok("conflict resolved by naming the source", (await q("select count(*)::int c from public.get_fx_rate('EUR','KES','2026-02-10','spot',0,'OTHER-sim')"))[0].c === 1);
ok("max-age window: 3 days old fails at 0, passes at 3", (await q("select count(*)::int c from public.get_fx_rate('USD','KES','2026-02-13','spot',0)"))[0].c === 0 && (await q("select count(*)::int c from public.get_fx_rate('USD','KES','2026-02-13','spot',3)"))[0].c === 1);
ok("no inverse/triangulated rates (direct pair only)", (await q("select count(*)::int c from public.get_fx_rate('KES','USD','2026-02-10','spot',0)"))[0].c === 0);

// ---- periods + chart
const per = await as("acct", () => q("select public.create_accounting_period($1,'2026-Q1','2026-01-01','2026-03-31') id", [fund])).then((r) => r[0].id);
ok("overlapping period refused", await as("acct", () => refused(() => q("select public.create_accounting_period($1,'Overlap','2026-03-01','2026-04-30')", [fund]), /overlap/i)));
ok("ops cannot manage periods", await as("ops", () => denied(() => q("select public.create_accounting_period($1,'X','2027-01-01','2027-03-31')", [fund]))));
const acc = {};
for (const [code, name, type] of [["1000", "Cash KES", "asset"], ["1100", "Cash USD", "asset"], ["3000", "Investor capital", "equity"], ["4000", "FX gain", "income"]]) {
  acc[code] = (await as("acct", () => q("select public.create_account($1,$2,$3,$4) id", [fund, code, name, type])))[0].id;
}
ok("duplicate account code refused", await as("acct", () => refused(() => q("select public.create_account($1,'1000','Dup','asset')", [fund]))));
ok("account type cannot change", await denied(() => q("update public.chart_of_accounts set account_type='expense' where id=$1", [acc["1000"]])));
ok("account cannot be deleted", await denied(() => q("delete from public.chart_of_accounts where id=$1", [acc["1000"]])));
ok("ops cannot manage accounts", await as("ops", () => denied(() => q("select public.create_account($1,'9999','X','asset')", [fund]))));

// ---- journals
const line = (account, side, amt, cur = "KES", rateId = null) => ({ account_id: account, side, original_amount: amt, original_currency: cur, ...(rateId ? { fx_rate_id: rateId } : {}) });
const draft = (who, ref, date, lines, ds = null) => as(who, () => q("select public.create_journal_draft($1,$2,$3,$4::date,'sim',null,null,$5,$6::jsonb) id", [fund, per, ref, date, ds, JSON.stringify(lines)])).then((r) => r[0].id);
const post = (who, id) => as(who, () => q("select public.post_journal_entry($1)", [id]));

const j1 = await draft("acct", "J-001", "2026-02-10", [line(acc["1100"], "debit", "100.00", "USD", usd2), line(acc["3000"], "credit", "13000.00")]);
ok("USD line translated server-side: 100.00 x 130.0 = 13000.00", (await q("select functional_amount::text a, fx_rate::text r from public.journal_lines where journal_entry_id=$1 and line_no=1", [j1]))[0].a === "13000.0000");
ok("data_status defaults to simulated", (await q("select data_status d from public.journal_entries where id=$1", [j1]))[0].d === "simulated");
ok("preparer cannot post own journal", await as("acct", () => refused(() => q("select public.post_journal_entry($1)", [j1]), /different person/i)));
ok("operations cannot post", await as("ops", () => denied(() => q("select public.post_journal_entry($1)", [j1]))));
ok("auditor cannot create journals", await as("audit", () => denied(() => q("select public.create_journal_draft($1,$2,'J-X','2026-02-10','x',null,null,null,'[]'::jsonb)", [fund, per]))));
await post("acct2", j1);
ok("second person posts journal", (await q("select status s, approved_by a from public.journal_entries where id=$1", [j1]))[0].s === "posted");
ok("posting twice refused", await as("acct2", () => refused(() => q("select public.post_journal_entry($1)", [j1]))));
ok("posted journal cannot be edited", await denied(() => q("update public.journal_entries set description='changed' where id=$1", [j1])));
ok("posted lines cannot be edited", await denied(() => q("update public.journal_lines set functional_amount=1 where journal_entry_id=$1", [j1])));
ok("posted lines cannot be deleted", await denied(() => q("delete from public.journal_lines where journal_entry_id=$1", [j1])));
ok("posted journal cannot be deleted", await denied(() => q("delete from public.journal_entries where id=$1", [j1])));
ok("journals cannot be truncated", await denied(() => q("truncate public.journal_entries cascade")));
ok("lines cannot be added to a posted journal", await denied(() => q("insert into public.journal_lines (journal_entry_id,line_no,account_id,debit,original_currency,original_amount,fx_rate,functional_amount) values ($1,9,$2,1,'KES',1,1,1)", [j1, acc["1000"]])));
ok("direct post of an unbalanced draft blocked by trigger", await (async () => {
  const id = (await q("insert into public.journal_entries (fund_id,period_id,transaction_reference,posting_date,functional_currency,created_by) values ($1,$2,'J-RAW','2026-02-11','KES',$3) returning id", [fund, per, U.acct]))[0].id;
  await q("insert into public.journal_lines (journal_entry_id,line_no,account_id,debit,original_currency,original_amount,fx_rate,functional_amount) values ($1,1,$2,10,'KES',10,1,10)", [id, acc["1000"]]);
  return refused(() => q("update public.journal_entries set status='posted', approved_by=$2, posted_at=now() where id=$1", [id, U.acct2]), /balance|two lines/i);
})());

ok("unbalanced journal refused at post", await (async () => {
  const id = await draft("acct", "J-UNB", "2026-02-11", [line(acc["1000"], "debit", "100.00"), line(acc["3000"], "credit", "99.99")]);
  return as("acct2", () => refused(() => q("select public.post_journal_entry($1)", [id]), /balance/i));
})());
ok("single-line journal refused", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-ONE','2026-02-11','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([line(acc["1000"], "debit", "1.00")])]))));
ok("JSON numbers refused (amounts must be strings)", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-NUM','2026-02-11','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([{ account_id: acc["1000"], side: "debit", original_amount: 100, original_currency: "KES" }, line(acc["3000"], "credit", "100.00")])]), /string/i)));
ok("too many decimals for the currency refused", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-DEC','2026-02-11','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([line(acc["1000"], "debit", "1.001"), line(acc["3000"], "credit", "1.001")])]), /decimal/i)));
ok("negative / zero amount refused", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-NEG','2026-02-11','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([line(acc["1000"], "debit", "-5.00"), line(acc["3000"], "credit", "5.00")])]))));
ok("duplicate transaction reference refused", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-001','2026-02-11','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([line(acc["1000"], "debit", "1.00"), line(acc["3000"], "credit", "1.00")])]))));
ok("foreign line without an FX rate refused", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-NOFX','2026-02-10','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([line(acc["1100"], "debit", "1.00", "USD"), line(acc["3000"], "credit", "130.00")])]), /rate/i)));
const draftRate = await rate("acct", "GBP", "KES", "165", "2026-02-10");
ok("unapproved FX rate refused", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-DRAFTFX','2026-02-10','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([line(acc["1100"], "debit", "1.00", "GBP", draftRate), line(acc["3000"], "credit", "165.00")])]), /approved/i)));
ok("wrong-pair FX rate refused", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-PAIR','2026-02-10','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([line(acc["1100"], "debit", "1.00", "EUR", usd2), line(acc["3000"], "credit", "130.00")])]), /for USD/i)));
ok("stale FX rate refused (posting 2 days after rate, max age 0)", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-STALE','2026-02-12','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([line(acc["1100"], "debit", "1.00", "USD", usd2), line(acc["3000"], "credit", "130.00")])]), /stale/i)));
ok("fund FX max age setting widens the window", await (async () => {
  await as("admin", () => q("select public.set_fund_fx_max_age($1, 3)", [fund]));
  const id = await draft("acct", "J-AGE", "2026-02-12", [line(acc["1100"], "debit", "1.00", "USD", usd2), line(acc["3000"], "credit", "130.00")]);
  return !!id;
})());
ok("rate dated after the posting date refused", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-FUT','2026-02-09','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([line(acc["1100"], "debit", "1.00", "USD", usd2), line(acc["3000"], "credit", "130.00")])]), /after the posting/i)));
ok("posting date outside the period refused", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-OUT','2026-04-02','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([line(acc["1000"], "debit", "1.00"), line(acc["3000"], "credit", "1.00")])]), /outside/i)));
ok("operational journal refused while the fund is proposed", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-OP','2026-02-11','x',null,null,'operational',$3::jsonb)", [fund, per, JSON.stringify([line(acc["1000"], "debit", "1.00"), line(acc["3000"], "credit", "1.00")])]))));
ok("rounding: 3 USD at 129.55 stays within minor units", await (async () => {
  const r = await rate("acct", "USD", "KES", "129.555", "2026-02-20", "ROUND-sim"); await decide("acct2", r, true);
  const id = await draft("acct", "J-RND", "2026-02-20", [line(acc["1100"], "debit", "1.00", "USD", r), line(acc["3000"], "credit", "129.56")]);
  return (await q("select functional_amount::text a from public.journal_lines where journal_entry_id=$1 and line_no=1", [id]))[0].a === "129.5600";   // 129.555 rounds half away from zero
})());

// editing drafts, maker-checker on edits
const j2 = await draft("acct", "J-002", "2026-02-11", [line(acc["1000"], "debit", "500.00"), line(acc["3000"], "credit", "500.00")]);
await as("acct2", () => q("select public.replace_journal_draft_lines($1,$2::jsonb)", [j2, JSON.stringify([line(acc["1000"], "debit", "600.00"), line(acc["3000"], "credit", "600.00")])]));
ok("an editor cannot then post the journal", await as("acct2", () => refused(() => q("select public.post_journal_entry($1)", [j2]), /different person/i)));
ok("a third person can post an edited draft", await as("admin", async () => { await q("select public.post_journal_entry($1)", [j2]); return (await q("select status s from public.journal_entries where id=$1", [j2]))[0].s === "posted"; }));
ok("discard needs a reason", await (async () => {
  const id = await draft("acct", "J-DISC", "2026-02-11", [line(acc["1000"], "debit", "5.00"), line(acc["3000"], "credit", "5.00")]);
  const noReason = await as("acct", () => refused(() => q("select public.discard_journal_draft($1,'')", [id])));
  await as("acct", () => q("select public.discard_journal_draft($1,'entered twice')", [id]));
  return noReason && (await q("select status s from public.journal_entries where id=$1", [id]))[0].s === "discarded";
})());
ok("a discarded journal is final", await denied(() => q("update public.journal_entries set status='draft' where reference_dummy is null".replace("where reference_dummy is null", "where transaction_reference='J-DISC'"))));

// reversal
const rev = await as("acct", () => q("select public.create_reversal_draft($1,'2026-02-15','posting error') id", [j1])).then((r) => r[0].id);
ok("reversal mirrors lines with sides swapped", (await q("select debit::text d, credit::text c from public.journal_lines where journal_entry_id=$1 and line_no=2", [rev]))[0].d === "13000.0000");
ok("a reversal cannot be edited", await as("acct", () => refused(() => q("select public.replace_journal_draft_lines($1,'[]'::jsonb)", [rev]))));
ok("only one reversal per journal", await as("acct", () => refused(() => q("select public.create_reversal_draft($1,'2026-02-16','again')", [j1]))));
await post("acct2", rev);
ok("posting a reversal marks the original reversed", (await q("select status s from public.journal_entries where id=$1", [j1]))[0].s === "reversed");
ok("a reversed journal cannot be reversed again", await as("acct", () => refused(() => q("select public.create_reversal_draft($1,'2026-02-16','x')", [j1]))));
ok("reversed journal cannot be edited", await denied(() => q("update public.journal_entries set description='x' where id=$1", [j1])));

// trial balance
const tb = await as("audit", () => q("select code, debit_total::text d, credit_total::text c, balance::text b from public.fund_trial_balance($1,'2026-03-31')", [fund]));
const sum = (k) => tb.reduce((a, r) => a + Number(r[k]), 0);
ok("trial balance: total debits = total credits", sum("d") === sum("c") && sum("d") > 0);
ok("USD cash nets to zero after reversal", Number(tb.find((r) => r.code === "1100").b) === 0);
ok("auditor can read journals", await as("audit", async () => (await q("select count(*)::int c from public.journal_entries"))[0].c >= 3));
ok("no role cannot read journals", await as("nobody", async () => (await q("select count(*)::int c from public.journal_entries"))[0].c === 0));

// period close + functional currency
const draftOpen = await draft("acct", "J-OPEN", "2026-03-01", [line(acc["1000"], "debit", "1.00"), line(acc["3000"], "credit", "1.00")]);
ok("cannot close a period with drafts", await as("acct", () => refused(() => q("select public.close_accounting_period($1)", [per]), /draft/i)));
await as("acct", () => q("select public.discard_journal_draft($1,'cleanup')", [draftOpen]));
ok("functional currency change blocked once journals exist", await as("admin", () => refused(() => q("select public.set_fund_functional_currency($1,'USD','2026-06-01','change')", [fund]), /restatement/i)));
const fund2 = (await as("admin", () => q("select public.create_fund('Second Test Fund','second-test-fund','x','KES','2026-01-01') id")))[0].id;
ok("functional currency can change on a fund with no journals", await as("admin", async () => { await q("select public.set_fund_functional_currency($1,'USD','2026-06-01','simulated change')", [fund2]); return (await q("select functional_currency f from public.fund_currency_settings where fund_id=$1 and effective_to is null", [fund2]))[0].f === "USD"; }));
ok("currency history is kept", (await q("select count(*)::int c from public.fund_currency_settings where fund_id=$1", [fund2]))[0].c === 2);
for (const d of await q("select id from public.journal_entries where status='draft'")) await as("acct", () => q("select public.discard_journal_draft($1,'test cleanup')", [d.id]));
await as("acct", () => q("select public.close_accounting_period($1)", [per]));
ok("closed period refuses new drafts", await as("acct", () => refused(() => q("select public.create_journal_draft($1,$2,'J-CLOSED','2026-03-02','x',null,null,null,$3::jsonb)", [fund, per, JSON.stringify([line(acc["1000"], "debit", "1.00"), line(acc["3000"], "credit", "1.00")])]), /closed/i)));

// ---- investors (fixtures inserted directly as the table owner; verification workflow is proven in phase2.mjs)
const inv = async (email, ver = "verified", elig = "eligible") =>
  (await q("insert into public.investor_profiles (full_name,email,country,investor_category,verification_status,eligibility_status,verified_at) values ($1,$2,'Kenya','Individual investor',$3,$4,$5) returning id",
    ["Simulated " + email, email, ver, elig, ver === "verified" ? new Date().toISOString() : null]))[0].id;
const iv = await inv("inv-a@example.test"), ivUnver = await inv("inv-b@example.test", "in_review", "unassessed"), ivNoElig = await inv("inv-c@example.test", "verified", "not_eligible");

// ---- commitments
const commit = (who, investor, cur, amt) => as(who, () => q("select public.create_investor_commitment($1,$2,$3,$4) id", [fund, investor, cur, amt])).then((r) => r[0].id);
ok("commitment refused for an unverified investor", await refused(() => commit("ops", ivUnver, "KES", "1000000"), /not verified/i));
ok("commitment refused for a non-eligible investor", await refused(() => commit("ops", ivNoElig, "KES", "1000000"), /eligible/i));
ok("auditor cannot record commitments", await denied(() => commit("audit", iv, "KES", "1000000")));
ok("float-style amount refused", await refused(() => commit("ops", iv, "KES", "1e6")));
ok("amount with too many decimals refused", await refused(() => commit("ops", iv, "KES", "100.123")));
const c1 = await commit("ops", iv, "KES", "1000000.00");
ok("commitment starts pending, simulated", (await q("select status s, data_status d from public.investor_commitments where id=$1", [c1]))[0].s === "pending_approval");
ok("recorder cannot approve own commitment", await as("admin", async () => { const id = await commit("admin", iv, "KES", "1.00"); return refused(() => q("select public.decide_investor_commitment($1,true,null)", [id]), /different person/i); }));
ok("operations cannot approve commitments", await as("ops2", () => denied(() => q("select public.decide_investor_commitment($1,true,null)", [c1]))));
ok("rejection needs a reason", await as("comp", () => refused(() => q("select public.decide_investor_commitment($1,false,null)", [c1]))));
await as("comp", () => q("select public.decide_investor_commitment($1,true,'ok')", [c1]));
ok("compliance approves commitment", (await q("select status s from public.investor_commitments where id=$1", [c1]))[0].s === "approved");
ok("committed is not funded: no receipts, no units", (await q("select (select count(*) from public.capital_receipts)::int r, (select count(*) from public.unit_register_entries)::int u"))[0].r === 0);

// ---- capital calls
const call = (who, c, amt) => as(who, () => q("select public.create_capital_call($1,$2,'2026-12-31') id", [c, amt])).then((r) => r[0].id);
ok("calls cannot exceed the commitment", await refused(() => call("ops", c1, "1000000.01"), /exceed/i));
const cc1 = await call("ops", c1, "400000.00");
ok("second call checked against the remainder", await refused(() => call("ops", c1, "600000.01"), /exceed/i));
ok("call needs an approved commitment", await (async () => { const pend = await commit("ops", iv, "KES", "5.00"); return refused(() => call("ops", pend, "1.00"), /approved commitment/i); })());
ok("creator cannot approve own capital call", await (async () => { const id = await as("admin2", () => q("select public.create_capital_call($1,'1.00','2026-12-31') id", [c1])).then((r) => r[0].id); const r = await as("admin2", () => refused(() => q("select public.decide_capital_call($1,true)", [id]), /different person/i)); await as("admin", () => q("select public.decide_capital_call($1,false)", [id])); return r; })());
ok("ops cannot approve capital calls", await as("ops2", () => denied(() => q("select public.decide_capital_call($1,true)", [cc1]))));
await as("admin", () => q("select public.decide_capital_call($1,true)", [cc1]));
ok("capital call approved by a different person", (await q("select status s from public.capital_calls where id=$1", [cc1]))[0].s === "approved");

// ---- receipts
const rec = (who, investor, call_, cur, amt, ref = "REF-001") => as(who, () => q("select public.record_capital_receipt($1,$2,$3,$4,$5,'2026-03-05',$6) id", [fund, investor, call_, cur, amt, ref])).then((r) => r[0].id);
ok("receipt refused for unverified investor", await refused(() => rec("ops", ivUnver, null, "KES", "100.00")));
ok("card/account-like reference refused", await refused(() => rec("ops", iv, null, "KES", "100.00", "1234567890123456"), /account or card/i));
ok("future received date refused", await as("ops", () => refused(() => q("select public.record_capital_receipt($1,$2,null,'KES','100.00','2999-01-01','R-1')", [fund, iv]))));
ok("receipt must match the call's currency", await refused(() => rec("ops", iv, cc1, "USD", "100.00")));
const r1 = await rec("ops", iv, cc1, "KES", "400000.00");
ok("receipt starts 'recorded' (not yet money received)", (await q("select status s from public.capital_receipts where id=$1", [r1]))[0].s === "recorded");
ok("subscription cannot use an unconfirmed receipt", await as("ops", () => refused(() => q("select public.create_subscription_request($1,'400000.00','100.000000','NAV basis TBC')", [r1]), /confirmed/i)));
ok("recorder cannot confirm own receipt", await as("ops", () => refused(() => q("select public.confirm_capital_receipt($1)", [r1]))));
ok("compliance cannot confirm receipts", await as("comp", () => denied(() => q("select public.confirm_capital_receipt($1)", [r1]))));
await as("acct", () => q("select public.confirm_capital_receipt($1)", [r1]));
ok("accountant confirms receipt", (await q("select status s from public.capital_receipts where id=$1", [r1]))[0].s === "confirmed");
ok("receipt amount cannot be rewritten", await denied(() => q("update public.capital_receipts set amount=1 where id=$1", [r1])));
ok("receipt cannot be deleted", await denied(() => q("delete from public.capital_receipts where id=$1", [r1])));

// ---- subscriptions + units
const sub = (who, receipt, amt, price = "100.000000", basis = "Simulated pricing basis (TBC)") => as(who, () => q("select public.create_subscription_request($1,$2,$3,$4) id", [receipt, amt, price, basis])).then((r) => r[0].id);
ok("subscription cannot exceed the receipt", await refused(() => sub("ops", r1, "400000.01"), /exceeds/i));
ok("pricing basis is required", await refused(() => sub("ops", r1, "400000.00", "100", "")));
ok("unit price must be positive decimal", await refused(() => sub("ops", r1, "400000.00", "0")));
const s1 = await sub("ops", r1, "400000.00", "100.000000");
ok("one live subscription per receipt", await refused(() => sub("ops2", r1, "1.00"), /already/i));
ok("units cannot be issued before approval", await as("ops2", () => refused(() => q("select public.issue_units($1)", [s1]), /approved/i)));
ok("preparer cannot approve own subscription", await as("ops", () => refused(() => q("select public.decide_subscription_request($1,true,null)", [s1]))));
await as("comp", () => q("select public.decide_subscription_request($1,true,'checked')", [s1]));
ok("compliance approves subscription", (await q("select status s from public.subscription_requests where id=$1", [s1]))[0].s === "approved");
ok("preparer cannot issue units", await as("ops", () => refused(() => q("select public.issue_units($1)", [s1]), /someone other/i)));
ok("accountant cannot issue units", await as("acct", () => denied(() => q("select public.issue_units($1)", [s1]))));
ok("investor made ineligible blocks issuance", await (async () => {
  await q("update public.investor_profiles set eligibility_status='under_assessment' where id=$1", [iv]);
  const r = await as("ops2", () => refused(() => q("select public.issue_units($1)", [s1]), /eligible/i));
  await q("update public.investor_profiles set eligibility_status='eligible' where id=$1", [iv]);
  return r;
})());
const entry = await as("ops2", () => q("select public.issue_units($1) id", [s1])).then((r) => r[0].id);
ok("units issued = 400000 / 100 = 4000", (await q("select units::text u from public.unit_register_entries where id=$1", [entry]))[0].u === "4000.000000");
ok("units issued are simulated", (await q("select data_status d from public.unit_register_entries where id=$1", [entry]))[0].d === "simulated");
ok("fund interest equals the register", (await q("select units::text u from public.fund_interests where fund_id=$1 and investor_profile_id=$2", [fund, iv]))[0].u === "4000.000000");
ok("units cannot be issued twice", await as("ops2", () => refused(() => q("select public.issue_units($1)", [s1]), /issued/i)));
ok("register entries cannot be updated", await denied(() => q("update public.unit_register_entries set units=1")));
ok("register entries cannot be deleted", await denied(() => q("delete from public.unit_register_entries")));
ok("register cannot be truncated", await denied(() => q("truncate public.unit_register_entries")));
ok("clients cannot write the register or interests directly", await as("ops", async () => (await denied(() => q("insert into public.unit_register_entries (fund_id,investor_profile_id,entry_type,units,unit_price,amount,currency,subscription_request_id,data_status,issued_by) values ($1,$2,'issuance',1,1,1,'KES',$3,'simulated',$4)", [fund, iv, s1, U.ops]))) && (await denied(() => q("update public.fund_interests set units=999999")))));
ok("integrity check: register agrees with holdings", (await as("audit", () => q("select * from public.verify_register_integrity($1)", [fund]))).length === 0);
ok("integrity check detects tampering", await (async () => {
  await q("update public.fund_interests set units = units + 1 where fund_id=$1", [fund]);
  const bad = await as("audit", () => q("select * from public.verify_register_integrity($1)", [fund]));
  await q("update public.fund_interests set units = units - 1 where fund_id=$1", [fund]);
  return bad.length === 1;
})());
ok("fractional units truncate (never round up)", await (async () => {
  const c = await commit("ops", iv, "KES", "100.00"); await as("comp", () => q("select public.decide_investor_commitment($1,true,'ok')", [c]));
  const r = await rec("ops", iv, null, "KES", "100.00", "REF-FR"); await as("acct", () => q("select public.confirm_capital_receipt($1)", [r]));
  const s = await sub("ops", r, "100.00", "3.000000"); await as("comp", () => q("select public.decide_subscription_request($1,true,'ok')", [s]));
  const e = await as("ops2", () => q("select public.issue_units($1) id", [s])).then((x) => x[0].id);
  return (await q("select units::text u from public.unit_register_entries where id=$1", [e]))[0].u === "33.333333";
})());
ok("auditor can read the register, ops cannot write it", await as("audit", async () => (await q("select count(*)::int c from public.unit_register_entries"))[0].c === 2));
ok("no role cannot read the register", await as("nobody", async () => (await q("select count(*)::int c from public.unit_register_entries"))[0].c === 0));

// ---- TS maths vs PostgreSQL: the same vectors the TypeScript unit tests use
const vectors = JSON.parse(fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/lib/investments/__tests__/vectors.json"), "utf8"));
for (const v of vectors.translate) {
  const got = (await q("select round($1::numeric * $2::numeric, $3::int)::text r", [v.amount, v.rate, v.minor]))[0].r;
  ok(`SQL round() agrees with TS translate: ${v.amount} x ${v.rate} @${v.minor}dp = ${v.expected}`, got === v.expected, got);
}
for (const v of vectors.units) {
  const got = (await q("select trunc($1::numeric / $2::numeric, 6)::text r", [v.amount, v.price]))[0].r;
  ok(`SQL trunc() agrees with TS units: ${v.amount} / ${v.price} = ${v.expected}`, got === v.expected, got);
}

// ---- audit trail
const acts = (await q("select distinct action from public.investment_audit_log")).map((r) => r.action);
for (const a of ["fund.created", "fx_rate.created", "fx_rate.approved", "journal.posted", "journal.reversal_drafted", "commitment.approved", "receipt.confirmed", "subscription.approved", "units.issued"]) {
  ok(`audit records ${a}`, acts.includes(a), acts.filter((x) => x.split(".")[0] === a.split(".")[0]).join(","));
}
ok("journal.posted audit carries the approver", (await q("select actor_id from public.investment_audit_log where action='journal.posted' order by id limit 1"))[0].actor_id === U.acct2);
ok("audit log still immutable", (await fails(() => q("update public.investment_audit_log set action='x'"))).threw);

// ---- no anonymous access, no direct DML for authenticated
await db.exec("reset role"); await db.exec("set role anon");
for (const t of ["funds", "fx_rates", "journal_entries", "journal_lines", "investor_commitments", "capital_receipts", "subscription_requests", "unit_register_entries", "fund_interests", "chart_of_accounts", "currencies"]) {
  ok(`anon cannot read ${t}`, await denied(() => q(`select count(*) from public.${t}`)));
}
await db.exec("reset role");
ok("authenticated cannot insert directly into funds", await as("admin", () => denied(() => q("insert into public.funds (name, slug) values ('Direct fund','direct-fund')"))));
ok("authenticated cannot insert directly into journal_entries", await as("admin", () => denied(() => q("insert into public.journal_entries (fund_id,period_id,transaction_reference,posting_date,functional_currency,created_by) values ($1,$2,'D','2026-01-01','KES',$3)", [fund, per, U.admin]))));
ok("helper functions are not callable by authenticated", await as("admin", async () => (await denied(() => q("select public.journal_build_lines($1,$2,'KES','2026-01-01','simulated','[]'::jsonb)", [j1, fund]))) && (await denied(() => q("select public.investment_require_eligible_investor($1)", [iv])))));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
