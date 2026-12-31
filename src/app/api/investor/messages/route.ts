import { dbFail, investmentContext, readJsonBody, isUuid } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";
import { MESSAGE_OFFICES } from "@/lib/investments/messages";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max + 1) : "");

/**
 * An investor starts a conversation or adds to one. The route checks only the shape of the input; the database
 * decides who may write to which thread, applies the daily limits and keeps the record.
 */
export async function POST(request: Request) {
    try {
        const ctx = await investmentContext(request);
        const body = await readJsonBody(request);
        if (body.action === "open") {
            if (!isUuid(body.investorId)) throw new InvestmentsApiError("Choose who is writing.", 422);
            const office = text(body.office, 40);
            if (!(MESSAGE_OFFICES as readonly string[]).includes(office)) throw new InvestmentsApiError("Choose an office.", 422);
            const { data, error } = await ctx.supabase.rpc("open_message_thread", { p_investor: body.investorId, p_office: office, p_subject: text(body.subject, 120), p_body: text(body.body, 2000) });
            if (error) dbFail(error);
            return json({ ok: true, id: data });
        }
        if (body.action === "send") {
            if (!isUuid(body.threadId)) throw new InvestmentsApiError("Choose a conversation.", 422);
            const { error } = await ctx.supabase.rpc("send_investor_message", { p_thread: body.threadId, p_body: text(body.body, 2000) });
            if (error) dbFail(error);
            return json({ ok: true });
        }
        throw new InvestmentsApiError("Unknown action.", 404);
    } catch (err) {
        return handleError(err);
    }
}
