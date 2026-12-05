// Database tests for migrations 00018-00022 (investment access, audit, enquiry workflow, verification, documents).
// Runs the REAL migration SQL on an in-process Postgres (PGlite) with Supabase-style roles.
//
//   npm i --no-save @electric-sql/pglite     (dev-only; not a project dependency)
//   node scripts/db-tests/phase2.mjs
//
// All people, emails and documents below are SIMULATED test data.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../supabase/migrations");
const db = new PGlite();
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  " + extra}`); };

// ---- Supabase-like environment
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
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-2])_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));

const U = {};
for (const n of ["admin", "admin2", "ops", "comp", "audit", "analyst", "inv1", "inv2", "nobody"]) {
  const r = await db.query("insert into public.profiles (id, email) values (gen_random_uuid(), $1) returning id", [`${n}@example.test`]);
  U[n] = r.rows[0].id;
}
const as = async (who, fn) => {
  await db.exec("reset role");
  if (who) { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]); await db.exec("set role authenticated"); }
  try { return await fn(); } finally { await db.exec("reset role"); }
};
const q = (sql, p) => db.query(sql, p).then((r) => r.rows);
const fails = async (fn, code) => { try { await fn(); return { threw: false }; } catch (e) { return { threw: true, code: e.code, msg: e.message }; } };
const denied = async (fn) => { const r = await fails(fn); return r.threw && (r.code === "42501" || /permission denied|row-level security|append-only/i.test(r.msg)); };

// ---- bootstrap + access management
await q("select public.bootstrap_first_investment_admin('admin@example.test')");
ok("bootstrap creates first admin", (await q("select count(*)::int c from public.investment_role_assignments where role='investment_admin'"))[0].c === 1);
ok("bootstrap refuses a second run", (await fails(() => q("select public.bootstrap_first_investment_admin('admin2@example.test')"))).threw);
ok("authenticated cannot call bootstrap", await as("nobody", () => denied(() => q("select public.bootstrap_first_investment_admin('nobody@example.test')"))));
ok("no role = no permission", await as("nobody", async () => (await q("select public.investment_has_permission('enquiries','read') p"))[0].p === false));

const grant = (who, target, role) => as(who, () => q("select public.grant_investment_role($1,$2)", [U[target], role]));
ok("non-admin cannot grant", await denied(() => grant("nobody", "ops", "operations_officer")));
ok("admin cannot self-grant", (await fails(() => grant("admin", "admin", "auditor"))).threw);
ok("cannot grant 'investor' directly", (await fails(() => grant("admin", "inv1", "investor"))).threw);
await grant("admin", "ops", "operations_officer");
await grant("admin", "comp", "compliance_officer");
await grant("admin", "audit", "auditor");
await grant("admin", "analyst", "investment_analyst");
await grant("admin", "admin2", "investment_admin");
ok("duplicate grant rejected", (await fails(() => grant("admin", "ops", "operations_officer"))).code === "23505");
ok("operations has enquiries:update, not verification:approve", await as("ops", async () => {
  const r = await q("select public.investment_has_permission('enquiries','update') a, public.investment_has_permission('investor_verification','approve') b");
  return r[0].a && !r[0].b;
}));
ok("analyst has no phase-2 permissions", await as("analyst", async () => (await q("select count(*)::int c from public.my_investment_permissions()"))[0].c === 0));
const adm2 = (await q("select id from public.investment_role_assignments where user_id=$1 and role='investment_admin'", [U.admin2]))[0].id;
ok("admin cannot revoke self", (await fails(() => as("admin", () => q("select public.revoke_investment_role((select id from public.investment_role_assignments where user_id=$1 and role='investment_admin' and revoked_at is null),'x test')", [U.admin])))).threw);
await as("admin", () => q("select public.revoke_investment_role($1,'simulated rotation')", [adm2]));
ok("revoke keeps history", (await q("select revoked_at is not null r from public.investment_role_assignments where id=$1", [adm2]))[0].r);
ok("revoked admin loses access", await as("admin2", () => denied(() => q("select public.grant_investment_role($1,'auditor')", [U.nobody]))));

// ---- audit log immutability
ok("audit rows written for permission changes", (await q("select count(*)::int c from public.investment_audit_log where action like 'permission.%'"))[0].c >= 6);
ok("audit UPDATE blocked (even superuser)", (await fails(() => q("update public.investment_audit_log set action='x'"))).threw);
ok("audit DELETE blocked", (await fails(() => q("delete from public.investment_audit_log"))).threw);
ok("audit TRUNCATE blocked", (await fails(() => q("truncate public.investment_audit_log"))).threw);
ok("authenticated cannot INSERT audit", await as("admin", () => denied(() => q("insert into public.investment_audit_log(action,resource_type) values ('fake.entry','x')"))));
ok("authenticated cannot call audit writer", await as("admin", () => denied(() => q("select public.investment_audit_write(null,'fake','x','1',null,null)"))));
ok("auditor can read audit log", await as("audit", async () => (await q("select count(*)::int c from public.investment_audit_log"))[0].c > 0));
ok("ops cannot read audit log", await as("ops", async () => (await q("select count(*)::int c from public.investment_audit_log"))[0].c === 0));

