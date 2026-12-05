import { createAdminClient } from "@/lib/supabase/admin";
import { investmentContext, readJsonBody, callRpc, isUuid, str } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Links a login account to an investor profile. The account is looked up by email on the server
 * (service role, read-only, after authentication); the database then re-checks permission, that the
 * emails match, and that the actor is not linking themselves.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        if (!isUuid(id)) throw new InvestmentsApiError("Not found.", 404);
        const ctx = await investmentContext(request);
        const body = await readJsonBody(request);
        const email = str(body.email, 254)?.toLowerCase();
        if (!email || !EMAIL_RE.test(email)) throw new InvestmentsApiError("Enter the account email address.", 422);

        // Permission first, so only people allowed to link can probe which emails have accounts.
        const { data: allowed, error: permError } = await ctx.supabase.rpc("investment_has_permission", { p_resource: "investor_profiles", p_action: "link" });
        if (permError || !allowed) throw new InvestmentsApiError("You do not have permission to link investor accounts.", 403);

        const admin = createAdminClient();
        const { data: account } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
        if (!account) throw new InvestmentsApiError("No account exists with that email. The investor must register first.", 404);

        await callRpc(ctx, "link_investor_profile_user", { p_profile_id: id, p_user_id: account.id });
        return json({ ok: true });
    } catch (err) {
        return handleError(err);
    }
}
