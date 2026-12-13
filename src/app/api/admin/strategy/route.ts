import { HttpError, requireRole, ok, fail, dbError, text } from "@/lib/admin/api";
import { logAudit } from "@/lib/admin/audit";
import { buildAdvice } from "@/lib/strategy/advice";
import { METRIC_BY_KEY, METRICS } from "@/lib/strategy/catalogue";
import { kpiState, monthElapsed } from "@/lib/strategy/progress";
import { currentMonthStart, takeSnapshot } from "@/lib/strategy/snapshot";

export const dynamic = "force-dynamic";

/**
 * Strategy advisor. Administrators only.
 * GET: the platform reading, the advice, and every KPI with where it stands.
 * POST: assign, change or close a KPI. Every change is written to the audit log.
 */

const STAFF_ROLES = ["researcher", "editor", "finance_operator", "administrator"];

export async function GET() {
    try {
        const { admin } = await requireRole(["administrator"]);
        const snapshot = await takeSnapshot();
        const advice = buildAdvice(snapshot);
        const month = currentMonthStart();
        const elapsed = monthElapsed(snapshot.dayOfMonth, snapshot.daysInMonth);

        const { data: rows, error } = await admin
            .from("department_kpis")
            .select("id, department, metric_key, target, month, owner_id, note, advice_id, status, created_at")
            .order("month", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(200);
        const kpiTableMissing = !!error;
        if (error) console.error("department_kpis read failed (has migration 00036 been run?):", error.message);

        const ownerIds = Array.from(new Set((rows ?? []).map((r: any) => r.owner_id)));
        const { data: staff } = await admin
            .from("profiles").select("id, email, full_name, role").in("role", STAFF_ROLES).limit(200);
        const nameOf = new Map<string, any>((staff ?? []).map((p: any) => [p.id, p]));
        if (ownerIds.some((id) => !nameOf.has(id))) {
            const { data: others } = await admin.from("profiles").select("id, email, full_name, role").in("id", ownerIds);
            (others ?? []).forEach((p: any) => nameOf.set(p.id, p));
        }

        const kpis = (rows ?? []).map((r: any) => {
            const def = METRIC_BY_KEY[r.metric_key];
            const current = String(r.month).slice(0, 10) === month;
            const actual = def && current ? def.read(snapshot) : null;
            const o = nameOf.get(r.owner_id);
            return {
                id: r.id, department: r.department, metricKey: r.metric_key, label: def?.label ?? r.metric_key, unit: def?.unit ?? "count",
                direction: def?.direction ?? "higher", target: Number(r.target), month: String(r.month).slice(0, 10), current,
                status: r.status, note: r.note, adviceId: r.advice_id,
                owner: o ? { id: o.id, name: o.full_name || o.email, role: o.role } : { id: r.owner_id, name: "Unknown", role: "" },
                actual,
                state: def && current && r.status === "active" ? kpiState(def, actual, Number(r.target), elapsed) : null,
            };
        });

        return ok({
            snapshot, advice, kpis, kpiTableMissing,
            metrics: METRICS.map((m) => ({ key: m.key, department: m.department, label: m.label, unit: m.unit, direction: m.direction, current: m.read(snapshot) })),
            staff: (staff ?? []).map((p: any) => ({ id: p.id, name: p.full_name || p.email, role: p.role })),
        });
    } catch (err) {
        return fail(err);
    }
}

export async function POST(request: Request) {
    try {
        const { admin, userId } = await requireRole(["administrator"]);
        const body = await request.json().catch(() => ({}));
        const action = body.action;

        if (action === "assign") {
            const def = METRIC_BY_KEY[body.metricKey];
            if (!def) throw new HttpError("Unknown measure.");
            const target = Number(body.target);
            if (!Number.isFinite(target) || target < 0 || target > 1e9) throw new HttpError("Enter a target of zero or more.");
            const ownerId = text(body.ownerId, "Owner", { max: 64, required: true });
            const note = text(body.note, "Note", { max: 500 });
            const adviceId = text(body.adviceId, "Advice", { max: 80 });

            const { data: owner } = await admin.from("profiles").select("id, role").eq("id", ownerId).maybeSingle();
            if (!owner || !STAFF_ROLES.includes(owner.role)) throw new HttpError("KPIs can only be given to staff.");

            const { data, error } = await admin.from("department_kpis").insert({
                department: def.department, metric_key: def.key, target, month: currentMonthStart(), owner_id: ownerId,
                note: note || null, advice_id: adviceId || null, created_by: userId,
            }).select("id").single();
            if (error) throw dbError(error);
            await logAudit(admin, { actorId: userId, action: "kpi.assign", target: def.key, details: { kpiId: data.id, ownerId, target } });
            return ok({ id: data.id });
        }

        if (action === "update" || action === "close") {
            const id = text(body.id, "KPI", { max: 64, required: true });
            const patch: Record<string, any> = { updated_at: new Date().toISOString() };
            if (action === "close") patch.status = "closed";
            else {
                const target = Number(body.target);
                if (!Number.isFinite(target) || target < 0 || target > 1e9) throw new HttpError("Enter a target of zero or more.");
                patch.target = target;
            }
            const { error } = await admin.from("department_kpis").update(patch).eq("id", id);
            if (error) throw dbError(error);
            await logAudit(admin, { actorId: userId, action: `kpi.${action}`, target: id, details: patch });
            return ok({ ok: true });
        }

        throw new HttpError("Unknown action.");
    } catch (err) {
        return fail(err);
    }
}
