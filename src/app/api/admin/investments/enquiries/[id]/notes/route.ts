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
        const text = str(body.body, 2000);
        if (!text) throw new InvestmentsApiError("Write a note first.", 422);
        await callRpc(ctx, "add_investor_enquiry_note", { p_enquiry_id: id, p_body: text });
        return json({ ok: true }, 201);
    } catch (err) {
        return handleError(err);
    }
}
