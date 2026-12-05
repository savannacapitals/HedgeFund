import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { investmentContext, callRpc, isUuid } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError } from "@/lib/investments/api";
import { asciiFilename } from "@/lib/investments/documents";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * The database decides whether this person may download (and records that they did). Only then does
 * the server mint a 60-second signed link, and redirect to it. Storage paths are never sent to the browser.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        if (!isUuid(id)) throw new InvestmentsApiError("Not found.", 404);
        const ctx = await investmentContext(request);
        const rows = await callRpc<{ storage_bucket: string; storage_path: string; original_filename: string }[]>(ctx, "authorize_investor_document_download", { p_document_id: id });
        const loc = Array.isArray(rows) ? rows[0] : null;
        if (!loc) throw new InvestmentsApiError("Not found.", 404);

        const { data, error } = await createAdminClient()
            .storage.from(loc.storage_bucket)
            .createSignedUrl(loc.storage_path, 60, { download: asciiFilename(loc.original_filename) });
        if (error || !data?.signedUrl) {
            console.error("Signed URL failed:", error?.message);
            throw new InvestmentsApiError("The file could not be retrieved.", 502);
        }
        return NextResponse.redirect(data.signedUrl, { status: 302, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
    } catch (err) {
        return handleError(err);
    }
}
