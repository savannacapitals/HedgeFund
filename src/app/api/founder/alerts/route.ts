import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";
import { founderCheck } from "@/lib/investments/founderServer";
import { TOPICS } from "@/lib/investments/founderAlerts";
import { readSettings, recentAlerts } from "@/lib/investments/founderAlertsServer";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** The founder, signed in. Reading alerts and adding a phone also need the two-step code. */
async function founder(needCode: boolean): Promise<string> {
    const found = await founderCheck();
    if (!found) throw new InvestmentsApiError("Please sign in.", 401);
    if (found.verdict === "no") throw new InvestmentsApiError("Not available.", 403);
    if (needCode && found.verdict !== "ok") throw new InvestmentsApiError("Two-step sign-in is needed.", 403);
    return found.userId;
}

export async function GET() {
    try {
        await founder(true);
        const db = createAdminClient();
        const [alerts, settings] = await Promise.all([recentAlerts(db), readSettings(db)]);
        return json({ alerts, settings });
    } catch (err) {
        return handleError(err);
    }
}

export async function POST(request: Request) {
    try {
        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        const action = body?.action;
        // Removing a phone works on the way out, when the code may no longer be fresh.
        const userId = await founder(action !== "forget");
        const db = createAdminClient();
        const token = String(body?.token ?? "");

        if (action === "register" || action === "forget") {
            if (token.length < 20 || token.length > 4096) throw new InvestmentsApiError("That phone could not be identified.");
            const { error } = action === "register"
                ? await db.from("founder_devices").upsert({ token, user_id: userId, updated_at: new Date().toISOString() })
                : await db.from("founder_devices").delete().eq("token", token).eq("user_id", userId);
            if (error) throw new Error(error.message);
        } else if (action === "settings") {
            const changes = Object.fromEntries(Object.keys(TOPICS).filter((t) => typeof body?.[t] === "boolean").map((t) => [t, body![t]]));
            if (!Object.keys(changes).length) throw new InvestmentsApiError("Nothing to change.");
            const { error } = await db.from("founder_alert_settings").update(changes).eq("one", true);
            if (error) throw new Error(error.message);
        } else if (action === "read") {
            const { error } = await db.from("founder_alerts").update({ read_at: new Date().toISOString() }).is("read_at", null);
            if (error) throw new Error(error.message);
        } else {
            throw new InvestmentsApiError("Unknown action.");
        }
        return json({ ok: true });
    } catch (err) {
        return handleError(err);
    }
}
