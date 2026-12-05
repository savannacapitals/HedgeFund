import { investmentContext, readJsonBody, callRpc, isUuid, str } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        if (!isUuid(id)) throw new InvestmentsApiError("Not found.", 404);
        const ctx = await investmentContext(request);
        const body = await readJsonBody(request);
        await callRpc(ctx, "unlink_investor_profile_user", { p_profile_id: id, p_reason: str(body.reason, 500) });
        return json({ ok: true });
    } catch (err) {
        return handleError(err);
    }
}
