// Database tests for migration 00030 (investor self-upload of documents). Runs the REAL migration SQL (00018-00030) on PGlite.
//   npm i --no-save @electric-sql/pglite ; node scripts/db-tests/phase8.mjs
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
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-9]|30)_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));
const U = {};
for (const n of ["admin", "ops", "comp", "audit", "pm", "inv", "other"]) U[n] = (await db.query("insert into public.profiles (id, email) values (gen_random_uuid(), $1) returning id", [`${n}@example.test`])).rows[0].id;
const as = async (who, fn) => { await db.exec("reset role"); if (who) { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]); await db.exec("set role authenticated"); } try { return await fn(); } finally { await db.exec("reset role"); } };
const q = (s, p) => db.query(s, p).then((r) => r.rows);
const fails = async (fn) => { try { await fn(); return { threw: false }; } catch (e) { return { threw: true, code: e.code, msg: e.message }; } };
const refused = async (fn, re) => { const r = await fails(fn); return r.threw && (!re || re.test(r.msg)); };

await q("select public.bootstrap_first_investment_admin('admin@example.test')");
const grant = (t, role) => as("admin", () => q("select public.grant_investment_role($1,$2)", [U[t], role]));
await grant("ops", "operations_officer"); await grant("comp", "compliance_officer"); await grant("audit", "auditor");
const SHA = "a".repeat(64);
const newEnq = async (email) => (await q("insert into public.investor_enquiries (full_name,email,country,investor_category,investment_interests,consent_acknowledged_at,status) values ('Simulated Person',$1,'Kenya','Individual investor','{\"Africa\"}'::text[],now(),'qualified') returning id", [email]))[0].id;
const mkProfile = async (email) => { const e = await newEnq(email); return (await as("ops", () => q("select * from public.create_investor_profile_from_enquiry($1)", [e])))[0].profile_id; };
const prof = await mkProfile("inv@example.test");
const profOther = await mkProfile("other@example.test");
const spath = (p) => `${p}/${crypto.randomUUID()}.pdf`;
const reg = (who, p, type = "identity", title = "Simulated ID", pth) => as(who, () => q("select public.register_my_investor_document($1,$2,$3,'sim.pdf','application/pdf',1000,$4) id", [type, title, pth ?? spath(p), SHA]));

// ---- not linked yet
ok("an unlinked login cannot upload (P0002)", (await fails(() => reg("inv", prof))).code === "P0002");
ok("my_upload_profile says not linked", (await as("inv", () => q("select * from public.my_upload_profile()")))[0].can_upload === false);
await as("ops", () => q("select public.link_investor_profile_user($1,$2)", [prof, U.inv]));
await as("ops", () => q("select public.link_investor_profile_user($1,$2)", [profOther, U.other]));

// ---- happy path
const mine = (await as("inv", () => q("select * from public.my_upload_profile()")))[0];
ok("linked investor may upload to their own profile", mine.can_upload === true && mine.profile_id === prof);
const d1 = (await reg("inv", prof)).at(0).id;
const row = (await q("select investor_profile_id, status, visibility, uploaded_by from public.investor_documents where id=$1", [d1]))[0];
ok("upload lands pending_review, internal_only, on own profile", row.status === "pending_review" && row.visibility === "internal_only" && row.investor_profile_id === prof && row.uploaded_by === U.inv);
ok("audited as uploaded_by_investor", (await q("select 1 from public.investment_audit_log where action='investor_document.uploaded_by_investor' and resource_id=$1", [d1])).length === 1);

// ---- scope of what the investor can see
ok("investor sees the status of their own upload", (await as("inv", () => q("select status from public.investor_documents where id=$1", [d1]))).length === 1);
ok("investor cannot read the storage path", await refused(() => as("inv", () => q("select storage_path from public.investor_documents")), /permission denied/));
ok("another investor cannot see it", (await as("other", () => q("select id from public.investor_documents"))).length === 0);
const dStaff = (await as("ops", () => q("select public.register_investor_document($1,'agreement','Staff doc',$2,'a.pdf','application/pdf',10,$3) id", [prof, spath(prof), SHA])))[0].id;
ok("investor does not see documents staff uploaded (unpublished)", (await as("inv", () => q("select id from public.investor_documents where id=$1", [dStaff]))).length === 0);
ok("auditor can read the investor's upload", (await as("audit", () => q("select id from public.investor_documents where id=$1", [d1]))).length === 1);

