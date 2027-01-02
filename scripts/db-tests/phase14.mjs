// Database tests for migration 00051 (required investor documents gate verification).
// Runs the REAL migration SQL on PGlite. Fixtures are inserted directly (all SIMULATED test data).
//   npm i --no-save @electric-sql/pglite ; node scripts/db-tests/phase14.mjs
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
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-9]|30|45|46|47|51)_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));
const q = (s, p) => db.query(s, p).then((r) => r.rows);
const U = {};
for (const n of ["admin", "maker", "checker", "pub", "inv1", "inv2"]) U[n] = (await q("insert into public.profiles (id, email) values (gen_random_uuid(), $1) returning id", [`${n}@example.test`]))[0].id;
const as = async (who, fn) => { await db.exec("reset role"); await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]); await db.exec("set role authenticated"); try { return await fn(); } finally { await db.exec("reset role"); } };
const refused = async (fn, re) => { try { await fn(); return false; } catch (e) { return !re || re.test(e.message); } };

await q("select public.bootstrap_first_investment_admin('admin@example.test')");
for (const w of ["maker", "checker"]) await as("admin", () => q("select public.grant_investment_role($1,'investment_admin')", [U[w]]));
await db.exec("set session_replication_role = replica");
const mk = async (u, cat) => (await q("insert into public.investor_profiles (user_id, full_name, email, country, investor_category, verification_status, eligibility_status) values ($1,$2,$3,'Kenya',$4,'in_review','eligible') returning id", [U[u], u, u + "@example.test", cat]))[0].id;
const PI = await mk("inv1", "Individual investor"), PF = await mk("inv2", "Family office");
let n = 0;
const doc = (p, type, status) => q("insert into public.investor_documents (investor_profile_id, document_type, title, storage_path, original_filename, mime_type, size_bytes, sha256, status, uploaded_by) values ($1,$2,'t',$3,'a.pdf','application/pdf',10,$4,$5,$6)", [p, type, `${p}/${String(++n).padStart(8, "0")}-0000-0000-0000-000000000000.pdf`, "a".repeat(64), status, U.inv1]);
await db.exec("set session_replication_role = origin");
const missing = async (p) => (await q("select public.investor_missing_required_documents($1) as m", [p]))[0].m;
const decide = (who, p, d) => as(who, () => q("select public.record_investor_verification($1,$2,'note ok')", [p, d]));

ok("required types: individual needs three, family office four", JSON.stringify((await q("select public.investment_required_document_types('Individual investor') as t"))[0].t) === '["identity","proof_of_address","source_of_funds"]' && (await q("select public.investment_required_document_types('Family office') as t"))[0].t.length === 4);
ok("nothing uploaded: all three missing", (await missing(PI)).length === 3);
await db.exec("set session_replication_role = replica");
await doc(PI, "identity", "accepted"); await doc(PI, "proof_of_address", "pending_review"); await doc(PI, "source_of_funds", "rejected"); await doc(PI, "other", "accepted");
await db.exec("set session_replication_role = origin");
ok("only accepted counts: waiting, rejected and other do not", JSON.stringify(await missing(PI)) === '["proof_of_address","source_of_funds"]', JSON.stringify(await missing(PI)));
ok("recommending verification is refused while documents are missing", await refused(() => decide("maker", PI, "recommend_verify"), /Required documents are not all accepted/));
await db.exec("set session_replication_role = replica");
await q("update public.investor_documents set status = 'accepted' where investor_profile_id = $1 and document_type in ('proof_of_address','source_of_funds')", [PI]);
await db.exec("set session_replication_role = origin");
ok("all three accepted: nothing missing", (await missing(PI)).length === 0);
await decide("maker", PI, "recommend_verify");
ok("recommendation allowed once complete", (await q("select decision from public.investor_verification_events where investor_profile_id = $1 order by id desc limit 1", [PI]))[0].decision === "recommend_verify");
await db.exec("set session_replication_role = replica");
await q("update public.investor_documents set status = 'superseded' where investor_profile_id = $1 and document_type = 'identity'", [PI]);
await db.exec("set session_replication_role = origin");
ok("final verify is refused if a document was superseded after the recommendation", await refused(() => decide("checker", PI, "verify"), /Required documents are not all accepted.*identity/));
await db.exec("set session_replication_role = replica");
await doc(PI, "identity", "accepted");
await db.exec("set session_replication_role = origin");
await decide("checker", PI, "verify");
ok("verified once every required document is accepted", (await q("select verification_status from public.investor_profiles where id = $1", [PI]))[0].verification_status === "verified");
await db.exec("set session_replication_role = replica");
for (const t of ["identity", "proof_of_address", "source_of_funds"]) await doc(PF, t, "accepted");
await db.exec("set session_replication_role = origin");
ok("family office also needs entity documents", JSON.stringify(await missing(PF)) === '["entity_documents"]');
ok("family office cannot be recommended without them", await refused(() => decide("maker", PF, "recommend_verify"), /entity_documents/));
ok("the missing-documents check is not callable by a logged-in user", await refused(() => as("maker", () => q("select public.investor_missing_required_documents($1)", [PF])), /permission denied/));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
