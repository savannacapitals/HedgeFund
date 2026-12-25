import { handleError, json } from "@/lib/investments/api";
import { currentRelease, requireVerifiedForApp } from "@/lib/investments/investor/appReleaseServer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** The installed app asks this to learn whether a newer build has been released. */
export async function GET() {
    try {
        await requireVerifiedForApp();
        return json({ build: (await currentRelease())?.build ?? null });
    } catch (err) {
        return handleError(err);
    }
}
