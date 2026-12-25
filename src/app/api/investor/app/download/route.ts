import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { InvestmentsApiError, handleError } from "@/lib/investments/api";
import { APP_BUCKET } from "@/lib/investments/investor/appRelease";
import { currentRelease, requireVerifiedForApp } from "@/lib/investments/investor/appReleaseServer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Checks the person is a verified investor, then redirects to a short-lived signed link to the current release. */
export async function GET() {
    try {
        await requireVerifiedForApp();
        const release = await currentRelease();
        if (!release) throw new InvestmentsApiError("The app is not available yet.", 404);
        const { data, error } = await createAdminClient().storage.from(APP_BUCKET).createSignedUrl(release.name, 120, { download: release.name });
        if (error || !data?.signedUrl) {
            console.error("App download link failed:", error?.message);
            throw new InvestmentsApiError("The app could not be retrieved.", 502);
        }
        return NextResponse.redirect(data.signedUrl, { status: 302, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
    } catch (err) {
        return handleError(err);
    }
}
