/** SERVER ONLY. Tells an investor's phone that there is a reply. The notification never carries the message. */
import { createAdminClient } from "@/lib/supabase/admin";
import { parseServiceAccount, push } from "./founderAlerts";
import { REPLY_BODY, REPLY_TITLE } from "./messages";


/** Best effort: a failure here must never undo or hide the reply that was already saved. */
export async function notifyInvestorOfReply(threadId: string): Promise<string> {
    try {
        const account = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT);
        if (!account) return "push not set up";
        const db = createAdminClient();
        const { data: thread } = await db.from("message_threads").select("investor_profile_id").eq("id", threadId).maybeSingle();
        if (!thread) return "no thread";
        const { data: profile } = await db.from("investor_profiles").select("user_id").eq("id", thread.investor_profile_id).maybeSingle();
        if (!profile?.user_id) return "no investor account";
        const { data: devices } = await db.from("investor_devices").select("token").eq("user_id", profile.user_id);
        const tokens = (devices || []).map((d) => d.token as string);
        if (!tokens.length) return "no phone registered";
        const result = await push(account, tokens, REPLY_TITLE, fetch, { body: REPLY_BODY, screen: "messages", channel: "messages" });
        if (result.gone.length) await db.from("investor_devices").delete().in("token", result.gone);
        return `sent ${result.sent}`;
    } catch (err) {
        console.error("Investor reply notification failed:", err instanceof Error ? err.message : err);
        return "failed";
    }
}
