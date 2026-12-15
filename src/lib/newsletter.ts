import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/security/request";

const PER_ADDRESS_PER_HOUR = 5;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type AddResult = "added" | "throttled";

// Adds an address to the research update list. An address already on the list counts as added,
// so the answer never reveals who has signed up. Throws if the database fails.
export async function addSubscriber(email: string, page: string | null, headers: Headers): Promise<AddResult> {
    const admin = createAdminClient();
    const address = clientIp(headers);
    const salt = process.env.ENQUIRY_HASH_SALT || "savanna-newsletter-v1";
    const ipHash = address ? createHash("sha256").update(`${salt}:${address}`).digest("hex") : null;

    if (ipHash) {
        const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
        const { count } = await admin.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", hourAgo);
        if ((count ?? 0) >= PER_ADDRESS_PER_HOUR) return "throttled";
    }
    const { error } = await admin.from("newsletter_subscribers").insert({ email, page, ip_hash: ipHash });
    if (error && error.code !== "23505") throw new Error(error.message);
    return "added";
}
