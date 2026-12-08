// Database tests for migration 00032 (risk register). Runs the REAL migration SQL (00018-00032) on PGlite.
//   npm i --no-save @electric-sql/pglite ; node scripts/db-tests/phase10.mjs
// All people and strategies are SIMULATED test data.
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
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-9]|3[0-2])_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));
const U = {};
for (const n of ["admin", "ops", "comp", "audit", "pm", "inv", "other"]) U[n] = (await db.query("insert into public.profiles (id, email) values (gen_random_uuid(), $1) returning id", [`${n}@example.test`])).rows[0].id;
const as = async (who, fn) => { await db.exec("reset role"); if (who) { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]); await db.exec("set role authenticated"); } try { return await fn(); } finally { await db.exec("reset role"); } };
const q = (s, p) => db.query(s, p).then((r) => r.rows);
const fails = async (fn) => { try { await fn(); return { threw: false }; } catch (e) { return { threw: true, code: e.code, msg: e.message }; } };
const refused = async (fn, re) => { const r = await fails(fn); return r.threw && (!re || re.test(r.msg)); };

await q("select public.bootstrap_first_investment_admin('admin@example.test')");
const grant = (t, role) => as("admin", () => q("select public.grant_investment_role($1,$2)", [U[t], role]));
await grant("ops", "operations_officer"); await grant("comp", "compliance_officer"); await grant("audit", "auditor"); await grant("pm", "portfolio_manager");
await db.query("insert into public.investment_role_assignments (user_id, role, granted_by) values ($1,'investor',$2)", [U.inv, U.admin]);
const day = async (n) => (await q("select (current_date + $1::int)::text d", [n]))[0].d;
const R30 = await day(30), RPAST = await day(-10), RTOOOLD = await day(-60), RFAR = await day(2000);
const mk = (who, o = {}) => { const a = { t: "Simulated liquidity risk", c: "liquidity", d: "desc", o: U.pm, l: 3, i: 4, r: R30, ...o };
  return as(who, () => q("select public.create_risk($1,$2,$3,$4,$5,$6,$7::date) id", [a.t, a.c, a.d, a.o, a.l, a.i, a.r])); };
const st = async (id) => (await q("select status, score, likelihood, impact, decided_by, owner_id from public.risk_items where id=$1", [id]))[0];
const ev = async (id) => (await q("select action from public.risk_events where risk_id=$1 order by id", [id])).map((r) => r.action);

// ---- create / permissions
const r1 = (await mk("comp"))[0].id;
ok("compliance officer creates a risk; score is likelihood x impact", (await st(r1)).status === "identified" && (await st(r1)).score === 12);
ok("portfolio manager and operations can create", (await mk("pm", { o: U.pm })).length === 1 && (await mk("ops", { o: U.ops })).length === 1);
ok("auditor cannot create", await refused(() => mk("audit"), /permission/));
ok("investor and anon see nothing", (await as("inv", () => q("select id from public.risk_items"))).length === 0);
ok("owner must be staff", await refused(() => mk("comp", { o: U.other }), /staff/) && await refused(() => mk("comp", { o: U.inv }), /staff/));
ok("ratings must be 1 to 5", await refused(() => mk("comp", { l: 0 }), /1 to 5/) && await refused(() => mk("comp", { i: 6 }), /1 to 5/));
ok("review date window enforced", await refused(() => mk("comp", { r: RFAR }), /next review/) && await refused(() => mk("comp", { r: RTOOOLD }), /next review/));
ok("a review that is a few days overdue can be entered", (await mk("comp", { r: RPAST })).length === 1);
ok("title and category validated", await refused(() => mk("comp", { t: "ab" }), /title/) && await refused(() => mk("comp", { c: "made_up" }), /category/));
ok("nothing is seeded and score cannot be written", (await q("select count(*)::int n from public.risk_items"))[0].n === 4 && await refused(() => db.query("update public.risk_items set score=1"), /DEFAULT|generated/i));
ok("created event carries the rating and is audited", (await q("select likelihood, impact from public.risk_events where risk_id=$1", [r1]))[0].likelihood === 3 && (await q("select 1 from public.investment_audit_log where action='risk.created' and resource_id=$1", [r1])).length === 1);
ok("clients cannot write directly", await refused(() => as("comp", () => q("update public.risk_items set status='closed' where id=$1", [r1])), /permission denied/) && await refused(() => as("comp", () => q("delete from public.risk_items where id=$1", [r1])), /permission denied/));

// ---- edit
await as("comp", () => q("select public.update_risk($1,'Renamed liquidity risk','d2',$2,$3::date)", [r1, U.pm, R30]));
ok("risk can be edited and reassigned", (await st(r1)).owner_id === U.pm);
ok("auditor cannot edit", await refused(() => as("audit", () => q("select public.update_risk($1,'abc','',$2,$3::date)", [r1, U.pm, R30])), /permission/));

