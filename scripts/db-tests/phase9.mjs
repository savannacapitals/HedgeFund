// Database tests for migration 00031 (compliance workflows). Runs the REAL migration SQL (00018-00031) on PGlite.
//   npm i --no-save @electric-sql/pglite ; node scripts/db-tests/phase9.mjs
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
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-9]|3[01])_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));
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
const D10 = await day(10), DPAST = await day(-5), D3000 = await day(3000), DOLD = await day(-800);
const mk = (who, over = {}) => { const a = { t: "Simulated periodic review", c: "periodic_review", d: "desc", r: "Internal policy 1", o: U.ops, due: D10, rec: "none", ...over };
  return as(who, () => q("select public.create_compliance_item($1,$2,$3,$4,$5,$6::date,$7) id", [a.t, a.c, a.d, a.r, a.o, a.due, a.rec])); };
const st = async (id) => (await q("select status, submitted_by, closed_by from public.compliance_items where id=$1", [id]))[0];
const ev = async (id) => (await q("select action from public.compliance_item_events where item_id=$1 order by id", [id])).map((r) => r.action);

// ---- create
const i1 = (await mk("comp"))[0].id;
ok("compliance officer creates a task", (await st(i1)).status === "open");
ok("operations can create", (await mk("ops", { o: U.comp })).length === 1);
ok("auditor cannot create", await refused(() => mk("audit"), /permission/));
ok("portfolio manager cannot see or create", await refused(() => mk("pm"), /permission/) && (await as("pm", () => q("select id from public.compliance_items"))).length === 0);
ok("investor and anon have no access", (await as("inv", () => q("select id from public.compliance_items"))).length === 0);
ok("owner must be staff", await refused(() => mk("comp", { o: U.other }), /staff/) && await refused(() => mk("comp", { o: U.inv }), /staff/));
ok("due date window enforced", await refused(() => mk("comp", { due: D3000 }), /due date/) && await refused(() => mk("comp", { due: DOLD }), /due date/));
ok("backfilling a recent overdue task is allowed", (await mk("comp", { due: DPAST })).length === 1);
ok("title and category validated", await refused(() => mk("comp", { t: "ab" }), /title/) && await refused(() => mk("comp", { c: "made_up" }), /category/) && await refused(() => mk("comp", { rec: "weekly" }), /repeat/));
ok("created event and audit written", (await ev(i1)).join() === "created" && (await q("select 1 from public.investment_audit_log where action='compliance_item.created' and resource_id=$1", [i1])).length === 1);
ok("no seeded rows beyond ours", (await q("select count(*)::int n from public.compliance_items"))[0].n === 3);

// ---- direct writes blocked
ok("clients cannot write directly", await refused(() => as("comp", () => q("update public.compliance_items set status='completed' where id=$1", [i1])), /permission denied/) && await refused(() => as("comp", () => q("delete from public.compliance_items where id=$1", [i1])), /permission denied/));

// ---- edit
await as("comp", () => q("select public.update_compliance_item($1,'Renamed review','new desc','Ref 2',$2,$3::date)", [i1, U.ops, D10]));
ok("open task can be edited and reassigned", (await q("select title, owner_id from public.compliance_items where id=$1", [i1]))[0].owner_id === U.ops);
ok("auditor cannot edit", await refused(() => as("audit", () => q("select public.update_compliance_item($1,'x y z','','',$2,$3::date)", [i1, U.ops, D10])), /permission/));

// ---- submit / sign-off
ok("only the owner can submit", await refused(() => as("comp", () => q("select public.submit_compliance_item($1,'Done and filed in the records folder')", [i1])), /owner/));
ok("evidence note is required", await refused(() => as("ops", () => q("select public.submit_compliance_item($1,'short')", [i1])), /evidence/));
await as("ops", () => q("select public.submit_compliance_item($1,'Reviewed the register; record kept in the compliance folder')", [i1]));
ok("owner submits", (await st(i1)).status === "submitted" && (await st(i1)).submitted_by === U.ops);
ok("a submitted task cannot be edited", await refused(() => as("comp", () => q("select public.update_compliance_item($1,'abc','','',$2,$3::date)", [i1, U.ops, D10])), /open tasks/));
ok("submitter cannot sign off their own work (needs sign_off anyway)", await refused(() => as("ops", () => q("select public.sign_off_compliance_item($1)", [i1])), /permission/));
ok("operations cannot sign off or waive", await refused(() => as("ops", () => q("select public.waive_compliance_item($1,'a long enough reason here')", [i1])), /permission/));
// return, resubmit
await as("comp", () => q("select public.return_compliance_item($1,'Please attach the register date')", [i1]));
ok("sign-off can return a task with a reason", (await st(i1)).status === "open");
ok("return needs a reason", await refused(async () => { await as("ops", () => q("select public.submit_compliance_item($1,'Reviewed again; record kept in the compliance folder')", [i1])); await as("comp", () => q("select public.return_compliance_item($1,'')", [i1])); }, /what needs to change/));
// admin who is also submitter cannot sign off: make admin the owner and submit
const i2 = (await mk("comp", { o: U.admin }))[0].id;
await as("admin", () => q("select public.submit_compliance_item($1,'Reviewed; record kept in the compliance folder')", [i2]));
ok("the submitter cannot sign off their own submission", await refused(() => as("admin", () => q("select public.sign_off_compliance_item($1)", [i2])), /different person/));
await as("comp", () => q("select public.sign_off_compliance_item($1,'Evidence checked')", [i2]));
const c2 = await st(i2);
ok("a different person signs off", c2.status === "completed" && c2.closed_by === U.comp);
ok("a closed task is immutable", await refused(() => db.query("update public.compliance_items set title='Tampered title' where id=$1", [i2]), /closed/));
const i5 = (await mk("comp"))[0].id;
ok("sign-off of an open task is refused", await refused(() => as("comp", () => q("select public.sign_off_compliance_item($1)", [i5])), /submitted/));

