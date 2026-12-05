/**
 * Enquiry and verification workflows. Pure data. The DATABASE enforces these graphs (migrations
 * 00020 and 00021); this copy only decides which buttons the interface offers.
 * `__tests__/workflow.test.ts` compares the enquiry graph with the SQL so they cannot drift.
 */

export const ENQUIRY_STATUSES = [
    "received", "under_review", "qualified", "consultation_requested", "due_diligence", "not_proceeding", "closed",
] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const ENQUIRY_STATUS_LABEL: Record<EnquiryStatus, string> = {
    received: "Received",
    under_review: "Under review",
    qualified: "Qualified",
    consultation_requested: "Consultation requested",
    due_diligence: "Due diligence",
    not_proceeding: "Not proceeding",
    closed: "Closed",
};

export const ENQUIRY_TRANSITIONS: Record<EnquiryStatus, readonly EnquiryStatus[]> = {
    received: ["under_review", "not_proceeding", "closed"],
    under_review: ["qualified", "not_proceeding", "closed"],
    qualified: ["consultation_requested", "not_proceeding", "closed"],
    consultation_requested: ["due_diligence", "not_proceeding", "closed"],
    due_diligence: ["not_proceeding", "closed"],
    not_proceeding: ["under_review", "closed"],
    closed: [],
};

/** A note explaining the decision is mandatory for these targets. */
export const NOTE_REQUIRED_FOR: readonly EnquiryStatus[] = ["not_proceeding"];

export function isEnquiryStatus(v: unknown): v is EnquiryStatus {
    return typeof v === "string" && (ENQUIRY_STATUSES as readonly string[]).includes(v);
}

// ------------------------------------------------------------------ verification

export const VERIFICATION_STATUSES = ["not_started", "in_review", "info_requested", "verified", "rejected", "suspended"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
    not_started: "Not started",
    in_review: "In review",
    info_requested: "Information requested",
    verified: "Verified",
    rejected: "Rejected",
    suspended: "Suspended",
};

export const ELIGIBILITY_STATUSES = ["unassessed", "under_assessment", "eligible", "not_eligible"] as const;
export type EligibilityStatus = (typeof ELIGIBILITY_STATUSES)[number];
export const ELIGIBILITY_LABEL: Record<EligibilityStatus, string> = {
    unassessed: "Not assessed",
    under_assessment: "Under assessment",
    eligible: "Eligible",
    not_eligible: "Not eligible",
};

export const VERIFICATION_DECISIONS = [
    "start_review", "request_information", "recommend_verify", "recommend_reject", "verify", "reject", "suspend",
] as const;
export type VerificationDecision = (typeof VERIFICATION_DECISIONS)[number];

export const DECISION_LABEL: Record<VerificationDecision, string> = {
    start_review: "Start review",
    request_information: "Request information",
    recommend_verify: "Recommend verification",
    recommend_reject: "Recommend rejection",
    verify: "Verify",
    reject: "Reject",
    suspend: "Suspend",
};

/** Decisions that need investor_verification:approve. All others need :review. */
export const APPROVER_DECISIONS: readonly VerificationDecision[] = ["verify", "reject", "suspend"];

/** Which decisions make sense from each state (the database re-checks everything). */
export function availableDecisions(status: VerificationStatus): VerificationDecision[] {
    switch (status) {
        case "not_started":
        case "info_requested":
        case "rejected":
        case "suspended":
            return ["start_review"];
        case "in_review":
            return ["request_information", "recommend_verify", "recommend_reject", "verify", "reject"];
        case "verified":
            return ["suspend"];
        default:
            return [];
    }
}

export function isVerificationDecision(v: unknown): v is VerificationDecision {
    return typeof v === "string" && (VERIFICATION_DECISIONS as readonly string[]).includes(v);
}

// ------------------------------------------------------------------ documents

export const DOCUMENT_TYPES = ["identity", "proof_of_address", "source_of_funds", "entity_documents", "agreement", "statement", "other"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export const DOCUMENT_TYPE_LABEL: Record<DocumentType, string> = {
    identity: "Identity",
    proof_of_address: "Proof of address",
    source_of_funds: "Source of funds",
    entity_documents: "Entity documents",
    agreement: "Agreement",
    statement: "Statement",
    other: "Other",
};
export function isDocumentType(v: unknown): v is DocumentType {
    return typeof v === "string" && (DOCUMENT_TYPES as readonly string[]).includes(v);
}
