import { createHash, randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";
import { dbFail, isUuid, str } from "@/lib/investments/adminApi";
import { MAX_DOCUMENT_BYTES, buildStoragePath, cleanFilename, detectFileType } from "@/lib/investments/documents";
import { isInvestorUploadType } from "@/lib/investments/investor/uploads";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BUCKET = "investor-documents";

/**
 * An investor sends a verification document for THEIR OWN linked profile.
 * The profile comes from the database (auth.uid()), never from the request. Order: who/may they -> validate bytes
 * -> store (server only) -> register metadata. If registering fails, the stored object is removed again.
 */
export async function POST(request: Request) {
    let storedPath: string | null = null;
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new InvestmentsApiError("Please sign in.", 401);

        if (Number(request.headers.get("content-length") || 0) > MAX_DOCUMENT_BYTES + 64 * 1024) {
            throw new InvestmentsApiError("That file is too large. The limit is 10 MB.", 413);
        }
        const { data: slot, error: slotError } = await supabase.rpc("my_upload_profile");
        if (slotError) dbFail(slotError);
        const mine = Array.isArray(slot) ? slot[0] : slot;
        if (!mine?.profile_id) throw new InvestmentsApiError(mine?.reason || "No investor profile is linked to this login.", 403);
        if (!mine.can_upload) throw new InvestmentsApiError(mine.reason || "You cannot send documents right now.", 403);
        const profileId: string = mine.profile_id;
        if (!isUuid(profileId)) throw new InvestmentsApiError("Not found.", 404);

        let form: FormData;
        try { form = await request.formData(); } catch { throw new InvestmentsApiError("Invalid upload.", 400); }
        const file = form.get("file");
        const documentType = form.get("documentType");
        const title = str(form.get("title"), 160);
        if (!(file instanceof File)) throw new InvestmentsApiError("Choose a file.", 422);
        if (!isInvestorUploadType(documentType)) throw new InvestmentsApiError("Choose a document type.", 422);
        if (!title) throw new InvestmentsApiError("Enter a title.", 422);
        if (file.size <= 0) throw new InvestmentsApiError("That file is empty.", 422);
        if (file.size > MAX_DOCUMENT_BYTES) throw new InvestmentsApiError("That file is too large. The limit is 10 MB.", 413);

        const bytes = new Uint8Array(await file.arrayBuffer());
        const detected = detectFileType(bytes); // the file's own first bytes decide, not its name or declared type
        if (!detected) throw new InvestmentsApiError("Only PDF, PNG and JPEG files are accepted.", 422);

        const sha256 = createHash("sha256").update(bytes).digest("hex");
        const path = buildStoragePath(profileId, randomUUID(), detected.ext);
        const { error: upError } = await createAdminClient().storage.from(BUCKET).upload(path, bytes, { contentType: detected.mime, upsert: false });
        if (upError) {
            console.error("Investor self-upload failed:", upError.message);
            throw new InvestmentsApiError("The file could not be stored. Please try again.", 502);
        }
        storedPath = path;

        const { data: docId, error } = await supabase.rpc("register_my_investor_document", {
            p_document_type: documentType, p_title: title, p_storage_path: path, p_original_filename: cleanFilename(file.name),
            p_mime_type: detected.mime, p_size_bytes: file.size, p_sha256: sha256, p_correlation: randomUUID(),
        });
        if (error) dbFail(error);
        storedPath = null;
        return json({ ok: true, id: docId }, 201);
    } catch (err) {
        if (storedPath) {
            try { await createAdminClient().storage.from(BUCKET).remove([storedPath]); }
            catch (cleanupError) { console.error("Could not remove an unregistered investor upload:", storedPath, cleanupError); }
        }
        return handleError(err);
    }
}
