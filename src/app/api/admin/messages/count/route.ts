import { requireRole, ok, fail } from "@/lib/admin/api";
import { SECTION_ROLES } from "@/lib/auth/roles";

export const dynamic = "force-dynamic";

// Just the number for the bell. Cheap: a count only, no rows.
export async function GET() {
    try {
        const { admin } = await requireRole(SECTION_ROLES.messages);
        const { count, error } = await admin.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "new");
        return ok({ unread: error ? 0 : count ?? 0 });
    } catch (err) {
        return fail(err);
    }
}
