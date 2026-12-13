import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/security/request";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PER_ADDRESS_PER_HOUR = 5;
const PER_EMAIL_PER_DAY = 5;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Salted hash used only for throttling; the raw address is never stored. */
function hashAddress(address: string): string | null {
    if (!address) return null;
    const salt = process.env.ENQUIRY_HASH_SALT || "savanna-contact-v1";
    return createHash("sha256").update(`${salt}:${address}`).digest("hex");
}

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

// Receives a message from the floating Contact button and stores it for the admin Messages page.
export async function POST(request: Request) {
    let body: any;
    try {
        body = await request.json();
    } catch {
        return bad("Please try again.");
    }

    // Hidden field that people never see: if it is filled in, a bot did it. Pretend it worked.
    if (typeof body.website === "string" && body.website.trim()) return NextResponse.json({ ok: true });

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    let page: string | null = typeof body.page === "string" ? body.page.trim().slice(0, 200) : null;
    if (page && !page.startsWith("/")) page = null;

    if (name.length < 2 || name.length > 100) return bad("Please enter your name.");
    if (email.length > 254 || !EMAIL.test(email)) return bad("Please enter a valid email address.");
    if (message.length < 5) return bad("Please write a short message.");
    if (message.length > 2000) return bad("Your message is too long (2,000 characters at most).");

    try {
        const admin = createAdminClient();
        const ipHash = hashAddress(clientIp(request.headers));
        const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
        const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();

        const { count: emailCount } = await admin.from("contact_messages").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", dayAgo);
        if ((emailCount ?? 0) >= PER_EMAIL_PER_DAY) return bad("We already have your recent messages. We will reply soon.", 429);
        if (ipHash) {
            const { count: ipCount } = await admin.from("contact_messages").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", hourAgo);
            if ((ipCount ?? 0) >= PER_ADDRESS_PER_HOUR) return bad("Too many messages from this connection. Please try again later.", 429);
        }

        // Link the message to the account if they are signed in (decided here, never by the browser)
        let userId: string | null = null;
        try {
            const supabase = await createClient();
            const { data } = await supabase.auth.getUser();
            userId = data.user?.id ?? null;
        } catch {
            userId = null;
        }

        const { error } = await admin.from("contact_messages").insert({ name, email, message, page, user_id: userId, ip_hash: ipHash, status: "new" });
        if (error) throw new Error(error.message);
        return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (err: any) {
        console.error("Contact message failed (has migration 00037 been run?):", err?.message || err);
        return bad("We could not send your message just now. Please try again soon.", 500);
    }
}
