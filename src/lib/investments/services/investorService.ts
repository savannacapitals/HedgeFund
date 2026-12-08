import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * SERVER ONLY. Read side of Phase 2. Every query runs as the signed-in user, so row-level security
 * (staff permission, or an investor's own records) decides what comes back.
 * The service-role client is used in exactly one place: turning actor ids into email addresses for display.
 */

export interface EnquiryRow {
    id: string; full_name: string; email: string; country: string; investor_category: string;
    investment_interests: string[]; indicative_capacity: string | null; message: string | null;
    status: string; source: string; created_at: string; status_changed_at: string | null;
    status_changed_by: string | null; investor_profile_id: string | null;
    owner_id: string | null; last_contacted_at: string | null; next_follow_up_on: string | null;
}
const ENQUIRY_COLS =
    "id, full_name, email, country, investor_category, investment_interests, indicative_capacity, message, status, source, created_at, status_changed_at, status_changed_by, investor_profile_id, owner_id, last_contacted_at, next_follow_up_on";

export interface ProfileRow {
    id: string; user_id: string | null; source_enquiry_id: string | null; full_name: string; email: string; country: string;
    investor_category: string; verification_status: string; eligibility_status: string; eligibility_basis: string | null;
    verified_at: string | null; verified_by: string | null; created_by: string | null; created_at: string; updated_at: string;
}
const PROFILE_COLS =
    "id, user_id, source_enquiry_id, full_name, email, country, investor_category, verification_status, eligibility_status, eligibility_basis, verified_at, verified_by, created_by, created_at, updated_at";

export interface DocumentRow {
    id: string; investor_profile_id: string; document_type: string; title: string; original_filename: string; mime_type: string;
    size_bytes: number; sha256: string; visibility: string; status: string; uploaded_by: string | null; uploaded_at: string;
    reviewed_by: string | null; reviewed_at: string | null; review_note: string | null;
}
const DOCUMENT_COLS =
    "id, investor_profile_id, document_type, title, original_filename, mime_type, size_bytes, sha256, visibility, status, uploaded_by, uploaded_at, reviewed_by, reviewed_at, review_note";

export interface Loaded<T> { data: T; error: boolean }

export async function listEnquiries(status?: string): Promise<Loaded<EnquiryRow[]>> {
    const supabase = await createClient();
    let q = supabase.from("investor_enquiries").select(ENQUIRY_COLS).order("created_at", { ascending: false }).limit(200);
    if (status) q = q.eq("status", status);
    const { data, error } = await q;
    return { data: (data as EnquiryRow[]) || [], error: !!error };
}

export async function getEnquiry(id: string) {
    const supabase = await createClient();
    const [e, n] = await Promise.all([
        supabase.from("investor_enquiries").select(ENQUIRY_COLS).eq("id", id).maybeSingle(),
        supabase.from("investor_enquiry_notes").select("id, author_id, body, created_at").eq("enquiry_id", id).order("created_at", { ascending: true }),
    ]);
    return {
        enquiry: (e.data as EnquiryRow | null) || null,
        notes: (n.data as { id: string; author_id: string | null; body: string; created_at: string }[]) || [],
        error: !!(e.error || n.error),
    };
}

export async function listProfiles(status?: string): Promise<Loaded<ProfileRow[]>> {
    const supabase = await createClient();
    let q = supabase.from("investor_profiles").select(PROFILE_COLS).order("created_at", { ascending: false }).limit(200);
    if (status) q = q.eq("verification_status", status);
    const { data, error } = await q;
    return { data: (data as ProfileRow[]) || [], error: !!error };
}

export async function getProfileBundle(id: string) {
    const supabase = await createClient();
    const [p, ev, docs] = await Promise.all([
        supabase.from("investor_profiles").select(PROFILE_COLS).eq("id", id).maybeSingle(),
        supabase.from("investor_verification_events").select("id, decision, from_status, to_status, decided_by, note, created_at").eq("investor_profile_id", id).order("id", { ascending: true }),
        supabase.from("investor_documents").select(DOCUMENT_COLS).eq("investor_profile_id", id).order("uploaded_at", { ascending: false }),
    ]);
    return {
        profile: (p.data as ProfileRow | null) || null,
        events: (ev.data as { id: number; decision: string; from_status: string; to_status: string; decided_by: string | null; note: string | null; created_at: string }[]) || [],
        documents: (docs.data as DocumentRow[]) || [],
        error: !!(p.error || ev.error || docs.error),
    };
}

export async function listAudit(limit = 200, resourceType?: string) {
    const supabase = await createClient();
    let q = supabase
        .from("investment_audit_log")
        .select("id, occurred_at, actor_id, action, resource_type, resource_id, previous_state, new_state, approval_reference, correlation_id")
        .order("id", { ascending: false })
        .limit(Math.min(Math.max(limit, 1), 500));
    if (resourceType) q = q.eq("resource_type", resourceType);
    const { data, error } = await q;
    return {
        data: (data as {
            id: number; occurred_at: string; actor_id: string | null; action: string; resource_type: string; resource_id: string | null;
            previous_state: unknown; new_state: unknown; approval_reference: string | null; correlation_id: string | null;
        }[]) || [],
        error: !!error,
    };
}

export async function listAssignments() {
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("investment_role_assignments")
        .select("id, user_id, role, fund_id, granted_by, granted_at, revoked_at, revoked_by, revoke_reason")
        .order("granted_at", { ascending: false })
        .limit(300);
    return {
        data: (data as {
            id: string; user_id: string; role: string; fund_id: string | null; granted_by: string | null; granted_at: string;
            revoked_at: string | null; revoked_by: string | null; revoke_reason: string | null;
        }[]) || [],
        error: !!error,
    };
}

export async function overviewCounts() {
    const supabase = await createClient();
    const count = async (table: string, col?: string, val?: string) => {
        let q = supabase.from(table).select("id", { count: "exact", head: true });
        if (col && val) q = q.eq(col, val);
        const { count: c, error } = await q;
        return error ? null : c ?? 0;
    };
    const [received, underReview, pendingVerification, pendingDocs] = await Promise.all([
        count("investor_enquiries", "status", "received"),
        count("investor_enquiries", "status", "under_review"),
        count("investor_profiles", "verification_status", "in_review"),
        count("investor_documents", "status", "pending_review"),
    ]);
    return { received, underReview, pendingVerification, pendingDocs };
}

/** id -> email, for display of who did what. Server only; runs after the caller passed a permission check. */
export async function resolveActors(ids: (string | null | undefined)[]): Promise<Record<string, string>> {
    const unique = Array.from(new Set(ids.filter((x): x is string => !!x)));
    if (unique.length === 0) return {};
    try {
        const admin = createAdminClient();
        const { data } = await admin.from("profiles").select("id, email").in("id", unique);
        return Object.fromEntries(((data as { id: string; email: string }[]) || []).map((r) => [r.id, r.email]));
    } catch {
        return {};
    }
}

export async function listInvitations(profileId: string) {
    const supabase = await createClient();
    const { data } = await supabase.from("investor_invitations").select("id, outcome, detail, invited_by, created_at").eq("investor_profile_id", profileId).order("created_at", { ascending: false }).limit(20);
    return ((data as { id: string; outcome: string; detail: string | null; invited_by: string | null; created_at: string }[]) || []);
}

/** Active staff (non-investor roles) who can own a follow-up, with their email for display. */
/** Staff who can own a follow-up or task. Server only; callers have already passed a page permission check.
 *  Uses the service role because row-level security shows ordinary staff only their own assignment. */
export async function listStaffOwners(): Promise<{ id: string; email: string }[]> {
    let supabase: ReturnType<typeof createAdminClient> | Awaited<ReturnType<typeof createClient>>;
    try { supabase = createAdminClient(); } catch { supabase = await createClient(); }
    const { data } = await supabase.from("investment_role_assignments").select("user_id, role").is("revoked_at", null).neq("role", "investor").limit(300);
    const ids = Array.from(new Set(((data as { user_id: string }[]) || []).map((r) => r.user_id)));
    const names = await resolveActors(ids);
    return ids.map((id) => ({ id, email: names[id] || id.slice(0, 8) }));
}

/** How many documents are waiting for review, per profile (RLS: empty unless the caller may read documents). */
export async function pendingDocumentCounts(): Promise<Record<string, number>> {
    const supabase = await createClient();
    const { data } = await supabase.from("investor_documents").select("investor_profile_id").eq("status", "pending_review").limit(1000);
    const out: Record<string, number> = {};
    for (const r of (data as { investor_profile_id: string }[]) || []) out[r.investor_profile_id] = (out[r.investor_profile_id] || 0) + 1;
    return out;
}
