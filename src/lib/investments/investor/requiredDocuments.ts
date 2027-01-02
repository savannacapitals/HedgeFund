/** Pure (no server imports, unit-tested). Which documents an investor must provide, and where each stands.
 *  The database holds the same rule (investment_required_document_types, migration 00051) and enforces it
 *  before verification; keep the two identical (a test reads the migration). */
export const REQUIRED_BASE = ["identity", "proof_of_address", "source_of_funds"] as const;
export const ENTITY_CATEGORIES = ["Family office", "Institutional investor"] as const;

export type RequiredType = "identity" | "proof_of_address" | "source_of_funds" | "entity_documents";

export const REQUIRED_LABEL: Record<RequiredType, string> = {
    identity: "Identity document (passport or national ID)",
    proof_of_address: "Proof of address",
    source_of_funds: "Source of funds",
    entity_documents: "Entity documents (company, trust)",
};

export function requiredTypes(category: string | null | undefined): RequiredType[] {
    const base: RequiredType[] = [...REQUIRED_BASE];
    if (category && (ENTITY_CATEGORIES as readonly string[]).includes(category)) base.push("entity_documents");
    return base;
}

export type ChecklistState = "missing" | "waiting" | "accepted" | "rejected";
export interface DocLike { document_type: string; status: string; review_note?: string | null; uploaded_at?: string | null }
export interface ChecklistItem { type: RequiredType; label: string; state: ChecklistState; note: string | null; title: string }
export interface Checklist { items: ChecklistItem[]; complete: boolean; allSent: boolean; missing: number; sent: number; accepted: number; total: number }

const STATE_COPY: Record<ChecklistState, { title: string; tone: "good" | "bad" | "warn" }> = {
    missing: { title: "Not sent yet", tone: "bad" },
    waiting: { title: "Waiting for review", tone: "warn" },
    accepted: { title: "Accepted", tone: "good" },
    rejected: { title: "Needs a new copy", tone: "bad" },
};
export function stateTone(s: ChecklistState) { return STATE_COPY[s].tone; }

/** Per required type: accepted beats waiting beats rejected beats missing. Superseded files are ignored; a newer file wins ties. */
export function buildChecklist(category: string | null | undefined, docs: DocLike[]): Checklist {
    const items: ChecklistItem[] = requiredTypes(category).map((type) => {
        const mine = docs.filter((d) => d.document_type === type && d.status !== "superseded");
        const newest = (list: DocLike[]) => [...list].sort((a, b) => String(b.uploaded_at || "").localeCompare(String(a.uploaded_at || "")))[0];
        const accepted = mine.filter((d) => d.status === "accepted");
        const waiting = mine.filter((d) => d.status === "pending_review");
        const rejected = mine.filter((d) => d.status === "rejected");
        let state: ChecklistState = "missing";
        let note: string | null = null;
        if (accepted.length) state = "accepted";
        else if (waiting.length) state = "waiting";
        else if (rejected.length) { state = "rejected"; const n = newest(rejected)?.review_note; note = n ? `Reason: ${n}` : "Please send a new copy."; }
        return { type, label: REQUIRED_LABEL[type], state, note, title: STATE_COPY[state].title };
    });
    const accepted = items.filter((i) => i.state === "accepted").length;
    const sent = items.filter((i) => i.state === "accepted" || i.state === "waiting").length;
    return { items, complete: accepted === items.length, allSent: sent === items.length, missing: items.length - sent, sent, accepted, total: items.length };
}

/** One sentence telling the investor what to do next. */
export function checklistSummary(c: Checklist): string {
    if (c.complete) return "All required documents are accepted.";
    const toSend = c.items.filter((i) => i.state === "missing" || i.state === "rejected").length;
    if (toSend > 0) return `${toSend} required ${toSend === 1 ? "document still needs" : "documents still need"} to be sent. Verification cannot be completed until every required document is accepted.`;
    return "All required documents are sent. We will let you know when each has been reviewed.";
}
