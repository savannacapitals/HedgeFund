import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { shouldEnforceSingleSession } from "@/lib/security/session-policy";

/**
 * SERVER ONLY. Call right after someone signs in. For member accounts it ends every OTHER session of the same account,
 * so a login shared between people only works for whoever signed in last. Staff accounts are left alone.
 * Never throws: failing to end old sessions must not stop a genuine sign-in.
 */
export async function enforceSingleSession(supabase: SupabaseClient): Promise<void> {
    try {
        const {
            data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        const { data: profile } = await createAdminClient().from("profiles").select("role").eq("id", user.id).maybeSingle();
        if (!shouldEnforceSingleSession(profile?.role)) return;
        const { error } = await supabase.auth.signOut({ scope: "others" });
        if (error) console.error("Could not end other sessions:", error.message);
    } catch (err: any) {
        console.error("Single-session check failed:", err?.message);
    }
}
