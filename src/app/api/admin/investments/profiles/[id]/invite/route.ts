import { createAdminClient } from "@/lib/supabase/admin";
import { investmentContext, callRpc, isUuid } from "@/lib/investments/adminApi";
import { InvestmentsApiError, handleError, json } from "@/lib/investments/api";
import { classifyInviteError, inviteRedirectBase } from "@/lib/investments/pipeline";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Invites an investor to the portal.
 *   1. The database authorises it (permission, profile state, not already linked, rate limit) and returns the address.
 *      The email address is NEVER taken from the request.
 *   2. Supabase Auth sends the invitation email (service role; no new email provider). The link opens the existing
 *      "choose a password" page, so the investor sets their own password. Nobody at Savanna ever sees or sets it.
 *   3. The database records the outcome and links the new account through the normal linking rules.
 * Inviting does not verify the investor. The portal still shows data only to a verified profile with operational records.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        if (!isUuid(id)) throw new InvestmentsApiError("Not found.", 404);
        const ctx = await investmentContext(request);

        const rows = await callRpc<{ invite_email: string; invite_name: string }[]>(ctx, "authorize_investor_invitation", { p_profile_id: id });
        const target = Array.isArray(rows) ? rows[0] : null;
        if (!target?.invite_email) throw new InvestmentsApiError("Not found.", 404);

        const base = inviteRedirectBase(process.env.NEXT_PUBLIC_SITE_URL, new URL(request.url).origin);
        const admin = createAdminClient();
        const { data, error } = await admin.auth.admin.inviteUserByEmail(target.invite_email, {
            redirectTo: `${base}/reset-password/update`,
            data: { full_name: target.invite_name, invited_for: "investor_portal" },
        });

        if (!error && data?.user?.id) {
            await callRpc(ctx, "complete_investor_invitation", { p_profile_id: id, p_outcome: "sent", p_user_id: data.user.id, p_detail: "Invitation email sent" });
            return json({ ok: true, outcome: "sent", message: `Invitation emailed to ${target.invite_email}. The investor chooses their own password from the link.` });
        }

        const kind = classifyInviteError(error as { status?: number; code?: string; message?: string });
        if (kind === "exists") {
            // The person already has a login: no email is needed. Link it (the database checks the emails match).
            const { data: account } = await admin.from("profiles").select("id").eq("email", target.invite_email.toLowerCase()).maybeSingle();
            if (!account) throw new InvestmentsApiError("An account with this email exists but could not be found. Ask the investor to sign in once, then try again.", 409);
            await callRpc(ctx, "complete_investor_invitation", { p_profile_id: id, p_outcome: "account_exists", p_user_id: account.id, p_detail: "Existing account linked" });
            return json({ ok: true, outcome: "account_exists", message: "This investor already had a login, so it has been linked. They can sign in now; no email was needed." });
        }

        console.error("Investor invitation failed:", (error as { code?: string })?.code, (error as { status?: number })?.status);
        await callRpc(ctx, "complete_investor_invitation", { p_profile_id: id, p_outcome: "failed", p_detail: kind === "other" ? "The email could not be sent" : kind });
        const why = kind === "rate_limited" ? "The email service is rate-limited. Wait a few minutes and try again, or configure custom SMTP in Supabase."
            : kind === "invalid_email" ? "The email address on the profile is not accepted. Correct it and try again."
            : "The invitation email could not be sent. Check the Supabase email (SMTP) settings and try again.";
        throw new InvestmentsApiError(why, 502);
    } catch (err) {
        return handleError(err);
    }
}
