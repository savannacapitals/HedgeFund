import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStaffAccess } from "@/lib/auth/staff";
import { handleError, InvestmentsApiError, json } from "@/lib/investments/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Marks the profile as the platform owner's own access profile, so it is never mistaken for a real investor. */
const INTERNAL_BASIS = "Internal administrator access profile. Not an investor.";

/**
 * If an unlinked profile already carries the administrator's own login email, it is linked to them and verified.
 * Gives the signed-in ADMINISTRATOR their own investor profile, already verified, so they can use the investor portal
 * themselves. The normal rule that nobody can verify their own profile still applies to every real investor.
 * This profile is flagged as internal, is written to the audit log, and holds no fund records: holdings only
 * appear if units are issued to it through the usual approved workflow.
 */
export async function POST() {
    try {
        const staff = await getStaffAccess(["administrator"]);
        if (staff.status === "anonymous") throw new InvestmentsApiError("Sign in first.", 401);
        if (staff.status !== "ok" || !staff.userId) throw new InvestmentsApiError("Only an administrator can do this.", 403);

        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        const email = user?.email?.trim().toLowerCase();
        if (!user || !email) throw new InvestmentsApiError("Your login has no email address.", 422);

        const admin = createAdminClient();
        const existing = await admin.from("investor_profiles").select("id, user_id, verification_status").or(`user_id.eq.${staff.userId},email.eq.${email}`).limit(2);
        if (existing.error) throw new Error(existing.error.message);
        if (existing.data && existing.data.length > 0) {
            // Yours = already linked to your login, or an unlinked profile that carries your own login email.
            const mine = existing.data.find((r) => r.user_id === staff.userId || r.user_id === null);
            if (mine && mine.verification_status === "verified") return json({ ok: true, already: true });
            if (mine) {
                // The administrator's own profile exists but is not verified yet: mark it verified, with the same audit trail.
                const now = new Date().toISOString();
                const up = await admin.from("investor_profiles").update({ user_id: staff.userId, verification_status: "verified", eligibility_status: "eligible", eligibility_basis: INTERNAL_BASIS, verified_at: now, verified_by: staff.userId }).eq("id", mine.id);
                if (up.error) throw new Error(up.error.message);
                await admin.from("investor_verification_events").insert({ investor_profile_id: mine.id, decision: "verify", from_status: mine.verification_status, to_status: "verified", decided_by: staff.userId, note: INTERNAL_BASIS });
                const au = await admin.rpc("investment_audit_write", { p_actor: staff.userId, p_action: mine.user_id ? "investor_profile.admin_self_verified" : "investor_profile.admin_self_linked", p_resource_type: "investor_profile", p_resource_id: mine.id, p_previous: { verification_status: mine.verification_status }, p_new: { verification_status: "verified", internal: true, user_id: staff.userId }, p_approval_ref: null, p_correlation: randomUUID() });
                if (au.error) console.error("Audit write failed for admin self verification:", au.error.message);
                return json({ ok: true });
            }
            throw new InvestmentsApiError("This email belongs to an investor profile linked to a different login. Unlink it from Admin, Investments, Investors first.", 409);
        }

        const { data: prof } = await admin.from("profiles").select("full_name").eq("id", staff.userId).maybeSingle();
        const meta = (user.user_metadata || {}) as Record<string, unknown>;
        const raw = String(prof?.full_name || meta.full_name || meta.name || "Administrator").trim();
        const fullName = raw.length >= 2 ? raw.slice(0, 120) : "Administrator";

        const now = new Date().toISOString();
        const ins = await admin.from("investor_profiles").insert({
            user_id: staff.userId,
            full_name: fullName,
            email,
            country: "Kenya",
            investor_category: "Other",
            verification_status: "verified",
            eligibility_status: "eligible",
            eligibility_basis: INTERNAL_BASIS,
            verified_at: now,
            verified_by: staff.userId,
            created_by: staff.userId,
        }).select("id").single();
        if (ins.error || !ins.data) throw new Error(ins.error?.message || "Could not create the profile.");

        await admin.from("investor_verification_events").insert({
            investor_profile_id: ins.data.id,
            decision: "verify",
            from_status: "not_started",
            to_status: "verified",
            decided_by: staff.userId,
            note: INTERNAL_BASIS,
        });
        const audit = await admin.rpc("investment_audit_write", {
            p_actor: staff.userId,
            p_action: "investor_profile.admin_self_created",
            p_resource_type: "investor_profile",
            p_resource_id: ins.data.id,
            p_previous: null,
            p_new: { verification_status: "verified", internal: true },
            p_approval_ref: null,
            p_correlation: randomUUID(),
        });
        if (audit.error) console.error("Audit write failed for admin self profile:", audit.error.message);

        return json({ ok: true });
    } catch (err) {
        return handleError(err);
    }
}
