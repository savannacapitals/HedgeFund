import { investmentContext, readJsonBody, callRpc, isUuid, str } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
    try {
        const ctx = await investmentContext(request);
        const body = await readJsonBody(request);
        if (!isUuid(body.assignmentId)) throw new InvestmentsApiError("Not found.", 404);
        await callRpc(ctx, "revoke_investment_role", { p_assignment_id: body.assignmentId, p_reason: str(body.reason, 500) });
        return json({ ok: true });
    } catch (err) {
        return handleError(err);
    }
}
