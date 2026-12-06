import { investmentContext, readJsonBody, callRpc } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";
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
        const result = await callRpc<unknown>(ctx, spec.rpc, args);
        return json({ ok: true, message: spec.success, result });
    } catch (err) {
        return handleError(err);
    }
}
