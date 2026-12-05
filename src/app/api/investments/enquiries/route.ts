import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";
import { validateEnquiry } from "@/lib/investments/validation/investmentSchemas";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY_BYTES = 16 * 1024;
const PER_EMAIL_PER_DAY = 3;
const PER_ADDRESS_PER_HOUR = 5;

function clientAddress(request: Request): string {
    const forwarded = request.headers.get("x-forwarded-for");
    return (forwarded ? forwarded.split(",")[0] : request.headers.get("x-real-ip") || "").trim();
}

/** Salted hash used only for throttling; the raw address is never stored. */
function hashAddress(address: string): string | null {
    if (!address) return null;
    const salt = process.env.ENQUIRY_HASH_SALT || "savanna-investor-enquiry-v1";
    return createHash("sha256").update(`${salt}:${address}`).digest("hex");
}

/**
 * Receive-only investor enquiry. It records an expression of interest and nothing else:
 * no payment, no commitment, no subscription, no account. The status is always set here,
 * never taken from the browser.
 */
export async function POST(request: Request) {
    try {
        const length = Number(request.headers.get("content-length") || 0);
        if (length > MAX_BODY_BYTES) throw new InvestmentsApiError("Request too large.", 413);

        let body: Record<string, unknown>;
        try {
            const parsed = await request.json();
            body = parsed && typeof parsed === "object" ? parsed : {};
        } catch {
            throw new InvestmentsApiError("Invalid request.");
        }

        // Honeypot: real visitors never fill this. Pretend success so bots learn nothing.
        if (typeof body.website === "string" && body.website.trim() !== "") return json({ ok: true });

        const result = validateEnquiry(body);
        if (result.ok === false) {
            throw new InvestmentsApiError("Please check the highlighted fields.", 422, result.errors as Record<string, string>);
        }
        const v = result.value;

        let admin;
        try {
            admin = createAdminClient();
        } catch {
            console.error("Investments enquiry: Supabase admin credentials are not configured.");
            throw new InvestmentsApiError("Enquiries are temporarily unavailable. Please try again later.", 503);
        }

        const ipHash = hashAddress(clientAddress(request));
        const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
        const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();

        const { count: emailCount, error: emailErr } = await admin
            .from("investor_enquiries")
            .select("id", { count: "exact", head: true })
            .eq("email", v.email)
            .gte("created_at", dayAgo);
        if (emailErr) throw new Error(emailErr.message);
        if ((emailCount ?? 0) >= PER_EMAIL_PER_DAY) {
            throw new InvestmentsApiError("We already have your recent enquiries. Please allow us time to respond.", 429);
        }

        if (ipHash) {
            const { count: ipCount, error: ipErr } = await admin
                .from("investor_enquiries")
                .select("id", { count: "exact", head: true })
                .eq("ip_hash", ipHash)
                .gte("created_at", hourAgo);
            if (ipErr) throw new Error(ipErr.message);
            if ((ipCount ?? 0) >= PER_ADDRESS_PER_HOUR) {
                throw new InvestmentsApiError("Too many enquiries from this connection. Please try again later.", 429);
            }
        }

        const { error } = await admin.from("investor_enquiries").insert({
            full_name: v.fullName,
            email: v.email,
            country: v.country,
            investor_category: v.investorCategory,
            investment_interests: v.investmentInterests,
            indicative_capacity: v.indicativeCapacity,
            message: v.message,
            source: v.source,
            status: "received",
            consent_acknowledged_at: new Date().toISOString(),
            ip_hash: ipHash,
        });
        if (error) throw new Error(error.message);

        return json({ ok: true }, 201);
    } catch (err) {
        return handleError(err);
    }
}