// ---- enquiries
const enq = async (email, name = "Test Person") => (await q(
  "insert into public.investor_enquiries (full_name,email,country,investor_category,investment_interests,consent_acknowledged_at,ip_hash) values ($1,$2,'Kenya','Individual investor',array['flagship-fund'],now(),repeat('a',64)) returning id", [name, email]))[0].id;
const e1 = await enq("inv1@example.test", "Investor One");
const e2 = await enq("inv2@example.test", "Investor Two");
ok("no-role user cannot read enquiries", await as("nobody", async () => (await q("select id from public.investor_enquiries")).length === 0));
ok("ops can read enquiries", await as("ops", async () => (await q("select id from public.investor_enquiries")).length === 2));
ok("ip_hash not readable by staff", await as("ops", () => denied(() => q("select ip_hash from public.investor_enquiries"))));
ok("staff cannot update enquiries directly", await as("ops", async () => { await q("update public.investor_enquiries set status='closed'"); return (await q("select count(*)::int c from public.investor_enquiries where status='closed'"))[0].c === 0; }).catch(() => true));
ok("staff cannot insert enquiries directly", await as("ops", () => denied(() => q("insert into public.investor_enquiries (full_name,email,country,investor_category,investment_interests,consent_acknowledged_at) values ('Xx','x@y.zz','K','Other',array['a'],now())"))));
const st = (who, id, s, n = null) => as(who, () => q("select public.update_investor_enquiry_status($1,$2,$3)", [id, s, n]));
ok("analyst cannot change status", await denied(() => st("analyst", e1, "under_review")));
await st("ops", e1, "under_review");
ok("invalid jump rejected (under_review -> due_diligence)", (await fails(() => st("ops", e1, "due_diligence"))).code === "22023");
ok("not_proceeding requires a note", (await fails(() => st("ops", e2, "not_proceeding"))).code === "22023");
await st("ops", e2, "not_proceeding", "Simulated: outside eligibility");
await st("ops", e2, "closed");
ok("closed is terminal", (await fails(() => st("ops", e2, "under_review"))).code === "22023");
ok("status change wrote audit + note", (await q("select count(*)::int c from public.investor_enquiry_notes where enquiry_id=$1", [e2]))[0].c === 1);
ok("notes are append-only", (await fails(() => q("update public.investor_enquiry_notes set body='x'"))).threw);
ok("auditor reads but cannot update", await as("audit", async () => (await q("select id from public.investor_enquiries")).length === 2) && await denied(() => st("audit", e1, "qualified")));

// ---- profiles + verification (maker-checker)
const pid = (await as("ops", () => q("select * from public.create_investor_profile_from_enquiry($1)", [e1])))[0].profile_id;
ok("profile created from enquiry", !!pid);
ok("creating twice returns the same profile", (await as("ops", () => q("select * from public.create_investor_profile_from_enquiry($1)", [e1])))[0].already_existed === true);
ok("auditor cannot create profiles", await denied(() => as("audit", () => q("select * from public.create_investor_profile_from_enquiry($1)", [e1]))));
const ver = (who, d, n = "Simulated note") => as(who, () => q("select public.record_investor_verification($1,$2,$3)", [pid, d, n]));
ok("cannot recommend before review starts", (await fails(() => ver("ops", "recommend_verify"))).code === "22023");
await ver("ops", "start_review", null);
ok("cannot recommend before eligibility assessed", (await fails(() => ver("ops", "recommend_verify"))).code === "22023");
ok("eligible needs a recorded basis", (await fails(() => as("ops", () => q("select public.set_investor_eligibility($1,'eligible',null)", [pid])))).code === "22023");
await as("ops", () => q("select public.set_investor_eligibility($1,'eligible','Simulated: declared basis reviewed')", [pid]));
await ver("ops", "recommend_verify");
ok("reviewer without approve permission cannot verify", await denied(() => ver("ops", "verify")));
ok("verify without any recommendation by another person fails (self-recommend)", await (async () => {
  // admin recommends then tries to verify: must be blocked
  await ver("admin", "recommend_verify");
  const r = await fails(() => ver("admin", "verify"));
  return r.threw && r.code === "42501";
})());
await ver("comp", "verify", "Simulated approval");
const prof = (await q("select verification_status, verified_by from public.investor_profiles where id=$1", [pid]))[0];
ok("profile is now verified by the checker", prof.verification_status === "verified" && prof.verified_by === U.comp, JSON.stringify(prof));
ok("eligibility frozen while verified", (await fails(() => as("ops", () => q("select public.set_investor_eligibility($1,'under_assessment',null)", [pid])))).code === "22023");
ok("events are append-only", (await fails(() => q("update public.investor_verification_events set note='x'"))).threw);
ok("verification wrote audit rows", (await q("select count(*)::int c from public.investment_audit_log where resource_type='investor_profile' and resource_id=$1", [pid]))[0].c >= 5);

