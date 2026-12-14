import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/security/request";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PER_ADDRESS_PER_HOUR = 5;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Adds an address to the research update list.
export async function POST(request: Request) {
    const body: any = await request.json().catch(() => null);
    if (!body) return reply({ error: "Please try again." }, 400);

    // Hidden field that people never see: if it is filled in, a bot did it. Pretend it worked.
    if (typeof body.website === "string" && body.website.trim()) return reply({ ok: true });

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !EMAIL.test(email)) return reply({ error: "Please enter a valid email address." }, 400);
    let page: string | null = typeof body.page === "string" ? body.page.trim().slice(0, 200) : null;
    if (page && !page.startsWith("/")) page = null;

    try {
        const admin = createAdminClient();
        const address = clientIp(request.headers);
        const salt = process.env.ENQUIRY_HASH_SALT || "savanna-newsletter-v1";
        const ipHash = address ? createHash("sha256").update(`${salt}:${address}`).digest("hex") : null;

        if (ipHash) {
            const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
            const { count } = await admin.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", hourAgo);
            if ((count ?? 0) >= PER_ADDRESS_PER_HOUR) return reply({ error: "Too many signups from this connection. Please try again later." }, 429);
        }

        const { error } = await admin.from("newsletter_subscribers").insert({ email, page, ip_hash: ipHash });
        // Already on the list: answer the same way, so nobody can use the form to check who has signed up.
        if (error && error.code !== "23505") throw new Error(error.message);
        return reply({ ok: true });
    } catch (err: any) {
        console.error("Newsletter signup failed (has migration 00039 been run?):", err?.message || err);
        return reply({ error: "We could not sign you up just now. Please try again soon." }, 500);
    }
}
