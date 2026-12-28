import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";
import { founderCheck } from "@/lib/investments/founderServer";
import { nairobiToday, parseBalance, parseEntry } from "@/lib/investments/founderBooks";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** The founder, after two-step sign-in. Everyone else is refused. */
async function founder(): Promise<string> {
    const found = await founderCheck();
    if (!found) throw new InvestmentsApiError("Please sign in.", 401);
    if (found.verdict === "no") throw new InvestmentsApiError("Not available.", 403);
    if (found.verdict !== "ok") throw new InvestmentsApiError("Two-step sign-in is needed.", 403);
    return found.userId;
}

function failed(error: { code?: string; message: string }): never {
    if (error.code === "23505") throw new InvestmentsApiError("That balance is already recorded for that date. Cancel it first to correct it.", 409);
    if (error.code === "42P01" || error.code === "PGRST205") throw new InvestmentsApiError("The company books are not set up in the database yet (migration 00046).", 503);
    throw new Error(error.message);
}

export async function GET() {
    try {
        await founder();
        const db = createAdminClient();
        const [entries, balances] = await Promise.all([
            db.from("company_entries").select("id, entry_date, direction, category, unit, amount::text, currency, note, voided_at")
                .order("entry_date", { ascending: false }).order("created_at", { ascending: false }).limit(200),
            db.from("company_balances").select("id, as_of, kind, unit, amount::text, currency, note, voided_at")
                .order("as_of", { ascending: false }).order("created_at", { ascending: false }).limit(100),
        ]);
        if (entries.error) failed(entries.error);
        if (balances.error) failed(balances.error);
        return json({ entries: entries.data, balances: balances.data });
    } catch (err) {
        return handleError(err);
    }
}

export async function POST(request: Request) {
    try {
        const userId = await founder();
        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        if (!body || typeof body !== "object") throw new InvestmentsApiError("Nothing was sent.");
        const db = createAdminClient();

        if (body.action === "entry" || body.action === "balance") {
            if (body.action === "entry") {
                const p = parseEntry(body, nairobiToday());
                if (!p.value) throw new InvestmentsApiError(p.error);
                const { date, ...v } = p.value;
                const { error } = await db.from("company_entries").insert({ ...v, entry_date: date, created_by: userId });
                if (error) failed(error);
            } else {
                const p = parseBalance(body, nairobiToday());
                if (!p.value) throw new InvestmentsApiError(p.error);
                const { date, ...v } = p.value;
                const { error } = await db.from("company_balances").insert({ ...v, as_of: date, created_by: userId });
                if (error) failed(error);
            }
            return json({ ok: true }, 201);
        }

        if (body.action === "cancel") {
            const table = body.table === "entries" ? "company_entries" : body.table === "balances" ? "company_balances" : null;
            const id = String(body.id ?? "");
            if (!table || !/^[0-9a-f-]{36}$/i.test(id)) throw new InvestmentsApiError("Choose a record to cancel.");
            const { data, error } = await db.from(table).update({ voided_at: new Date().toISOString(), voided_by: userId }).eq("id", id).is("voided_at", null).select("id");
            if (error) failed(error);
            if (!data?.length) throw new InvestmentsApiError("That record was not found, or is already cancelled.", 404);
            return json({ ok: true });
        }

        throw new InvestmentsApiError("Unknown action.");
    } catch (err) {
        return handleError(err);
    }
}
