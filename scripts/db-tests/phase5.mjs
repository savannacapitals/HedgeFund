// Phase 5 schema check: every read the admin report layer issues must run against the real migrations (00018-00028).
// Builds the SELECT text from src/lib/investments/services/reportService.ts, so a renamed column fails here.
//   npm i --no-save @electric-sql/pglite ; node scripts/db-tests/phase5.mjs
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dir = path.join(root, "supabase/migrations");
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
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-8]|3[12])_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));

const src = fs.readFileSync(path.join(root, "src/lib/investments/services/reportService.ts"), "utf8");
// read("table", "cols", ...) helpers and the two direct selects in getJournal / getBatch
const reads = [...src.matchAll(/read\("([a-z_]+)",\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]);
const direct = [...src.matchAll(/\.from\("([a-z_]+)"\)\.select\("([^"]+)"\)/g)].map((m) => [m[1], m[2]]);
ok("found the read helpers", reads.length >= 15, String(reads.length));
for (const [t, cols] of [...reads, ...direct]) {
  try { await db.query(`select ${cols} from public.${t} limit 0`); ok(`select on ${t}`, true); }
  catch (e) { ok(`select on ${t}`, false, e.message); }
}
for (const fn of ["fund_trial_balance(null::uuid, current_date)", "fund_nav_series(null::uuid, current_date, current_date, 'simulated')"]) {
  try { await db.query(`select * from public.${fn}`); ok(`rpc ${fn.split("(")[0]}`, true); } catch (e) { ok(`rpc ${fn.split("(")[0]}`, false, e.message); }
}
const cols = [...(await db.query("select column_name from information_schema.columns where table_name='unit_register_entries'")).rows.map((r) => r.column_name)];
ok("unit_register_entries has an id to order by", cols.includes("id"));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
