import { investmentContext, readJsonBody, callRpc, isUuid, str } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
import { isVerificationDecision } from "@/lib/investments/workflow";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        if (!isUuid(id)) throw new InvestmentsApiError("Not found.", 404);
        const ctx = await investmentContext(request);
        const body = await readJsonBody(request);
        if (!isVerificationDecision(body.decision)) throw new InvestmentsApiError("Choose a valid decision.", 422);
        const status = await callRpc<string>(ctx, "record_investor_verification", {
            p_profile_id: id,
            p_decision: body.decision,
            p_note: str(body.note, 2000),
        });
        return json({ ok: true, status });
    } catch (err) {
        return handleError(err);
    }
}
