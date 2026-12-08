/** Pure (no server imports, unit-tested). Presentation rules for the risk register. The database decides everything.
 *  The score is only likelihood x impact: a judgement entered by staff, not a model output. No thresholds or limits are defined here. */
export const RISK_CATEGORIES = ["market", "credit", "liquidity", "operational", "compliance", "counterparty", "technology", "reputational", "other"] as const;
export const RISK_CATEGORY_LABEL: Record<(typeof RISK_CATEGORIES)[number], string> = {
    market: "Market", credit: "Credit", liquidity: "Liquidity", operational: "Operational", compliance: "Compliance", counterparty: "Counterparty", technology: "Technology", reputational: "Reputational", other: "Other",
};
export const RATING_LABEL = ["", "1 - Very low", "2 - Low", "3 - Medium", "4 - High", "5 - Very high"] as const;

export interface RiskLite { status: string; owner_id: string; likelihood: number; impact: number; next_review_on: string }

export const riskScore = (r: Pick<RiskLite, "likelihood" | "impact">) => r.likelihood * r.impact;
export type ReviewState = "closed" | "overdue" | "today" | "soon" | "later";

export function reviewState(r: Pick<RiskLite, "status" | "next_review_on">, today: string): ReviewState {
    if (r.status === "closed") return "closed";
    if (r.next_review_on < today) return "overdue";
    if (r.next_review_on === today) return "today";
    const diff = (Date.parse(r.next_review_on + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000;
    return diff <= 14 ? "soon" : "later";
}

/** Counts of live (not closed) risks per likelihood x impact cell, as matrix[likelihood-1][impact-1]. */
export function matrixCounts(rows: Pick<RiskLite, "status" | "likelihood" | "impact">[]): number[][] {
    const m = Array.from({ length: 5 }, () => Array(5).fill(0) as number[]);
    for (const r of rows) if (r.status !== "closed" && r.likelihood >= 1 && r.likelihood <= 5 && r.impact >= 1 && r.impact <= 5) m[r.likelihood - 1][r.impact - 1]++;
    return m;
}

export interface Viewer { userId: string; canManage: boolean; canApprove: boolean }
export interface Steps { edit: boolean; reassess: boolean; treat: boolean; accept: boolean; close: boolean; hint: string | null }

/** Which controls to show. Mirrors the database rules (owner records treatment; a different person accepts or closes). */
export function availableSteps(r: Pick<RiskLite, "status" | "owner_id">, v: Viewer): Steps {
    const none: Steps = { edit: false, reassess: false, treat: false, accept: false, close: false, hint: null };
    if (r.status === "closed") return none;
    const own = r.owner_id === v.userId;
    return {
        edit: v.canManage, reassess: v.canManage,
        treat: v.canManage && own && (r.status === "identified" || r.status === "mitigating"),
        accept: v.canApprove && !own && (r.status === "identified" || r.status === "mitigating"),
        close: v.canApprove && !own,
        hint: v.canApprove && own ? "You own this risk. A different person must accept or close it." : v.canManage && !own && r.status === "identified" ? "Only the owner can record the mitigation plan." : null,
    };
}

export type RiskFilter = "attention" | "mine" | "accepted" | "all" | "closed";
export function filterRisks<T extends RiskLite>(rows: T[], f: RiskFilter, userId: string, today: string): T[] {
    const live = (r: T) => r.status !== "closed";
    switch (f) {
        case "mine": return rows.filter((r) => live(r) && r.owner_id === userId);
        case "accepted": return rows.filter((r) => r.status === "accepted");
        case "closed": return rows.filter((r) => !live(r));
        case "all": return rows;
        default: return rows.filter((r) => live(r) && (r.status === "identified" || ["overdue", "today"].includes(reviewState(r, today))));
    }
}
