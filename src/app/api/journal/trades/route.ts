import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_TRADES = 2000;
const COLUMNS = "id, trade_date, inst, dir, entry, exit_price, size, pnl, shot_before, shot_after, why, outcome, risk, risk_pct, created_ms";

const json = (body: any, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Row in the database -> the shape the journal page uses
function toTrade(r: any) {
    return {
        id: r.id, date: String(r.trade_date), inst: r.inst, dir: r.dir, entry: Number(r.entry), exit: Number(r.exit_price), size: Number(r.size), pnl: Number(r.pnl),
        shotBefore: r.shot_before, shotAfter: r.shot_after, why: r.why || "", out: r.outcome || "",
        risk: r.risk === null ? undefined : Number(r.risk), riskPct: r.risk_pct === null ? undefined : Number(r.risk_pct), created: Number(r.created_ms),
    };
}

const num = (v: any) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e15 ? v : null);
const str = (v: any, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// A member's own journal. Row-level security means the database itself only ever returns their rows.
export async function GET() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Please sign in." }, 401);
    const { data, error } = await supabase
        .from("journal_trades").select(COLUMNS)
        .order("trade_date", { ascending: false }).order("created_ms", { ascending: false }).limit(MAX_TRADES);
    if (error) {
        console.error("journal_trades read failed (has migration 00038 been run?):", error.message);
        return json({ error: "The journal is not available just now." }, 503);
    }
    return json({ trades: (data ?? []).map(toTrade) });
}

export async function POST(request: Request) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Please sign in." }, 401);

    let b: any;
    try { b = await request.json(); } catch { return json({ error: "Please try again." }, 400); }

    const date = str(b.date, 10);
    const inst = str(b.inst, 40);
    const dir = b.dir === "Short" ? "Short" : b.dir === "Long" ? "Long" : "";
    const entry = num(b.entry), exit = num(b.exit), size = num(b.size), pnl = num(b.pnl);
    const before = str(b.shotBefore, 500), after = str(b.shotAfter, 500);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return json({ error: "Enter a valid date." }, 400);
    if (!inst) return json({ error: "Enter the instrument." }, 400);
    if (!dir) return json({ error: "Choose long or short." }, 400);
    if (entry === null || exit === null || size === null || pnl === null) return json({ error: "Entry, exit, size and result must be numbers." }, 400);
    if (!/^https?:\/\/\S{3,}$/i.test(before) || !/^https?:\/\/\S{3,}$/i.test(after)) return json({ error: "Chart links must start with http:// or https://." }, 400);

    const { count } = await supabase.from("journal_trades").select("id", { count: "exact", head: true });
    if ((count ?? 0) >= MAX_TRADES) return json({ error: "Your journal is full. Delete some old trades first." }, 409);

    const risk = b.risk === undefined ? null : num(b.risk);
    const riskPct = b.riskPct === undefined ? null : num(b.riskPct);
    const { data, error } = await supabase.from("journal_trades").insert({
        user_id: user.id, trade_date: date, inst: inst.toUpperCase(), dir, entry, exit_price: exit, size, pnl,
        shot_before: before, shot_after: after, why: str(b.why, 2000) || null, outcome: str(b.out, 2000) || null,
        risk, risk_pct: riskPct, created_ms: Number.isFinite(b.created) ? Math.trunc(b.created) : Date.now(),
    }).select(COLUMNS).single();
    if (error || !data) {
        console.error("journal_trades insert failed:", error?.message);
        return json({ error: "Could not save the trade. Please try again." }, 500);
    }
    return json({ trade: toTrade(data) });
}

export async function DELETE(request: Request) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Please sign in." }, 401);
    const id = new URL(request.url).searchParams.get("id") || "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Unknown trade." }, 400);
    const { error } = await supabase.from("journal_trades").delete().eq("id", id).eq("user_id", user.id);
    if (error) {
        console.error("journal_trades delete failed:", error.message);
        return json({ error: "Could not delete the trade." }, 500);
    }
    return json({ ok: true });
}
