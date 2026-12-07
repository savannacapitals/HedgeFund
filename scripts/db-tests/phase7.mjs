// Database tests for migration 00029 (onboarding pipeline: follow-up and invitations). Runs the REAL migration SQL (00018-00029) on PGlite.
//   npm i --no-save @electric-sql/pglite ; node scripts/db-tests/phase7.mjs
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
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-9])_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));
const U = {};
for (const n of ["admin", "ops", "comp", "audit", "pm", "inv", "other"]) U[n] = (await db.query("insert into public.profiles (id, email) values (gen_random_uuid(), $1) returning id", [`${n}@example.test`])).rows[0].id;
const as = async (who, fn) => { await db.exec("reset role"); if (who) { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]); await db.exec("set role authenticated"); } try { return await fn(); } finally { await db.exec("reset role"); } };
const q = (s, p) => db.query(s, p).then((r) => r.rows);
const fails = async (fn) => { try { await fn(); return { threw: false }; } catch (e) { return { threw: true, code: e.code, msg: e.message }; } };
const refused = async (fn, re) => { const r = await fails(fn); return r.threw && (!re || re.test(r.msg)); };

await q("select public.bootstrap_first_investment_admin('admin@example.test')");
const grant = (t, role) => as("admin", () => q("select public.grant_investment_role($1,$2)", [U[t], role]));
await grant("ops", "operations_officer"); await grant("comp", "compliance_officer"); await grant("audit", "auditor"); await grant("pm", "portfolio_manager");

const newEnq = async (email, status = "received") => (await q("insert into public.investor_enquiries (full_name,email,country,investor_category,investment_interests,consent_acknowledged_at,status) values ('Simulated Person',$1,'Kenya','Individual investor','{\"Africa\"}'::text[],now(),$2) returning id", [email, status]))[0].id;
const day = async (n) => (await q("select (current_date + $1::int)::text d", [n]))[0].d;
const e1 = await newEnq("lead1@example.test");

// ---- follow-up
const d3 = await day(3), d7 = await day(7), d400 = await day(400);
await as("ops", () => q("select public.set_enquiry_follow_up($1,$2,$3::date)", [e1, U.ops, d3]));
let row = (await q("select owner_id, next_follow_up_on::text d from public.investor_enquiries where id=$1", [e1]))[0];
ok("operations sets owner and follow-up date", row.owner_id === U.ops && row.d === d3);
ok("auditor cannot set follow-up", await refused(() => as("audit", () => q("select public.set_enquiry_follow_up($1,$2,$3::date)", [e1, U.ops, d3])), /permission/));
ok("portfolio manager cannot set follow-up", await refused(() => as("pm", () => q("select public.set_enquiry_follow_up($1,$2,$3::date)", [e1, U.ops, d3])), /permission/));
ok("owner must be staff", await refused(() => as("ops", () => q("select public.set_enquiry_follow_up($1,$2,null)", [e1, U.other])), /staff/));
await db.query("insert into public.investment_role_assignments (user_id, role, granted_by) values ($1,'investor',$2)", [U.inv, U.admin]);
ok("an investor cannot be an owner", await refused(() => as("ops", () => q("select public.set_enquiry_follow_up($1,$2,null)", [e1, U.inv])), /staff/));
ok("past date refused", await refused(() => as("ops", () => q("select public.set_enquiry_follow_up($1,$2,$3::date)", [e1, U.ops, "2020-01-01"])), /between today/));
ok("date more than a year ahead refused", await refused(() => as("ops", () => q("select public.set_enquiry_follow_up($1,$2,$3::date)", [e1, U.ops, d400])), /between today/));
await as("ops", () => q("select public.set_enquiry_follow_up($1,null,null)", [e1]));
row = (await q("select owner_id, next_follow_up_on from public.investor_enquiries where id=$1", [e1]))[0];
ok("follow-up can be cleared", row.owner_id === null && row.next_follow_up_on === null);
ok("missing enquiry is P0002", (await fails(() => as("ops", () => q("select public.set_enquiry_follow_up(gen_random_uuid(),null,null)")))).code === "P0002");
const eClosed = await newEnq("closed@example.test", "closed");
ok("closed enquiry takes no follow-up date", await refused(() => as("ops", () => q("select public.set_enquiry_follow_up($1,null,$2::date)", [eClosed, d3])), /needs no follow-up/));
ok("direct writes to follow-up columns are blocked", await refused(() => as("ops", () => q("update public.investor_enquiries set owner_id=$2 where id=$1", [e1, U.ops])), /permission denied|row-level/));

