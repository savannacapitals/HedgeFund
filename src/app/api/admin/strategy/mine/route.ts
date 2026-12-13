import { requireRole, ok, fail } from "@/lib/admin/api";
import { ADMIN_AREA_ROLES } from "@/lib/auth/roles";
import { METRIC_BY_KEY } from "@/lib/strategy/catalogue";
import { kpiState, monthElapsed } from "@/lib/strategy/progress";
import { currentMonthStart, takeSnapshot } from "@/lib/strategy/snapshot";

export const dynamic = "force-dynamic";

// Any staff member: the KPIs the administrator has given THEM this month, and where each stands.
export async function GET() {
    try {
        const { admin, userId } = await requireRole(ADMIN_AREA_ROLES);
        const month = currentMonthStart();
        const { data, error } = await admin
            .from("department_kpis").select("id, metric_key, target, note, department")
            .eq("owner_id", userId).eq("month", month).eq("status", "active");
        if (error) {
            console.error("department_kpis read failed:", error.message);
            return ok({ kpis: [] });
        }
        if (!data?.length) return ok({ kpis: [] });
        const snapshot = await takeSnapshot();
        const elapsed = monthElapsed(snapshot.dayOfMonth, snapshot.daysInMonth);
        return ok({
            monthElapsed: elapsed,
            kpis: data.map((r: any) => {
                const def = METRIC_BY_KEY[r.metric_key];
                const actual = def ? def.read(snapshot) : null;
                return {
                    id: r.id, department: r.department, label: def?.label ?? r.metric_key, unit: def?.unit ?? "count",
                    direction: def?.direction ?? "higher", target: Number(r.target), note: r.note, actual,
                    state: def ? kpiState(def, actual, Number(r.target), elapsed) : "unknown",
                };
            }),
        });
    } catch (err) {
        return fail(err);
    }
}
