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
        if (body.visibility !== "internal_only" && body.visibility !== "investor_visible") throw new InvestmentsApiError("Choose a visibility.", 422);
        await callRpc(ctx, "set_investor_document_visibility", { p_document_id: id, p_visibility: body.visibility });
        return json({ ok: true });
    } catch (err) {
        return handleError(err);
    }
}
