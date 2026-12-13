import { HttpError, requireRole, ok, fail, dbError } from "@/lib/admin/api";
import { SECTION_ROLES } from "@/lib/auth/roles";
import { logAudit } from "@/lib/admin/audit";

export const dynamic = "force-dynamic";

const STATUSES = ["new", "read", "replied", "archived"];

// Administrators only: the messages people sent from the Contact button.
export async function GET(request: Request) {
    try {
        const { admin } = await requireRole(SECTION_ROLES.messages);
        const status = new URL(request.url).searchParams.get("status");
        let q = admin
            .from("contact_messages")
            .select("id, name, email, message, page, status, user_id, created_at, handled_at")
            .order("created_at", { ascending: false })
            .limit(200);
        if (status && STATUSES.includes(status)) q = q.eq("status", status);
        const { data, error } = await q;
        if (error) throw dbError(error);
        const { count } = await admin.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "new");
        return ok({ messages: data ?? [], unread: count ?? 0 });
    } catch (err) {
        return fail(err);
    }
}

export async function POST(request: Request) {
    try {
        const { admin, userId } = await requireRole(SECTION_ROLES.messages);
        const body = await request.json().catch(() => ({}));
        const id = typeof body.id === "string" ? body.id : "";
        const map: Record<string, string> = { read: "read", unread: "new", replied: "replied", archive: "archived" };
        const status = map[body.action];
        if (!id || !status) throw new HttpError("Unknown action.");
        const { error } = await admin
            .from("contact_messages")
            .update({ status, handled_by: userId, handled_at: new Date().toISOString() })
            .eq("id", id);
        if (error) throw dbError(error);
        await logAudit(admin, { actorId: userId, action: `message.${body.action}`, target: id });
        return ok({ ok: true });
    } catch (err) {
        return fail(err);
    }
}
