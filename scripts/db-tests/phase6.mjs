// Database tests for migration 00028 (internal strategy registry). Runs the REAL migration SQL (00018-00028) on PGlite.
//   npm i --no-save @electric-sql/pglite ; node scripts/db-tests/phase6.mjs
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
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-8])_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));
const U = {};
for (const n of ["admin", "admin2", "pm", "pm2", "comp", "audit", "ops", "inv", "nobody"]) U[n] = (await db.query("insert into public.profiles (id, email) values (gen_random_uuid(), $1) returning id", [`${n}@example.test`])).rows[0].id;
const as = async (who, fn) => { await db.exec("reset role"); if (who) { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]); await db.exec("set role authenticated"); } try { return await fn(); } finally { await db.exec("reset role"); } };
const q = (s, p) => db.query(s, p).then((r) => r.rows);
const fails = async (fn) => { try { await fn(); return { threw: false }; } catch (e) { return { threw: true, code: e.code, msg: e.message }; } };
const refused = async (fn, re) => { const r = await fails(fn); return r.threw && (!re || re.test(r.msg)); };

await q("select public.bootstrap_first_investment_admin('admin@example.test')");
const grant = (t, role) => as("admin", () => q("select public.grant_investment_role($1,$2)", [U[t], role]));
await grant("admin2", "investment_admin"); await grant("pm", "portfolio_manager"); await grant("pm2", "portfolio_manager"); await grant("comp", "compliance_officer");
await grant("audit", "auditor"); await grant("ops", "operations_officer");

const args = (slug) => [slug, "Simulated strategy", "A simulated one-line summary.", "A simulated description of the strategy.", "A simulated thesis.", "Simulated scope", JSON.stringify(["Listed equities", " ", "Bonds"]), JSON.stringify(["Liquidity"])];
const create = (who, slug = "sim-strategy") => as(who, async () => (await q("select public.create_strategy($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb) id", args(slug)))[0].id);

// ---- permissions
ok("nothing is seeded", (await q("select count(*)::int n from public.investment_strategies"))[0].n === 0);
ok("operations cannot draft", await refused(() => create("ops"), /permission/));
ok("auditor cannot draft", await refused(() => create("audit"), /permission/));
ok("compliance cannot draft", await refused(() => create("comp"), /permission/));
ok("signed-out cannot draft", await refused(() => as(null, () => q("select public.create_strategy($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb)", args("x-y"))), /./));
const id = await create("pm");
const row = (await q("select * from public.investment_strategies where id=$1", [id]))[0];
ok("draft created with blank list items dropped", row.publication_status === "draft" && row.asset_classes.length === 2 && row.asset_classes[1] === "Bonds");
ok("draft slug is unique among drafts", await refused(() => create("pm2"), /already exists/));
ok("bad slug refused", await refused(() => create("pm", "Bad Slug!"), /./));
ok("empty list refused", await refused(() => as("pm", () => q("select public.create_strategy('ok-slug','Name ok','A simulated one-line summary.','A simulated description.','A simulated thesis.','Scope','[]'::jsonb,'[\"r\"]'::jsonb)")), /1 and 20|needs/i));
ok("non-text list item refused", await refused(() => as("pm", () => q("select public.create_strategy('ok-slug','Name ok','A simulated one-line summary.','A simulated description.','A simulated thesis.','Scope','[1]'::jsonb,'[\"r\"]'::jsonb)")), /text only/));

// ---- read isolation (RLS)
ok("analyst-less user sees nothing", (await as("nobody", () => q("select id from public.investment_strategies"))).length === 0 || await refused(() => as("nobody", () => q("select id from public.investment_strategies")), /./));
ok("auditor can read", (await as("audit", () => q("select id from public.investment_strategies"))).length === 1);
ok("operations can read", (await as("ops", () => q("select id from public.investment_strategies"))).length === 1);
ok("anon has no access at all", await refused(() => (async () => { await db.exec("reset role; set role anon"); try { await q("select id from public.investment_strategies"); } finally { await db.exec("reset role"); } })(), /permission denied/));
ok("clients cannot write directly", await refused(() => as("admin", () => q("update public.investment_strategies set name='Hacked' where id=$1", [id])), /permission denied|row-level/));
ok("clients cannot insert directly", await refused(() => as("admin", () => q("insert into public.investment_strategies (slug,name,summary,description,thesis,geographic_scope,asset_classes,principal_risks,created_by,last_edited_by) values ('zz','Name','Summary text ok','Description ok ok','Thesis ok ok','S','{a}','{b}',$1,$1)", [U.admin])), /permission denied|row-level/));

