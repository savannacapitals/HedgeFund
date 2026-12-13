import { createAdminClient } from "@/lib/supabase/admin";
import { tutoringCapacity } from "@/lib/tutoring/config";
import type { Snapshot } from "./types";

/** SERVER ONLY. Reads the platform's own numbers. Anything that fails to read becomes null, so the advisor skips it. */
export async function takeSnapshot(now = new Date()): Promise<Snapshot> {
    const admin = createAdminClient();
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    const monthStart = new Date(Date.UTC(y, m, 1)).toISOString();
    const prevStart = new Date(Date.UTC(y, m - 1, 1)).toISOString();
    const nowIso = now.toISOString();
    const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
    const inDays = (days: number) => new Date(now.getTime() + days * 86_400_000).toISOString();
    const today = nowIso.slice(0, 10);

    const safe = async <T,>(label: string, fn: () => Promise<T>): Promise<T | null> => {
        try {
            return await fn();
        } catch (err: any) {
            console.error(`Strategy snapshot: ${label} failed:`, err?.message || err);
            return null;
        }
    };
    const count = (table: string, build: (q: any) => any) =>
        safe(table, async () => {
            const { count: c, error } = await build(admin.from(table).select("id", { count: "exact", head: true }));
            if (error) throw error;
            return c ?? 0;
        });
    const sumOrders = (status: string, from: string, to?: string) =>
        safe("orders sum", async () => {
            let q = admin.from("orders").select("total_amount").eq("status", status).eq("currency", "USD").gte("updated_at", from).limit(5000);
            if (to) q = q.lt("updated_at", to);
            const { data, error } = await q;
            if (error) throw error;
            return (data ?? []).reduce((t: number, o: any) => t + Number(o.total_amount || 0), 0);
        });

    const [
        revenueMonth, revenuePrev, refundsMonth, confirmedOrdersMonth, pendingStale,
        newLearners, newLearnersPrev, paidEnrolments, completions, tutoringFilled, renewalsDue, killzone,
        enquiriesMonth, enquiriesPrev, enquiriesUnanswered, complianceOverdue, highRisks,
    ] = await Promise.all([
        sumOrders("confirmed", monthStart),
        sumOrders("confirmed", prevStart, monthStart),
        count("orders", (q) => q.eq("status", "refunded").gte("updated_at", monthStart)),
        count("orders", (q) => q.eq("status", "confirmed").gte("updated_at", monthStart)),
        count("orders", (q) => q.eq("status", "pending").lt("created_at", ago(2)).gte("created_at", ago(30))),

        count("profiles", (q) => q.gte("created_at", monthStart)),
        count("profiles", (q) => q.gte("created_at", prevStart).lt("created_at", monthStart)),
        count("course_enrolments", (q) => q.not("order_id", "is", null).gte("enrolled_at", monthStart)),
        count("certificates", (q) => q.gte("issued_at", monthStart)),
        safe("tutoring places", async () => {
            const { data, error } = await admin.rpc("tutoring_spots_taken");
            if (error) throw error;
            return Number(data) || 0;
        }),
        safe("tutoring renewals", async () => {
            const { data: ending, error } = await admin
                .from("tutoring_memberships").select("user_id").gt("ends_at", nowIso).lte("ends_at", inDays(7));
            if (error) throw error;
            const users = Array.from(new Set((ending ?? []).map((r: any) => r.user_id as string)));
            if (!users.length) return 0;
            const { data: later } = await admin
                .from("tutoring_memberships").select("user_id").in("user_id", users).gt("ends_at", inDays(7));
            const covered = new Set((later ?? []).map((r: any) => r.user_id as string));
            return users.filter((u) => !covered.has(u)).length;
        }),
        count("community_access", (q) => q.eq("source", "unlock_fee").or(`expires_at.is.null,expires_at.gt.${nowIso}`)),

        count("investor_enquiries", (q) => q.gte("created_at", monthStart)),
        count("investor_enquiries", (q) => q.gte("created_at", prevStart).lt("created_at", monthStart)),
        count("investor_enquiries", (q) => q.eq("status", "received").lt("created_at", ago(3))),
        count("compliance_items", (q) => q.eq("status", "open").lt("due_on", today)),
        count("risk_items", (q) => q.eq("status", "identified").gte("score", 15)),
    ]);

    return {
        takenAt: nowIso,
        dayOfMonth: now.getUTCDate(),
        daysInMonth: new Date(Date.UTC(y, m + 1, 0)).getUTCDate(),
        finance: { revenueMonth, revenuePrevMonth: revenuePrev, refundsMonth, confirmedOrdersMonth, pendingStale },
        academy: {
            newLearnersMonth: newLearners, newLearnersPrevMonth: newLearnersPrev, paidEnrolmentsMonth: paidEnrolments,
            completionsMonth: completions, tutoringCapacity: tutoringCapacity(), tutoringFilled, tutoringRenewalsDue: renewalsDue, killzoneMembers: killzone,
        },
        investorRelations: {
            enquiriesMonth, enquiriesPrevMonth: enquiriesPrev, enquiriesUnanswered, complianceOverdue, highRisksUnmitigated: highRisks,
        },
    };
}

export function currentMonthStart(now = new Date()) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
}