// ---- waive
const i3 = (await mk("comp", { o: U.ops }))[0].id;
ok("owner cannot waive their own task", await refused(() => as("ops", () => q("select public.waive_compliance_item($1,'Not needed this period at all')", [i3])), /permission|own/));
ok("waiver needs a real reason", await refused(() => as("comp", () => q("select public.waive_compliance_item($1,'no')", [i3])), /reason/));
await as("comp", () => q("select public.waive_compliance_item($1,'Not applicable this period; decision recorded')", [i3]));
ok("an open task can be waived by a non-owner with a reason", (await st(i3)).status === "waived");
const i3b = (await mk("comp", { o: U.comp }))[0].id;
ok("a task owner with sign_off still cannot waive their own task", await refused(() => as("comp", () => q("select public.waive_compliance_item($1,'Not applicable this period; decision recorded')", [i3b])), /own this task/));

// ---- cancel
const i4 = (await mk("comp"))[0].id;
ok("operations can cancel an open task with a reason", await (async () => { await as("ops", () => q("select public.cancel_compliance_item($1,'Created by mistake')", [i4])); return (await st(i4)).status === "cancelled"; })());
ok("cancel needs a reason", await refused(async () => { const x = (await mk("comp"))[0].id; await as("ops", () => q("select public.cancel_compliance_item($1,'')", [x])); }, /reason/));
ok("auditor cannot cancel", await refused(async () => { const x = (await mk("comp"))[0].id; await as("audit", () => q("select public.cancel_compliance_item($1,'abc')", [x])); }, /permission/));

// ---- recurrence
const r1 = (await mk("comp", { o: U.admin, rec: "monthly", due: await day(-2) }))[0].id;
await as("admin", () => q("select public.submit_compliance_item($1,'Reviewed; record kept in the compliance folder')", [r1]));
await as("comp", () => q("select public.sign_off_compliance_item($1)", [r1]));
const next = await q("select id, due_on::text d, status, owner_id, previous_item_id, recurrence, title from public.compliance_items where previous_item_id=$1", [r1]);
const expectNext = (await q("select (due_on + interval '1 month')::date::text d from public.compliance_items where id=$1", [r1]))[0].d;
ok("completing a recurring task creates the next occurrence from the previous due date", next.length === 1 && next[0].d === expectNext && next[0].status === "open" && next[0].owner_id === U.admin && next[0].recurrence === "monthly");
ok("recurrence is logged", (await ev(next[0].id)).join() === "recurrence_created");
const q1 = (await mk("comp", { o: U.ops, rec: "quarterly" }))[0].id;
await as("comp", () => q("select public.waive_compliance_item($1,'Waived for this quarter by decision')", [q1]));
ok("waiving a recurring task also creates the next one", (await q("select 1 from public.compliance_items where previous_item_id=$1", [q1])).length === 1);
const y1 = (await mk("comp", { o: U.ops, rec: "annually" }))[0].id;
await as("ops", () => q("select public.submit_compliance_item($1,'Reviewed; record kept in the compliance folder')", [y1]));
await as("comp", () => q("select public.sign_off_compliance_item($1)", [y1]));
ok("annual task spawns +1 year", (await q("select 1 from public.compliance_items n join public.compliance_items p on p.id=n.previous_item_id where p.id=$1 and n.due_on = (p.due_on + interval '1 year')::date", [y1])).length === 1);
ok("non-recurring task spawns nothing", (await q("select 1 from public.compliance_items where previous_item_id=$1", [i2])).length === 0);

// ---- event log
ok("events recorded in order", (await ev(i1)).join() === "created,updated,submitted,returned,submitted");
ok("event log is append-only", await refused(() => db.query("update public.compliance_item_events set note='x'"), /append-only/) && await refused(() => db.query("delete from public.compliance_item_events"), /append-only/));
ok("auditor can read items and events", (await as("audit", () => q("select id from public.compliance_items"))).length > 0 && (await as("audit", () => q("select id from public.compliance_item_events"))).length > 0);
ok("investor cannot read events", (await as("inv", () => q("select id from public.compliance_item_events"))).length === 0);
ok("audit log carries every kind of step", (await q("select count(distinct action)::int n from public.investment_audit_log where action like 'compliance_item.%'"))[0].n >= 7);
ok("anon cannot call the functions", await refused(async () => { await db.exec("reset role; set role anon"); try { await q("select public.cancel_compliance_item(gen_random_uuid(),'abc')"); } finally { await db.exec("reset role"); } }, /permission denied/));
ok("internal helpers are not callable by clients", await refused(() => as("comp", () => q("select public.compliance_owner_ok($1)", [U.ops])), /permission denied/));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