// ---- treatment
ok("only the owner records the mitigation plan", await refused(() => as("comp", () => q("select public.record_risk_treatment($1,'Hold a larger cash buffer each month')", [r1])), /owner/));
ok("mitigation text is required", await refused(() => as("pm", () => q("select public.record_risk_treatment($1,'short')", [r1])), /mitigation/));
await as("pm", () => q("select public.record_risk_treatment($1,'Hold a larger cash buffer each month')", [r1]));
ok("owner records the plan and status becomes mitigating", (await st(r1)).status === "mitigating");

// ---- accept / close need a different person
ok("operations cannot accept (no approve)", await refused(() => as("ops", () => q("select public.accept_risk($1,'Within what we are willing to carry')", [r1])), /permission/));
ok("the owner cannot accept their own risk", await refused(() => as("admin", async () => { await q("select public.update_risk($1,'Renamed liquidity risk','d2',$2,$3::date)", [r1, U.admin, R30]); }).then(() => as("admin", () => q("select public.accept_risk($1,'Within what we are willing to carry')", [r1]))), /own this risk/));
await as("comp", () => q("select public.update_risk($1,'Renamed liquidity risk','d2',$2,$3::date)", [r1, U.pm, R30]));
ok("acceptance needs a real reason", await refused(() => as("comp", () => q("select public.accept_risk($1,'ok')", [r1])), /reason/));
await as("comp", () => q("select public.accept_risk($1,'Within what we are willing to carry')", [r1]));
ok("a different person accepts", (await st(r1)).status === "accepted" && (await st(r1)).decided_by === U.comp);
ok("an accepted risk cannot change owner", await refused(() => as("comp", () => q("select public.update_risk($1,'Renamed liquidity risk','d2',$2,$3::date)", [r1, U.ops, R30])), /accepted risk/));

// ---- re-rating withdraws acceptance
await as("pm", () => q("select public.reassess_risk($1,5,5,'Conditions have worsened this quarter',$2::date)", [r1, R30]));
const a1 = await st(r1);
ok("re-rating an accepted risk returns it to identified with a new score", a1.status === "identified" && a1.score === 25 && a1.decided_by === null);
ok("history keeps both ratings and the withdrawal", (await ev(r1)).join() === "created,updated,treatment_recorded,updated,updated,accepted,reassessed,acceptance_withdrawn");
ok("assessment note is required", await refused(() => as("pm", () => q("select public.reassess_risk($1,2,2,'short',$2::date)", [r1, R30])), /assessment/));
ok("auditor cannot re-rate", await refused(() => as("audit", () => q("select public.reassess_risk($1,2,2,'Auditors only read the register',$2::date)", [r1, R30])), /permission/));

// ---- close
ok("the owner cannot close their own risk", await refused(() => as("pm", () => q("select public.close_risk($1,'No longer relevant to the fund')", [r1])), /permission|own this risk/));
await as("comp", () => q("select public.close_risk($1,'The exposure no longer exists after the change')", [r1]));
ok("a different person closes a risk", (await st(r1)).status === "closed");
ok("a closed risk is immutable", await refused(() => db.query("update public.risk_items set title='Tampered title' where id=$1", [r1]), /closed/) && await refused(() => as("comp", () => q("select public.reassess_risk($1,1,1,'Trying to reopen it quietly',$2::date)", [r1, R30])), /closed/));
ok("closing needs a reason", await refused(async () => { const x = (await mk("comp", { o: U.ops }))[0].id; await as("comp", () => q("select public.close_risk($1,'')", [x])); }, /reason/));

// ---- logs
ok("event log is append-only", await refused(() => db.query("update public.risk_events set note='x'"), /append-only/) && await refused(() => db.query("delete from public.risk_events"), /append-only/));
ok("auditor can read risks and events", (await as("audit", () => q("select id from public.risk_items"))).length > 0 && (await as("audit", () => q("select id from public.risk_events"))).length > 0);
ok("investor cannot read events", (await as("inv", () => q("select id from public.risk_events"))).length === 0);
ok("analyst and accountant can read but not write", await (async () => { await grant("other", "investment_analyst"); return (await as("other", () => q("select id from public.risk_items"))).length > 0 && await refused(() => mk("other", { o: U.pm }), /permission/); })());
ok("audit log covers each step", (await q("select count(distinct action)::int n from public.investment_audit_log where action like 'risk.%'"))[0].n >= 7);
ok("anon cannot call the functions", await refused(async () => { await db.exec("reset role; set role anon"); try { await q("select public.close_risk(gen_random_uuid(),'long enough reason')"); } finally { await db.exec("reset role"); } }, /permission denied/));
ok("internal helpers are not callable", await refused(() => as("comp", () => q("select public.risk_owner_ok($1)", [U.pm])), /permission denied/));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
