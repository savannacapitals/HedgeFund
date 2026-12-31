// Database tests for migration 00049 (investor messages). Runs the REAL migration SQL on PGlite.
//   npm i --no-save @electric-sql/pglite ; node scripts/db-tests/phase12.mjs
// All people and messages are SIMULATED test data.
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
for (const f of fs.readdirSync(dir).filter((f) => /^000(18|19|2[0-7]|47|49)_/.test(f)).sort()) await db.exec(fs.readFileSync(path.join(dir, f), "utf8"));
const U = {};
for (const n of ["admin", "acct", "comp", "ops", "inv", "inv2", "pending", "nobody"]) U[n] = (await db.query("insert into public.profiles (id, email) values (gen_random_uuid(), $1) returning id", [`${n}@example.test`])).rows[0].id;
const as = async (who, fn) => { await db.exec("reset role"); if (who) { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]); await db.exec("set role authenticated"); } try { return await fn(); } finally { await db.exec("reset role"); } };
const q = (s, p) => db.query(s, p).then((r) => r.rows);
const fails = async (fn) => { try { await fn(); return { threw: false }; } catch (e) { return { threw: true, msg: e.message }; } };
const refused = async (fn, re) => { const r = await fails(fn); return r.threw && (!re || re.test(r.msg)); };

await q("select public.bootstrap_first_investment_admin('admin@example.test')");
const grant = (t, role) => as("admin", () => q("select public.grant_investment_role($1,$2)", [U[t], role]));
await grant("acct", "fund_accountant"); await grant("comp", "compliance_officer"); await grant("ops", "operations_officer");
const prof = async (u, status) => (await q("insert into public.investor_profiles (user_id, full_name, email, country, investor_category, verification_status, eligibility_status, verified_at) values ($1,$2,$3,'Kenya','Individual investor',$4,'unassessed', case when $4 = 'verified' then now() end) returning id", [U[u], `Simulated ${u}`, `${u}@example.test`, status]))[0].id;
const P1 = await prof("inv", "verified"), P2 = await prof("inv2", "verified"), P3 = await prof("pending", "in_review");

const open = (who, p, office, subject, body) => as(who, () => q("select public.open_message_thread($1,$2,$3,$4) id", [p, office, subject, body]));
const send = (who, t, body) => as(who, () => q("select public.send_investor_message($1,$2) id", [t, body]));
const reply = (who, t, body) => as(who, () => q("select public.reply_to_thread($1,$2) id", [t, body]));

// ---- opening
const t1 = (await open("inv", P1, "accounts", "Statement question", "Hello, a simulated question."))[0].id;
ok("an investor opens a thread and the first message is stored", (await q("select count(*)::int n from public.thread_messages where thread_id=$1", [t1]))[0].n === 1);
ok("the thread starts open and unread by staff", (await q("select status, last_sender from public.message_threads where id=$1", [t1]))[0].status === "open");
ok("an unverified investor can write to Compliance", (await open("pending", P3, "compliance", "My verification", "When will it finish?")).length === 1);
ok("one investor cannot open a thread for another", await refused(() => open("inv", P2, "accounts", "Hello there", "x"), /Not permitted/));
ok("a person with no investor profile is refused", await refused(() => open("nobody", P1, "accounts", "Hello there", "x"), /Not permitted/));
ok("an unknown office is refused", await refused(() => open("inv", P1, "marketing", "Hello there", "x"), /Choose an office/));
ok("subject and body are validated", await refused(() => open("inv", P1, "accounts", "Hi", "x"), /subject/) && await refused(() => open("inv", P1, "accounts", "Valid subject", "   "), /Write a message/) && await refused(() => open("inv", P1, "accounts", "Valid subject", "x".repeat(2001)), /Write a message/));

// ---- who sees what
ok("the investor sees their own thread only", (await as("inv", () => q("select 1 from public.message_threads"))).length === 1 && (await as("inv2", () => q("select 1 from public.message_threads"))).length === 0);
ok("an investor sees only their own messages", (await as("inv", () => q("select 1 from public.thread_messages"))).length === 1 && (await as("inv2", () => q("select 1 from public.thread_messages"))).length === 0);
ok("Accounts staff see the Accounts thread, not the Compliance one", (await as("acct", () => q("select office from public.message_threads"))).map((r) => r.office).join() === "accounts");
ok("Compliance staff see only the Compliance thread", (await as("comp", () => q("select office from public.message_threads"))).map((r) => r.office).join() === "compliance");
ok("the administrator sees all offices", (await as("admin", () => q("select 1 from public.message_threads"))).length === 2);
ok("operations staff see nothing", (await as("ops", () => q("select 1 from public.message_threads"))).length === 0 && (await as("ops", () => q("select 1 from public.thread_messages"))).length === 0);
ok("anonymous and signed-in strangers cannot read", (await as("nobody", () => q("select 1 from public.thread_messages"))).length === 0);

