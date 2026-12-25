import { createAdminClient } from "@/lib/supabase/admin";
import { InvestmentsApiError } from "@/lib/investments/api";
import { getInvestorSession } from "./server";
import { APP_BUCKET, latestRelease, type AppRelease } from "./appRelease";

/** SERVER ONLY. The app is offered to verified investors and nobody else. */
export async function requireVerifiedForApp(): Promise<void> {
    const s = await getInvestorSession();
    if (s.status === "anonymous") throw new InvestmentsApiError("Please sign in.", 401);
    if (s.status === "unavailable") throw new InvestmentsApiError("We could not check your account. Please try again.", 503);
    if (s.state.kind !== "verified") throw new InvestmentsApiError("The app is available to verified investors.", 403);
}

export async function currentRelease(): Promise<AppRelease | null> {
    const { data, error } = await createAdminClient().storage.from(APP_BUCKET).list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } });
    if (error) {
        console.error("Listing app releases failed:", error.message);
        return null;
    }
    return latestRelease((data || []).map((f) => f.name));
}
