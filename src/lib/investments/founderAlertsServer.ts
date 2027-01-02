/** SERVER ONLY. Reading alerts for the founder, and sending them to their phone. */
import { createAdminClient } from "@/lib/supabase/admin";
import { parseServiceAccount, push, titleFor, type Settings } from "./founderAlerts";

type Db = ReturnType<typeof createAdminClient>;
type Row = Record<string, any>;

export async function readSettings(db: Db): Promise<Settings> {
    const { data, error } = await db.from("founder_alert_settings").select("orders, requests, signups, newsletter, messages").maybeSingle();
    if (error) throw new Error(error.message);
    return data || { orders: true, requests: true, signups: true, newsletter: false, messages: true };
}

/** Which columns describe each kind of record, and how to say them. */
const DETAILS: Record<string, { columns: string; lines: (r: Row, who: string, course: string) => (string | null | undefined)[] }> = {
    orders: { columns: "id, user_id, total_amount::text, currency, kind, status", lines: (r, who) => [who, `${r.currency} ${r.total_amount}`, `${String(r.kind || "course").replace(/_/g, " ")}, ${r.status}`] },
    manual_payments: { columns: "id, user_id, amount::text, currency, method, payer_name, provider_ref, status", lines: (r, who) => [who, `${r.currency} ${r.amount}`, r.method === "pochi" ? "M-Pesa (Pochi)" : "Bank transfer", r.payer_name && `Paid by ${r.payer_name}`, r.provider_ref && `Reference ${r.provider_ref}`, `Status: ${r.status}`] },
    contact_messages: { columns: "id, name, email, message", lines: (r) => [r.name, r.email, r.message] },
    investor_enquiries: { columns: "id, full_name, email, country, investor_category, message", lines: (r) => [r.full_name, r.email, `${r.investor_category}, ${r.country}`, r.message] },
    ai_assistance_requests: { columns: "id, user_id, platform_name, challenge", lines: (r, who) => [who, r.platform_name, r.challenge] },
    profiles: { columns: "id, full_name, email", lines: (r) => [r.full_name, r.email] },
    course_enrolments: { columns: "id, user_id, course_id", lines: (_r, who, course) => [who, course] },
    newsletter_subscribers: { columns: "id, email", lines: (r) => [r.email] },
    investor_fee_runs: { columns: "id, valuation_date", lines: (r) => [`Valuation date ${r.valuation_date}`] },
    thread_messages: { columns: "id, body", lines: (r) => [String(r.body ?? "").slice(0, 300)] },
};

export async function recentAlerts(db: Db) {
    const { data, error } = await db.from("founder_alerts").select("id, kind, ref_table, ref_id, created_at, read_at").order("created_at", { ascending: false }).limit(50);
    if (error) throw new Error(error.message);
    const alerts = (data || []) as Row[];

    const records = new Map<string, Row>();
    await Promise.all(Object.keys(DETAILS).map(async (table) => {
        const ids = alerts.filter((a) => a.ref_table === table).map((a) => a.ref_id);
        if (!ids.length) return;
        const got = await db.from(table).select(DETAILS[table].columns).in("id", ids);
        if (got.error) console.error(`Founder alerts: reading ${table} failed:`, got.error.message);
        for (const r of (got.data || []) as unknown as Row[]) records.set(`${table}:${r.id}`, r);
    }));

    const ids = (key: string) => [...new Set([...records.values()].map((r) => r[key]).filter(Boolean))];
    const people = new Map<string, string>();
    const courses = new Map<string, string>();
    if (ids("user_id").length) {
        const { data: found } = await db.from("profiles").select("id, full_name, email").in("id", ids("user_id"));
        for (const p of found || []) people.set(p.id, p.full_name ? `${p.full_name} (${p.email})` : p.email);
    }
    if (ids("course_id").length) {
        const { data: found } = await db.from("courses").select("id, title").in("id", ids("course_id"));
        for (const c of found || []) courses.set(c.id, c.title);
    }

    return alerts.map((a) => {
        const r = records.get(`${a.ref_table}:${a.ref_id}`);
        const lines = r ? DETAILS[a.ref_table].lines(r, people.get(r.user_id) || "", courses.get(r.course_id) || "").filter(Boolean) : ["Details are no longer available."];
        return { id: a.id as string, title: titleFor(a.kind), at: a.created_at as string, unread: !a.read_at, lines: lines as string[] };
    });
}

/** Sends one stored alert, once. Only to phones that belong to the founder's account today. */
export async function deliver(alertId: string): Promise<string> {
    const db = createAdminClient();
    const settings = await readSettings(db);
    const account = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT);
    if (!account) throw new Error("FIREBASE_SERVICE_ACCOUNT is missing or is not a Firebase key file.");

    const { data: alert, error } = await db.from("founder_alerts").select("kind, topic, sent_at").eq("id", alertId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!alert || alert.sent_at) return "nothing to send";
    if (!settings[alert.topic as keyof Settings]) return "switched off";

    const founder = process.env.FOUNDER_EMAIL?.trim().toLowerCase();
    if (!founder) return "no founder set";
    const { data: owner } = await db.from("profiles").select("id").eq("email", founder).eq("role", "administrator").maybeSingle();
    if (!owner) return "no founder account";
    const { data: devices } = await db.from("founder_devices").select("token").eq("user_id", owner.id);
    const tokens = (devices || []).map((d) => d.token as string);
    if (!tokens.length) return "no phone registered";

    // Claim it first, so a repeated call cannot notify twice.
    const claim = await db.from("founder_alerts").update({ sent_at: new Date().toISOString() }).eq("id", alertId).is("sent_at", null).select("id");
    if (claim.error || !claim.data?.length) return "nothing to send";

    let result;
    try {
        result = await push(account, tokens, titleFor(alert.kind));
    } catch (err) {
        await db.from("founder_alerts").update({ sent_at: null }).eq("id", alertId);
        throw err;
    }
    if (result.gone.length) await db.from("founder_devices").delete().in("token", result.gone);
    return `sent ${result.sent}, failed ${result.failed}`;
}
