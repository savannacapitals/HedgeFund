import { createAdminClient } from "@/lib/supabase/admin";
import { investmentContext, readJsonBody, callRpc, isUuid, str } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
import { isInvestmentRole, ASSIGNABLE_ROLES } from "@/lib/investments/permissions/investmentPermissions";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request: Request) {
    try {
        const ctx = await investmentContext(request);
        const body = await readJsonBody(request);
        const email = str(body.email, 254)?.toLowerCase();
        if (!email || !EMAIL_RE.test(email)) throw new InvestmentsApiError("Enter the staff member’s email address.", 422);
        if (!isInvestmentRole(body.role) || !(ASSIGNABLE_ROLES as string[]).includes(body.role)) throw new InvestmentsApiError("Choose a role.", 422);

        const { data: allowed, error: permError } = await ctx.supabase.rpc("investment_has_permission", { p_resource: "access", p_action: "manage" });
        if (permError || !allowed) throw new InvestmentsApiError("You do not have permission to manage investment access.", 403);

        const { data: account } = await createAdminClient().from("profiles").select("id").eq("email", email).maybeSingle();
        if (!account) throw new InvestmentsApiError("No account exists with that email.", 404);

        const id = await callRpc<string>(ctx, "grant_investment_role", { p_user_id: account.id, p_role: body.role, p_fund_id: null });
        return json({ ok: true, id }, 201);
    } catch (err) {
        return handleError(err);
    }
}
