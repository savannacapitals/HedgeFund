import { investmentContext, readJsonBody, callRpc } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";
import { notifyInvestorOfReply } from "@/lib/investments/investorMessagesServer";
import { ACTIONS, ActionInputError, buildArgs, isActionKey } from "@/lib/investments/actions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * One route for every Phase 3/4 admin action. It authenticates from the session cookie, validates the shape of the
 * input against the action's declared fields (src/lib/investments/actions.ts), and calls the single database
 * function that action maps to. The DATABASE decides permission and enforces every rule; this route adds none.
 * Unknown actions are 404, and there is no action that activates a fund.
 */
export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
    try {
        const { action } = await params;
        if (!isActionKey(action)) throw new InvestmentsApiError("Not found.", 404);
        const ctx = await investmentContext(request);
        const spec = ACTIONS[action];
        const body = await readJsonBody(request);
        let args: Record<string, unknown>;
        try { args = buildArgs(spec, body); } catch (e) { if (e instanceof ActionInputError) throw new InvestmentsApiError(e.message, 422); throw e; }
        const result = await callRpc<unknown>(ctx, spec.rpc, args, { noCorrelation: "noCorrelation" in spec && !!spec.noCorrelation });
        // The reply is already saved. Telling the investor's phone is best effort and never changes the outcome.
        if (action === "reply_to_thread" && typeof args.p_thread === "string") await notifyInvestorOfReply(args.p_thread);
        return json({ ok: true, message: spec.success, result });
    } catch (err) {
        return handleError(err);
    }
}
