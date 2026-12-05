import { investmentContext, readJsonBody, callRpc, isUuid, str } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
import { ELIGIBILITY_STATUSES } from "@/lib/investments/workflow";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        if (!isUuid(id)) throw new InvestmentsApiError("Not found.", 404);
        const ctx = await investmentContext(request);
        const body = await readJsonBody(request);
        if (typeof body.status !== "string" || !(ELIGIBILITY_STATUSES as readonly string[]).includes(body.status)) {
            throw new InvestmentsApiError("Choose a valid eligibility status.", 422);
        }
        await callRpc(ctx, "set_investor_eligibility", { p_profile_id: id, p_status: body.status, p_basis: str(body.basis, 1000) });
        return json({ ok: true });
    } catch (err) {
        return handleError(err);
    }
}