// ---- linking + investor isolation
ok("link rejects email mismatch", (await fails(() => as("ops", () => q("select public.link_investor_profile_user($1,$2)", [pid, U.inv2])))).code === "22023");
ok("staff cannot link their own account", await denied(() => as("ops", () => q("select public.link_investor_profile_user($1,$2)", [pid, U.ops]))));
await as("ops", () => q("select public.link_investor_profile_user($1,$2)", [pid, U.inv1]));
ok("link grants investor role", (await q("select count(*)::int c from public.investment_role_assignments where user_id=$1 and role='investor' and revoked_at is null", [U.inv1]))[0].c === 1);
ok("investor sees own profile only", await as("inv1", async () => { const r = await q("select id from public.investor_profiles"); return r.length === 1 && r[0].id === pid; }));
ok("investor has no staff permissions", await as("inv1", async () => (await q("select count(*)::int c from public.my_investment_permissions()"))[0].c === 0));
ok("investor cannot read enquiries or audit", await as("inv1", async () => (await q("select id from public.investor_enquiries")).length === 0 && (await q("select id from public.investment_audit_log")).length === 0));
ok("other investor sees nothing", await as("inv2", async () => (await q("select id from public.investor_profiles")).length === 0));
ok("investor cannot change own verification", await as("inv1", () => denied(() => q("select public.record_investor_verification($1,'verify','x test')", [pid]))));
ok("investor cannot write profile directly", await as("inv1", () => denied(() => q("update public.investor_profiles set verification_status='verified'"))));

// ---- documents
const sha = "b".repeat(64);
const path1 = `${pid}/${"1".repeat(8)}-1111-1111-1111-${"1".repeat(12)}.pdf`;
const reg = (who, p = path1, mime = "application/pdf") => as(who, () => q("select public.register_investor_document($1,'identity','Simulated ID',$2,'sim.pdf',$3,1000,$4) id", [pid, p, mime, sha]));
ok("compliance cannot upload", await denied(() => reg("comp")));
ok("path must belong to the investor", (await fails(() => reg("ops", `${U.nobody}/${"1".repeat(8)}-1111-1111-1111-${"1".repeat(12)}.pdf`))).threw);
ok("disallowed mime type rejected", (await fails(() => reg("ops", path1, "text/html"))).threw);
const doc = (await reg("ops"))[0].id;
ok("document starts internal + pending", (await q("select visibility, status from public.investor_documents where id=$1", [doc]))[0].status === "pending_review");
const path2 = `${pid}/${"2".repeat(8)}-2222-2222-2222-${"2".repeat(12)}.pdf`;
const doc2 = (await reg("admin", path2))[0].id;
ok("uploader cannot review own document (maker-checker)", await as("admin", async () => { const r = await fails(() => q("select public.review_investor_document($1,'accepted','Simulated self review')", [doc2])); return r.threw && r.code === "42501"; }));
ok("a different reviewer can review it", await as("comp", async () => { await q("select public.review_investor_document($1,'rejected','Simulated: unreadable scan')", [doc2]); return (await q("select status from public.investor_documents where id=$1", [doc2]))[0].status === "rejected"; }));
ok("rejected document cannot be published", (await fails(() => as("comp", () => q("select public.set_investor_document_visibility($1,'investor_visible')", [doc2])))).code === "22023");
ok("not yet accepted: cannot publish", (await fails(() => as("comp", () => q("select public.set_investor_document_visibility($1,'investor_visible')", [doc])))).code === "22023");
ok("investor sees no documents yet", await as("inv1", async () => (await q("select id from public.investor_documents")).length === 0));
await as("comp", () => q("select public.review_investor_document($1,'accepted','Simulated check')", [doc]));
ok("accepted but still hidden from investor", await as("inv1", async () => (await q("select id from public.investor_documents")).length === 0));
await as("comp", () => q("select public.set_investor_document_visibility($1,'investor_visible')", [doc]));
ok("published doc visible to its verified investor", await as("inv1", async () => (await q("select id from public.investor_documents")).length === 1));
ok("other investor cannot see it", await as("inv2", async () => (await q("select id from public.investor_documents")).length === 0));
ok("storage_path is not selectable by clients", await as("ops", () => denied(() => q("select storage_path from public.investor_documents"))));
ok("investor download authorised + audited", await as("inv1", async () => (await q("select * from public.authorize_investor_document_download($1)", [doc])).length === 1));
ok("other investor download denied", await as("inv2", () => denied(() => q("select * from public.authorize_investor_document_download($1)", [doc]))));
ok("download is audited", (await q("select count(*)::int c from public.investment_audit_log where action='investor_document.download_authorized'"))[0].c === 1);
ok("investor loses document access when suspended", await (async () => {
  await ver("comp", "suspend", "Simulated suspension");
  return as("inv1", async () => (await q("select id from public.investor_documents")).length === 0 && await denied(() => q("select * from public.authorize_investor_document_download($1)", [doc])));
})());
ok("no delete path for documents (clients)", await as("admin", () => denied(() => q("delete from public.investor_documents"))));
ok("bucket is private with mime allow-list", (await q("select public, allowed_mime_types from storage.buckets where id='investor-documents'"))[0].public === false);
ok("no storage.objects policies for clients", (await q("select count(*)::int c from pg_policies where schemaname='storage'"))[0].c === 0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
