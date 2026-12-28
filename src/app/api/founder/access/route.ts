import { handleError, json } from "@/lib/investments/api";
import { founderAccess } from "@/lib/investments/founderServer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** The app asks this to learn whether to offer the Finance screen. Everyone else gets 401 or 403. */
export async function GET() {
    try {
        return json({ twoStep: (await founderAccess()) === "ok" });
    } catch (err) {
        return handleError(err);
    }
}