// ---- what an investor can NOT do
ok("cannot upload to someone else's profile path", await refused(() => reg("inv", prof, "identity", "x", spath(profOther)), /does not belong/));
ok("agreement/statement types are staff-only", await refused(() => reg("inv", prof, "agreement"), /document types/));
ok("empty title refused", await refused(() => reg("inv", prof, "identity", "   "), /title/));
ok("investor cannot review", await refused(() => as("inv", () => q("select public.review_investor_document($1,'accepted')", [d1])), /permission/));
ok("investor cannot publish", await refused(() => as("inv", () => q("select public.set_investor_document_visibility($1,'investor_visible')", [d1])), /permission/));
ok("investor cannot download via the staff path while unaccepted", await refused(() => as("inv", () => q("select * from public.authorize_investor_document_download($1)", [d1])), /access/));
ok("investor cannot update or delete", await refused(() => as("inv", () => q("update public.investor_documents set status='accepted' where id=$1", [d1])), /permission denied/) && await refused(() => as("inv", () => q("delete from public.investor_documents where id=$1", [d1])), /permission denied/));
ok("anon cannot call the functions", await refused(async () => { await db.exec("reset role; set role anon"); try { await q("select * from public.my_upload_profile()"); } finally { await db.exec("reset role"); } }, /permission denied|Authentication/));

// ---- review still needs a different person
await as("comp", () => q("select public.review_investor_document($1,'rejected','Photo is too blurry to read')", [d1]));
const rv = (await as("inv", () => q("select status, review_note from public.investor_documents where id=$1", [d1])))[0];
ok("investor sees the rejection and its reason", rv.status === "rejected" && /blurry/.test(rv.review_note));
const d2 = (await reg("inv", prof)).at(0).id;
await as("comp", () => q("select public.review_investor_document($1,'accepted')", [d2]));
ok("accepted upload is still not visible-to-investor documents", (await q("select visibility from public.investor_documents where id=$1", [d2]))[0].visibility === "internal_only");

// ---- limits
for (let i = 0; i < 8; i++) await reg("inv", prof, "other", `Extra ${i}`);   // d1 rejected, d2 accepted, 8 pending = 8 pending
ok("below the pending cap the upload still works", (await as("inv", () => q("select can_upload from public.my_upload_profile()")))[0].can_upload === true);
await reg("inv", prof, "other", "Extra 9"); await reg("inv", prof, "other", "Extra 10");
ok("10 pending documents blocks the next upload", await refused(() => reg("inv", prof, "other", "Extra 11"), /waiting for review/));
await db.exec("reset role");
await db.exec(`update public.investor_documents set status='accepted' where uploaded_by='${U.inv}' and status='pending_review'`);
for (let i = 0; i < 38; i++) await db.query("insert into public.investor_documents (investor_profile_id, document_type, title, storage_path, original_filename, mime_type, size_bytes, sha256, uploaded_by, status) values ($1,'other','bulk',$2,'b.pdf','application/pdf',1,$3,$4,'accepted')", [prof, spath(prof), SHA, U.inv]);
ok("50 documents in total blocks the next upload", await refused(() => reg("inv", prof, "other", "Over the limit"), /limit/));

// ---- rejected / suspended profiles
await db.exec("reset role");
await db.query("update public.investor_profiles set verification_status='suspended' where id=$1", [profOther]);
ok("a suspended profile cannot upload", await refused(() => reg("other", profOther), /cannot be sent/));
ok("my_upload_profile explains why", (await as("other", () => q("select * from public.my_upload_profile()")))[0].can_upload === false);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
