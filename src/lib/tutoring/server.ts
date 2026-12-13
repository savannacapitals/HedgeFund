import { createAdminClient } from "@/lib/supabase/admin";
import { tutoringCapacity } from "./config";

export interface TutoringStatus {
    capacity: number;
    taken: number;
    spotsLeft: number;
    full: boolean;
    /** This user's current month, if they hold one */
    membership: { startsAt: string; endsAt: string } | null;
    /** False when the places could not be counted (so the page never shows a made-up number) */
    known: boolean;
    /** True when this user is already a member (so a renewal never counts against a free place) */
    isMember: boolean;
}

/** Real numbers only: places held by paying members plus people part-way through paying. SERVER ONLY. */
export async function getTutoringStatus(userId?: string | null): Promise<TutoringStatus> {
    const admin = createAdminClient();
    const capacity = tutoringCapacity();

    let taken = 0;
    let known = true;
    const { data, error } = await admin.rpc("tutoring_spots_taken");
    if (error) {
        known = false;
        console.error("tutoring_spots_taken failed (has migration 00034 been run?):", error.message);
    }
    else taken = Number(data) || 0;

    let membership: TutoringStatus["membership"] = null;
    if (userId) {
        const { data: rows } = await admin
            .from("tutoring_memberships")
            .select("order_id, starts_at, ends_at")
            .eq("user_id", userId)
            .gt("ends_at", new Date().toISOString())
            .order("ends_at", { ascending: false });
        const ids = (rows ?? []).map((r: any) => r.order_id as string);
        if (ids.length) {
            const { data: paid } = await admin.from("orders").select("id").in("id", ids).eq("status", "confirmed");
            const ok = new Set((paid ?? []).map((o: any) => o.id as string));
            const now = Date.now();
            const live = (rows ?? []).filter((r: any) => ok.has(r.order_id));
            const current = live.find((r: any) => new Date(r.starts_at).getTime() <= now);
            const last = live[0];
            if (current && last) membership = { startsAt: current.starts_at, endsAt: last.ends_at };
        }
    }

    const spotsLeft = Math.max(0, capacity - taken);
    return { capacity, taken, spotsLeft, full: known && spotsLeft === 0, membership, isMember: !!membership, known };
}
