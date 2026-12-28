import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";
import { founderAccess, founderFinance } from "@/lib/investments/founderServer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
    try {
        if ((await founderAccess()) !== "ok") throw new InvestmentsApiError("Two-step sign-in is needed.", 403);
        return json(await founderFinance());
    } catch (err) {
        return handleError(err);
    }
}
