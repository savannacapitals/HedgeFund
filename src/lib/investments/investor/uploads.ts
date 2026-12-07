/** Pure (no server imports, unit-tested). What an investor may send themselves, and how its status is described to them. */
export const INVESTOR_UPLOAD_TYPES = ["identity", "proof_of_address", "source_of_funds", "entity_documents", "other"] as const;
export type InvestorUploadType = (typeof INVESTOR_UPLOAD_TYPES)[number];

export const INVESTOR_UPLOAD_LABEL: Record<InvestorUploadType, string> = {
    identity: "Identity document (passport or national ID)",
    proof_of_address: "Proof of address",
    source_of_funds: "Source of funds",
    entity_documents: "Entity documents (company, trust)",
    other: "Other supporting document",
};

export function isInvestorUploadType(v: unknown): v is InvestorUploadType {
    return typeof v === "string" && (INVESTOR_UPLOAD_TYPES as readonly string[]).includes(v);
}

export interface UploadView { status: string; review_note?: string | null }

/** Plain-language status for the investor. A rejection shows the reviewer's reason. */
export function uploadStatusCopy(d: UploadView): { label: string; tone: "good" | "bad" | "warn"; detail: string | null } {
    switch (d.status) {
        case "accepted": return { label: "Accepted", tone: "good", detail: null };
        case "rejected": return { label: "Needs a new copy", tone: "bad", detail: d.review_note ? `Reason: ${d.review_note}` : "Please send a new copy." };
        case "superseded": return { label: "Replaced", tone: "warn", detail: null };
        default: return { label: "Waiting for review", tone: "warn", detail: null };
    }
}

/** Whether to offer the upload form. The database decides again on every upload. */
export function canOfferUpload(verificationStatus: string): boolean {
    return verificationStatus !== "rejected" && verificationStatus !== "suspended";
}