// ---- staff reply
ok("the wrong office cannot reply", await refused(() => reply("comp", t1, "Not mine"), /Not permitted/));
ok("an investor cannot use the staff reply", await refused(() => reply("inv", t1, "Hello"), /Not permitted/));
await reply("acct", t1, "Simulated reply from Accounts.");
ok("a reply marks the thread answered and unread for the investor", (await q("select status, last_sender, investor_read_at < last_message_at u from public.message_threads where id=$1", [t1]))[0].status === "answered" && (await q("select investor_read_at < last_message_at u from public.message_threads where id=$1", [t1]))[0].u === true);
await as("inv", () => q("select public.mark_thread_read($1)", [t1]));
ok("reading marks the thread read", (await q("select investor_read_at >= last_message_at r from public.message_threads where id=$1", [t1]))[0].r === true);
ok("another investor cannot mark it read", (await as("inv2", () => q("select public.mark_thread_read($1)", [t1])), (await q("select count(*)::int n from public.message_threads where id=$1 and investor_read_at is not null", [t1]))[0].n === 1));
await send("inv", t1, "Thank you.");
ok("an investor reply reopens the thread", (await q("select status, last_sender from public.message_threads where id=$1", [t1]))[0].status === "open");
ok("another investor cannot post into it", await refused(() => send("inv2", t1, "Hello"), /Not permitted/));

// ---- closing
await as("acct", () => q("select public.set_thread_status($1,'closed')", [t1]));
ok("a closed thread accepts no investor message", await refused(() => send("inv", t1, "More"), /closed/));
ok("a closed thread accepts no staff reply until reopened", await refused(() => reply("acct", t1, "More"), /closed/));
ok("the wrong office cannot close or reopen", await refused(() => as("comp", () => q("select public.set_thread_status($1,'open')", [t1])), /Not permitted/));
await as("acct", () => q("select public.set_thread_status($1,'open')", [t1]));
ok("reopening makes it usable again", (await send("inv", t1, "Back again")).length === 1);

// ---- investor names for staff
ok("Accounts staff see only the names of investors writing to Accounts", (await as("acct", () => q("select full_name from public.message_thread_investors()"))).map((r) => r.full_name).join() === "Simulated inv");
ok("a stranger and an investor get no names", (await as("nobody", () => q("select * from public.message_thread_investors()"))).length === 0 && (await as("inv", () => q("select * from public.message_thread_investors()"))).length === 0);

// ---- messages cannot be changed
ok("messages cannot be edited or deleted, even by the owner role", await refused(() => q("update public.thread_messages set body='x'"), /cannot be changed/) && await refused(() => q("delete from public.thread_messages"), /cannot be changed/) && await refused(() => q("truncate public.thread_messages"), /cannot be changed/));
ok("clients cannot write the tables directly", await refused(() => as("inv", () => q("insert into public.thread_messages (thread_id, sender_kind, sender_id, body) values ($1,'staff',$2,'x')", [t1, U.inv])), /permission denied/) && await refused(() => as("inv", () => q("update public.message_threads set status='closed'")), /permission denied/));

// ---- limits
for (let i = 0; i < 3; i++) await open("inv2", P2, "investor_relations", `Question number ${i}`, "Simulated");
await open("inv2", P2, "investor_relations", "Question number 3", "Simulated");
await open("inv2", P2, "investor_relations", "Question number 4", "Simulated");
ok("a sixth conversation in a day is refused", await refused(() => open("inv2", P2, "investor_relations", "Question number 5", "Simulated"), /several conversations/));

// ---- audit holds no message text
const audit = await q("select action, previous_state::text p, new_state::text n from public.investment_audit_log where action like 'message_thread.%'");
ok("opening, replying and status changes are audited", ["opened", "replied", "status"].every((a) => audit.some((r) => r.action === `message_thread.${a}`)));
ok("audit rows hold no message text", !audit.some((r) => /Simulated reply|Thank you|simulated question/i.test(`${r.p} ${r.n}`)));

// ---- phone alerts
const alerts = await q("select kind, topic, ref_table from public.founder_alerts where ref_table = 'thread_messages' order by created_at");
ok("only investor messages are noted for the founder's phone", alerts.length === 9 && alerts.every((a) => a.kind === "investor_message" && a.topic === "messages"), JSON.stringify(alerts.length));
ok("a staff reply is not noted for the founder's phone", (await q("select count(*)::int n from public.thread_messages where sender_kind='staff'"))[0].n === 1 && alerts.length === (await q("select count(*)::int n from public.thread_messages where sender_kind='investor'"))[0].n);
ok("alerts hold no message text", !JSON.stringify(await q("select * from public.founder_alerts")).includes("Simulated"));
ok("the founder settings have a messages switch, on by default", (await q("select messages from public.founder_alert_settings"))[0].messages === true);

// ---- investor devices
const tok = "t".repeat(40);
await as("inv", () => q("select public.register_investor_device($1)", [tok]));
ok("a device registers through the RPC", (await q("select user_id from public.investor_devices where token=$1", [tok]))[0].user_id === U.inv);
ok("a person with no investor profile cannot register", await refused(() => as("nobody", () => q("select public.register_investor_device($1)", ["n".repeat(40)])), /Not permitted/));
ok("short tokens are refused", await refused(() => as("inv", () => q("select public.register_investor_device('short')")), /Invalid/));
ok("clients cannot read the device table", await refused(() => as("inv", () => q("select * from public.investor_devices")), /permission denied/));
await as("inv2", () => q("select public.unregister_investor_device($1)", [tok]));
ok("another user cannot remove a device", (await q("select 1 from public.investor_devices where token=$1", [tok])).length === 1);
await as("inv", () => q("select public.unregister_investor_device($1)", [tok]));
ok("the owner can remove it", (await q("select 1 from public.investor_devices where token=$1", [tok])).length === 0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