// ---- editing and maker-checker
await as("pm2", () => q("select public.update_strategy($1,'Edited name','A simulated one-line summary.','A simulated description of the strategy.','A simulated thesis.','Scope','[\"A\"]'::jsonb,'[\"R\"]'::jsonb)", [id]));
ok("draft edited by another maker", (await q("select name, last_edited_by from public.investment_strategies where id=$1", [id]))[0].last_edited_by === U.pm2);
ok("comp cannot edit", await refused(() => as("comp", () => q("select public.update_strategy($1,'x','A simulated one-line summary.','A simulated description.','A simulated thesis.','Scope','[\"A\"]'::jsonb,'[\"R\"]'::jsonb)", [id])), /permission/));
ok("creator cannot publish (admin created? no: pm has no publish right)", await refused(() => as("pm", () => q("select public.publish_strategy($1)", [id])), /permission/));
ok("auditor cannot publish", await refused(() => as("audit", () => q("select public.publish_strategy($1)", [id])), /permission/));
// an administrator who drafted cannot publish own work
const idA = await create("admin", "admin-draft");
ok("administrator cannot publish own draft", await refused(() => as("admin", () => q("select public.publish_strategy($1)", [idA])), /different person/));
ok("another administrator can", await fails(() => as("admin2", () => q("select public.publish_strategy($1)", [idA]))).then((r) => !r.threw));
const pubA = (await q("select * from public.investment_strategies where id=$1", [idA]))[0];
ok("published shape", pubA.publication_status === "published" && pubA.published_by === U.admin2 && pubA.published_at !== null);
// a person who only edited a draft cannot publish it either
const idB = await create("admin", "edited-draft");
await as("admin2", () => q("select public.update_strategy($1,'Edited by admin2','A simulated one-line summary.','A simulated description.','A simulated thesis.','Scope','[\"A\"]'::jsonb,'[\"R\"]'::jsonb)", [idB]));
ok("an editor cannot publish", await refused(() => as("admin2", () => q("select public.publish_strategy($1)", [idB])), /different person/));
ok("the creator cannot publish after someone else edited", await refused(() => as("admin", () => q("select public.publish_strategy($1)", [idB])), /different person/));
await as("admin", () => q("select public.publish_strategy($1)", [id]));   // pm/pm2 drafted and edited it; an administrator may publish
ok("a different administrator publishes the pm draft", (await q("select publication_status, published_by from public.investment_strategies where id=$1", [id]))[0].published_by === U.admin);

// ---- immutability
ok("published cannot be edited via function", await refused(() => as("pm", () => q("select public.update_strategy($1,'x','A simulated one-line summary.','A simulated description.','A simulated thesis.','Scope','[\"A\"]'::jsonb,'[\"R\"]'::jsonb)", [id])), /Only a draft/));
ok("published content is immutable even for the owner role", await refused(() => q("update public.investment_strategies set name='tamper' where id=$1", [id]), /cannot be edited/));
ok("published cannot be discarded", await refused(() => as("pm", () => q("select public.discard_strategy($1,'because')", [id])), /Only a draft/));
ok("strategies are never deleted", await refused(() => q("delete from public.investment_strategies where id=$1", [id]), /never deleted/));

// ---- replacement by a new version
const v2 = await create("pm", "sim-strategy");   // slug is live-published, but no draft exists: allowed
ok("a new draft with a published slug is allowed", !!v2);
await as("comp", () => q("select public.publish_strategy($1)", [v2]));
const st = await q("select id, publication_status from public.investment_strategies where slug='sim-strategy' order by created_at");
ok("old version archived, new version published", st.find((r) => r.id === id).publication_status === "archived" && st.find((r) => r.id === v2).publication_status === "published");
ok("only one published per slug", (await q("select count(*)::int n from public.investment_strategies where slug='sim-strategy' and publication_status='published'"))[0].n === 1);
ok("archived cannot be reopened", await refused(() => q("update public.investment_strategies set publication_status='published' where id=$1", [id]), /cannot be reopened|cannot be edited/));

// ---- discard and archive
const d = await create("pm", "to-discard");
ok("discard needs a reason", await refused(() => as("pm", () => q("select public.discard_strategy($1,' ')", [d])), /reason/));
await as("pm2", () => q("select public.discard_strategy($1,'not needed')", [d]));
ok("discarded", (await q("select publication_status, closed_reason from public.investment_strategies where id=$1", [d]))[0].closed_reason === "not needed");
ok("discarded cannot be published", await refused(() => as("comp", () => q("select public.publish_strategy($1)", [d])), /Only a draft/));
ok("archive needs publish right", await refused(() => as("pm", () => q("select public.archive_strategy($1,'retire')", [v2])), /permission/));
ok("archive needs a reason", await refused(() => as("comp", () => q("select public.archive_strategy($1,'')", [v2])), /reason/));
await as("comp", () => q("select public.archive_strategy($1,'retired in test')", [v2]));
ok("archived", (await q("select publication_status from public.investment_strategies where id=$1", [v2]))[0].publication_status === "archived");
ok("missing strategy is P0002", (await fails(() => as("comp", () => q("select public.archive_strategy(gen_random_uuid(),'xx yy')")))).code === "P0002");

// ---- audit trail and no approval vocabulary
const acts = (await q("select action from public.investment_audit_log where resource_type='investment_strategy' order by id")).map((r) => r.action);
for (const a of ["strategy.drafted", "strategy.edited", "strategy.published", "strategy.superseded", "strategy.discarded", "strategy.archived"]) ok(`audited: ${a}`, acts.includes(a));
const cols = (await q("select column_name from information_schema.columns where table_name='investment_strategies'")).map((r) => r.column_name);
ok("no column can express regulatory approval, activation or allocation", !cols.some((c) => /approv|authori|activ|alloc|regulat/.test(c)));
ok("strategies:* permissions exist only as read/create/publish", (await q("select distinct action from public.investment_permissions where resource='strategies' order by 1")).map((r) => r.action).join() === "create,publish,read");
ok("investor role holds nothing", (await q("select count(*)::int n from public.investment_permissions where resource='strategies' and role='investor'"))[0].n === 0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