// ---- contact log
const noteId = await as("ops", async () => (await q("select public.log_enquiry_contact($1,'phone','Called, wants a consultation',$2::date) id", [e1, d7]))[0].id);
const n = (await q("select body, author_id from public.investor_enquiry_notes where id=$1", [noteId]))[0];
ok("contact is logged as an immutable note", n.body === "Contact (phone): Called, wants a consultation" && n.author_id === U.ops);
row = (await q("select last_contacted_at, next_follow_up_on::text d from public.investor_enquiries where id=$1", [e1]))[0];
ok("last contact and next follow-up updated", row.last_contacted_at !== null && row.d === d7);
ok("note cannot be edited", await refused(() => q("update public.investor_enquiry_notes set body='x' where id=$1", [noteId]), /./));
ok("bad channel refused", await refused(() => as("ops", () => q("select public.log_enquiry_contact($1,'carrier pigeon','hello there')", [e1])), /how you were in touch/));
ok("short summary refused", await refused(() => as("ops", () => q("select public.log_enquiry_contact($1,'email','x')", [e1])), /summary/));
ok("auditor cannot log contact", await refused(() => as("audit", () => q("select public.log_enquiry_contact($1,'email','Sent the deck')", [e1])), /permission/));
ok("logging a contact without a date clears the next follow-up", await (async () => { await as("ops", () => q("select public.log_enquiry_contact($1,'email','Sent the deck')", [e1])); return (await q("select next_follow_up_on from public.investor_enquiries where id=$1", [e1]))[0].next_follow_up_on === null; })());
const staffRead = await as("audit", () => q("select owner_id, last_contacted_at, next_follow_up_on from public.investor_enquiries where id=$1", [e1]));
ok("staff with read can see follow-up fields", staffRead.length === 1);
ok("a non-staff user sees no enquiries", (await as("other", () => q("select id from public.investor_enquiries"))).length === 0);

// ---- invitations
const prof = (await as("ops", () => q("select * from public.create_investor_profile_from_enquiry($1)", [e1])))[0].profile_id;
ok("invite needs link permission (compliance has none)", await refused(() => as("comp", () => q("select * from public.authorize_investor_invitation($1)", [prof])), /permission/));
ok("auditor cannot invite", await refused(() => as("audit", () => q("select * from public.authorize_investor_invitation($1)", [prof])), /permission/));
const auth1 = await as("ops", () => q("select * from public.authorize_investor_invitation($1)", [prof]));
ok("authorisation returns the profile email", auth1[0].invite_email === "lead1@example.test");
ok("unknown profile P0002", (await fails(() => as("ops", () => q("select * from public.authorize_investor_invitation(gen_random_uuid())")))).code === "P0002");
// the app now sends the email via Supabase Auth, which creates the account (simulated here)
const invited = (await q("insert into public.profiles (id, email) values (gen_random_uuid(), 'lead1@example.test') returning id"))[0].id;
await as("ops", () => q("select public.complete_investor_invitation($1,'sent',$2,'Invitation email sent')", [prof, invited]));
const p1 = (await q("select user_id from public.investor_profiles where id=$1", [prof]))[0];
ok("sent invitation links the account", p1.user_id === invited);
ok("investor role granted by the link", (await q("select count(*)::int n from public.investment_role_assignments where user_id=$1 and role='investor' and revoked_at is null", [invited]))[0].n === 1);
ok("invitation logged", (await q("select outcome from public.investor_invitations where investor_profile_id=$1", [prof]))[0].outcome === "sent");
ok("already-linked profile cannot be invited again", await refused(() => as("ops", () => q("select * from public.authorize_investor_invitation($1)", [prof])), /already has a linked login/));
ok("invitation log is append-only", await refused(() => q("update public.investor_invitations set detail='x'"), /append-only/) && await refused(() => q("delete from public.investor_invitations"), /append-only/));
ok("staff with read can see the log", (await as("audit", () => q("select id from public.investor_invitations"))).length === 1);
ok("the investor cannot read the invitation log", (await as("inv", () => q("select id from public.investor_invitations"))).length === 0);
ok("the investor cannot read follow-up fields of enquiries", (await as("inv", () => q("select id from public.investor_enquiries"))).length === 0);

