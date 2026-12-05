import { createClient } from "@/lib/supabase/server";
import { isInvestmentRole, type AccessSnapshot, type InvestmentRole } from "./investmentPermissions";

/**
 * SERVER ONLY. Loads what the signed-in person may do from the DATABASE, using their own session
 * (no service role). The browser never supplies a role or permission.
 */
export type InvestmentAccess =
    | { status: "anonymous" }
    | { status: "unavailable"; userId: string } // investment tables/functions not installed yet
    | { status: "ok"; userId: string; email: string | null; access: AccessSnapshot };

export async function getInvestmentAccess(): Promise<InvestmentAccess> {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser(); // verified with Supabase, not just read from the cookie
    if (!user) return { status: "anonymous" };

    const [perms, roles] = await Promise.all([supabase.rpc("my_investment_permissions"), supabase.rpc("my_investment_roles")]);
    if (perms.error || roles.error) {
        // Most likely migrations 00019+ are not applied yet. Fail closed.
        return { status: "unavailable", userId: user.id };
    }

    const roleList = Array.from(new Set((roles.data as { role: string }[]).map((r) => r.role).filter(isInvestmentRole))) as InvestmentRole[];
    // Only all-funds assignments count for the Phase 2 resources (none of them is fund-specific).
    const permissions = new Set<string>(
        (perms.data as { resource: string; action: string; fund_id: string | null }[])
            .filter((p) => p.fund_id === null)
            .map((p) => `${p.resource}:${p.action}`),
    );
    return { status: "ok", userId: user.id, email: user.email ?? null, access: { roles: roleList, permissions } };
}

/** True if the person holds any ACTIVE investment role. Never throws; used to decide whether to show the nav entry. */
export async function hasAnyInvestmentRole(): Promise<boolean> {
    try {
        const a = await getInvestmentAccess();
        return a.status === "ok" && a.access.roles.length > 0;
    } catch {
        return false;
    }
}
