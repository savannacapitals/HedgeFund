/**
 * Pure logic (no server imports, unit-tested). Turns facts the database returned into a checklist and a next action.
 * It DECIDES NOTHING about access: every button it suggests still goes through the database functions and their rules.
 */
export interface PipelineEnquiry { status: string; investor_profile_id: string | null }
export interface PipelineProfile { verification_status: string; eligibility_status: string; user_id: string | null }
export interface PipelineInput { enquiry: PipelineEnquiry | null; profile: PipelineProfile | null; acceptedDocuments: number }

export type StepKey = "review" | "qualified" | "profile" | "documents" | "eligibility" | "verified" | "linked" | "portal";
export type StepState = "done" | "current" | "todo" | "stopped";
export interface Step { key: StepKey; label: string; state: StepState; hint: string }

const QUALIFIED_OR_LATER = ["qualified", "consultation_requested", "due_diligence"];
const REVIEWED_OR_LATER = ["under_review", ...QUALIFIED_OR_LATER];

export function pipelineSteps(i: PipelineInput): Step[] {
    const e = i.enquiry, p = i.profile;
    const hasProfile = !!p;
    const ended = !!e && (e.status === "closed" || e.status === "not_proceeding") && !hasProfile;
    const done: Record<StepKey, boolean> = {
        review: hasProfile || (!!e && REVIEWED_OR_LATER.includes(e.status)),
        qualified: hasProfile || (!!e && QUALIFIED_OR_LATER.includes(e.status)),
        profile: hasProfile,
        documents: hasProfile && i.acceptedDocuments > 0,
        eligibility: !!p && p.eligibility_status === "eligible",
        verified: !!p && p.verification_status === "verified",
        linked: !!p && !!p.user_id,
        portal: !!p && p.verification_status === "verified" && !!p.user_id,
    };
    const def: [StepKey, string, string][] = [
        ["review", "Reviewed", "Start the review and contact the enquirer."],
        ["qualified", "Qualified", "Confirm the enquirer is a suitable prospect."],
        ["profile", "Investor profile created", "Create the profile from the enquiry. It does not verify anyone."],
        ["documents", "Documents received and accepted", "Upload identity and eligibility documents and review them."],
        ["eligibility", "Eligibility assessed", "Record the eligibility decision and its basis."],
        ["verified", "Verification approved", "A reviewer and then a different approver complete verification."],
        ["linked", "Login linked", "Invite the investor so they can create a login, which is linked to the profile."],
        ["portal", "Portal access ready", "Verified and linked. Figures appear once the fund is operational."],
    ];
    let currentAssigned = false;
    const blocked = !!p && (p.verification_status === "rejected" || p.verification_status === "suspended");
    return def.map(([key, label, hint]) => {
        if (done[key]) return { key, label, hint, state: "done" as StepState };
        if (ended || (blocked && key !== "linked")) return { key, label, hint, state: "stopped" as StepState };
        if (!currentAssigned) { currentAssigned = true; return { key, label, hint, state: "current" as StepState }; }
        return { key, label, hint, state: "todo" as StepState };
    });
}

export type NextAction =
    | { kind: "status"; to: "under_review" | "qualified"; label: string }
    | { kind: "create_profile"; label: string }
    | { kind: "profile_step"; label: string; anchor: "documents" | "eligibility" | "verification" | "login" };

export function nextAction(i: PipelineInput): NextAction | null {
    const cur = pipelineSteps(i).find((s) => s.state === "current");
    if (!cur) return null;
    switch (cur.key) {
        case "review": return { kind: "status", to: "under_review", label: "Start review" };
        case "qualified": return { kind: "status", to: "qualified", label: "Mark as qualified" };
        case "profile": return { kind: "create_profile", label: "Create investor profile" };
        case "documents": return { kind: "profile_step", label: "Upload and review documents", anchor: "documents" };
        case "eligibility": return { kind: "profile_step", label: "Assess eligibility", anchor: "eligibility" };
        case "verified": return { kind: "profile_step", label: "Complete verification", anchor: "verification" };
        case "linked": return { kind: "profile_step", label: "Invite to the portal", anchor: "login" };
        default: return null;
    }
}

export type FollowUpState = "none" | "overdue" | "today" | "upcoming" | "closed";
/** `today` is a YYYY-MM-DD string supplied by the caller, so this stays deterministic. */
export function followUpState(nextOn: string | null | undefined, today: string, status: string): FollowUpState {
    if (status === "closed" || status === "not_proceeding") return "closed";
    if (!nextOn) return "none";
    if (nextOn < today) return "overdue";
    return nextOn === today ? "today" : "upcoming";
}

/** Why a contact attempt or invitation failed in the mailer, reduced to what staff should do next. */
export function classifyInviteError(err: { status?: number; code?: string; message?: string } | null | undefined): "exists" | "rate_limited" | "invalid_email" | "other" {
    const msg = (err?.message || "").toLowerCase();
    if (err?.code === "email_exists" || err?.code === "user_already_exists" || /already (been )?registered|already exists|already a user/.test(msg)) return "exists";
    if (err?.status === 429 || err?.code === "over_email_send_rate_limit" || /rate limit/.test(msg)) return "rate_limited";
    if (err?.code === "email_address_invalid" || /invalid.*email|email.*invalid/.test(msg)) return "invalid_email";
    return "other";
}

/** Only same-site http(s) origins are accepted for the link inside the email. */
export function inviteRedirectBase(configured: string | undefined, requestOrigin: string): string {
    const pick = (v: string | undefined) => { try { const u = new URL(v || ""); return u.protocol === "https:" || u.protocol === "http:" ? u.origin : null; } catch { return null; } };
    return pick(configured) || pick(requestOrigin) || "";
}
