import { HttpError, requireRole, ok, fail, dbError } from "@/lib/admin/api";
import { SECTION_ROLES } from "@/lib/auth/roles";
import { logAudit } from "@/lib/admin/audit";

export const dynamic = "force-dynamic";

const PAGE = 1000;

// Administrators only: the research update list.
export async function GET() {
    try {
        const { admin } = await requireRole(SECTION_ROLES.subscribers);
        // Read in pages, so a download never silently stops at the database's row limit.
        const all: any[] = [];
        for (let from = 0; ; from += PAGE) {
            const { data, error } = await admin
                .from("newsletter_subscribers")
                .select("id, email, page, created_at")
                .order("created_at", { ascending: false })
                .range(from, from + PAGE - 1);
            if (error) throw dbError(error);
            all.push(...(data ?? []));
            if ((data?.length ?? 0) < PAGE) break;
        }
        return ok({ subscribers: all });
    } catch (err) {
        return fail(err);
    }
}

export async function POST(request: Request) {
    try {
        const { admin, userId } = await requireRole(SECTION_ROLES.subscribers);
        const body = await request.json().catch(() => ({}));
        const id = typeof body.id === "string" ? body.id : "";
        if (!id || body.action !== "remove") throw new HttpError("Unknown action.");
        const { error } = await admin.from("newsletter_subscribers").delete().eq("id", id);
        if (error) throw dbError(error);
        await logAudit(admin, { actorId: userId, action: "subscriber.remove", target: id });
        return ok({ ok: true });
    } catch (err) {
        return fail(err);
    }
}