// mismatched account is refused and nothing is recorded
const e2 = await newEnq("lead2@example.test");
const prof2 = (await as("ops", () => q("select * from public.create_investor_profile_from_enquiry($1)", [e2])))[0].profile_id;
const before = (await q("select count(*)::int n from public.investor_invitations"))[0].n;
ok("an account with a different email cannot be linked", await refused(() => as("ops", () => q("select public.complete_investor_invitation($1,'sent',$2,null)", [prof2, U.other])), /does not match/));
ok("a refused link records no invitation", (await q("select count(*)::int n from public.investor_invitations"))[0].n === before);
ok("staff cannot link their own account", await refused(() => as("ops", () => q("select public.complete_investor_invitation($1,'sent',$2,null)", [prof2, U.ops])), /own account|does not match/));
ok("account id required for sent", await refused(() => as("ops", () => q("select public.complete_investor_invitation($1,'sent',null,null)", [prof2])), /account id/));
ok("unknown outcome refused", await refused(() => as("ops", () => q("select public.complete_investor_invitation($1,'magic',null,null)", [prof2])), /Unknown/));
await as("ops", () => q("select public.complete_investor_invitation($1,'failed',null,'Mailer rejected the address')", [prof2]));
ok("a failed attempt is logged and nothing is linked", (await q("select user_id from public.investor_profiles where id=$1", [prof2]))[0].user_id === null && (await q("select outcome from public.investor_invitations where investor_profile_id=$1", [prof2]))[0].outcome === "failed");
ok("a failed attempt does not trigger the rate limit", (await as("ops", () => q("select * from public.authorize_investor_invitation($1)", [prof2]))).length === 1);
await as("ops", () => q("insert into public.investor_invitations (investor_profile_id,email,outcome,invited_by) values ($1,'lead2@example.test','sent',$2)", [prof2, U.ops])).catch(() => null);
await db.query("insert into public.investor_invitations (investor_profile_id,email,outcome,invited_by) values ($1,'lead2@example.test','sent',$2)", [prof2, U.ops]);
ok("a second invitation within 10 minutes is refused", await refused(() => as("ops", () => q("select * from public.authorize_investor_invitation($1)", [prof2])), /moment ago/));
// existing account path
const e3 = await newEnq("lead3@example.test");
const prof3 = (await as("ops", () => q("select * from public.create_investor_profile_from_enquiry($1)", [e3])))[0].profile_id;
const ex = (await q("insert into public.profiles (id, email) values (gen_random_uuid(), 'lead3@example.test') returning id"))[0].id;
await as("ops", () => q("select public.complete_investor_invitation($1,'account_exists',$2,'Account already existed')", [prof3, ex]));
ok("an existing account is linked and logged as such", (await q("select outcome from public.investor_invitations where investor_profile_id=$1", [prof3]))[0].outcome === "account_exists_linked");
// rejected profiles
const e4 = await newEnq("lead4@example.test");
const prof4 = (await as("ops", () => q("select * from public.create_investor_profile_from_enquiry($1)", [e4])))[0].profile_id;
await db.query("update public.investor_profiles set verification_status='rejected' where id=$1", [prof4]);
ok("a rejected profile cannot be invited", await refused(() => as("ops", () => q("select * from public.authorize_investor_invitation($1)", [prof4])), /rejected or suspended/));

// ---- audit
const acts = (await q("select action from public.investment_audit_log")).map((r) => r.action);
for (const a of ["enquiry.follow_up_set", "enquiry.contact_logged", "investor_profile.invitation_sent", "investor_profile.invitation_failed", "investor_profile.invitation_account_exists_linked", "investor_profile.account_linked"]) ok(`audited: ${a}`, acts.includes(a));
ok("no invitation or follow-up function is callable by anon", await refused(async () => { await db.exec("reset role; set role anon"); try { await q("select * from public.authorize_investor_invitation(gen_random_uuid())"); } finally { await db.exec("reset role"); } }, /permission denied/));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
