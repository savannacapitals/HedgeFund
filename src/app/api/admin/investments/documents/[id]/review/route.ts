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
        if (body.status !== "accepted" && body.status !== "rejected") throw new InvestmentsApiError("Choose accepted or rejected.", 422);
        await callRpc(ctx, "review_investor_document", { p_document_id: id, p_status: body.status, p_note: str(body.note, 2000) });
        return json({ ok: true });
    } catch (err) {
        return handleError(err);
    }
}
