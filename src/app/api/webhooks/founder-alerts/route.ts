import { NextResponse } from "next/server";
import { sameSecret } from "@/lib/investments/founderAlerts";
import { deliver } from "@/lib/investments/founderAlertsServer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Called by a Supabase database webhook when a row is added to founder_alerts. */
export async function POST(request: Request) {
    if (!sameSecret(request.headers.get("x-alerts-secret"), process.env.ALERTS_WEBHOOK_SECRET)) {
        return NextResponse.json({ error: "Not allowed." }, { status: 401 });
    }
    // Only the id is taken from the request. Everything sent is read from the database.
    const body = await request.json().catch(() => null);
    const id = String(body?.record?.id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "No alert." }, { status: 400 });
    try {
        return NextResponse.json({ result: await deliver(id) });
    } catch (err) {
        console.error("Founder alert not sent:", err instanceof Error ? err.message : err);
        return NextResponse.json({ error: "Not sent." }, { status: 500 });
    }
}
