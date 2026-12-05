import { createHash, randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { investmentContext, callRpc, isUuid, str } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";
import { MAX_DOCUMENT_BYTES, buildStoragePath, cleanFilename, detectFileType } from "@/lib/investments/documents";
import { isDocumentType } from "@/lib/investments/workflow";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BUCKET = "investor-documents";

/**
 * Staff upload of an investor document into the PRIVATE bucket.
 * Order matters: permission (database) -> validate bytes -> store -> register metadata.
 * If registering fails, the stored object is removed again.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    let storedPath: string | null = null;
    try {
        const { id } = await params;
        if (!isUuid(id)) throw new InvestmentsApiError("Not found.", 404);
        const ctx = await investmentContext(request);

        if (Number(request.headers.get("content-length") || 0) > MAX_DOCUMENT_BYTES + 64 * 1024) {
            throw new InvestmentsApiError("That file is too large. The limit is 10 MB.", 413);
        }
        const { data: allowed, error: permError } = await ctx.supabase.rpc("investment_has_permission", { p_resource: "investor_documents", p_action: "upload" });
        if (permError || !allowed) throw new InvestmentsApiError("You do not have permission to upload investor documents.", 403);

        let form: FormData;
        try {
            form = await request.formData();
        } catch {
            throw new InvestmentsApiError("Invalid upload.", 400);
        }
        const file = form.get("file");
        const documentType = form.get("documentType");
        const title = str(form.get("title"), 160);
        if (!(file instanceof File)) throw new InvestmentsApiError("Choose a file.", 422);
        if (!isDocumentType(documentType)) throw new InvestmentsApiError("Choose a document type.", 422);
        if (!title) throw new InvestmentsApiError("Enter a title.", 422);
        if (file.size <= 0) throw new InvestmentsApiError("That file is empty.", 422);
        if (file.size > MAX_DOCUMENT_BYTES) throw new InvestmentsApiError("That file is too large. The limit is 10 MB.", 413);

        const bytes = new Uint8Array(await file.arrayBuffer());
        const detected = detectFileType(bytes); // the first bytes decide, not the declared type or name
        if (!detected) throw new InvestmentsApiError("Only PDF, PNG and JPEG files are accepted.", 422);

        const sha256 = createHash("sha256").update(bytes).digest("hex");
        const path = buildStoragePath(id, randomUUID(), detected.ext);

        const admin = createAdminClient();
        const { error: upError } = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: detected.mime, upsert: false });
        if (upError) {
            console.error("Investor document upload failed:", upError.message);
            throw new InvestmentsApiError("The file could not be stored. Please try again.", 502);
        }
        storedPath = path;

        const docId = await callRpc<string>(ctx, "register_investor_document", {
            p_profile_id: id,
            p_document_type: documentType,
            p_title: title,
            p_storage_path: path,
            p_original_filename: cleanFilename(file.name),
            p_mime_type: detected.mime,
            p_size_bytes: file.size,
            p_sha256: sha256,
        });
        storedPath = null; // registered: keep the object
        return json({ ok: true, id: docId }, 201);
    } catch (err) {
        if (storedPath) {
            try {
                await createAdminClient().storage.from(BUCKET).remove([storedPath]);
            } catch (cleanupError) {
                console.error("Could not remove an unregistered investor document:", storedPath, cleanupError);
            }
        }
        return handleError(err);
    }
}
