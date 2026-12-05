import { investmentContext, readJsonBody, callRpc, isUuid, str } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        if (!isUuid(id)) throw new InvestmentsApiError("Not found.", 404);
        const ctx = await investmentContext(request);
        const rows = await callRpc<{ profile_id: string; already_existed: boolean }[]>(ctx, "create_investor_profile_from_enquiry", { p_enquiry_id: id });
        const row = Array.isArray(rows) ? rows[0] : null;
        if (!row) throw new Error("No profile returned.");
        return json({ ok: true, profileId: row.profile_id, alreadyExisted: row.already_existed }, row.already_existed ? 200 : 201);
    } catch (err) {
        return handleError(err);
    }
}
