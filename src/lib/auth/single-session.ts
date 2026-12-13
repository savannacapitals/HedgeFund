import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_MEMBER_SESSIONS, sessionIdFromAccessToken, shouldEnforceSingleSession } from "@/lib/security/session-policy";

/**
 * SERVER ONLY. Call right after someone signs in. For member accounts it keeps the newest MAX_MEMBER_SESSIONS sessions
 * (devices) and ends the older ones, so a login shared among many people stops working for most of them.
 * Staff accounts are left alone. Never throws: a problem here must not stop a genuine sign-in.
 * Needs the database function in supabase/migrations/00033_limit_member_sessions.sql; until that has been run it does nothing.
 */
export async function enforceSingleSession(supabase: SupabaseClient): Promise<void> {
    try {
        const {
            data: { user },
        } = await supabase.auth.getUser(); // verified with Supabase
        if (!user) return;
        const admin = createAdminClient();
        const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
        if (!shouldEnforceSingleSession(profile?.role)) return;

        const {
            data: { session },
        } = await supabase.auth.getSession();
        const sessionId = sessionIdFromAccessToken(session?.access_token);
        if (!sessionId) return;

        const { error } = await admin.rpc("limit_user_sessions", { p_user: user.id, p_current: sessionId, p_keep: MAX_MEMBER_SESSIONS });
        if (error) console.error("Could not limit sessions (has migration 00033 been run?):", error.message);
    } catch (err: any) {
        console.error("Session limit check failed:", err?.message);
    }
}
