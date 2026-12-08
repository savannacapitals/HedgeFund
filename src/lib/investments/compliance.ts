/** Pure (no server imports, unit-tested). Presentation rules for the compliance task register. The database decides everything. */
export const COMPLIANCE_CATEGORIES = ["periodic_review", "regulatory_filing", "policy_review", "training", "record_keeping", "other"] as const;
export const COMPLIANCE_CATEGORY_LABEL: Record<(typeof COMPLIANCE_CATEGORIES)[number], string> = {
    periodic_review: "Periodic review", regulatory_filing: "Filing", policy_review: "Policy review", training: "Training", record_keeping: "Record-keeping", other: "Other",
};
export const COMPLIANCE_RECURRENCES = ["none", "monthly", "quarterly", "annually"] as const;
export const COMPLIANCE_RECURRENCE_LABEL: Record<(typeof COMPLIANCE_RECURRENCES)[number], string> = { none: "Does not repeat", monthly: "Monthly", quarterly: "Quarterly", annually: "Annually" };

export interface ComplianceItemLite { status: string; owner_id: string; submitted_by: string | null; due_on: string }
export type DueState = "closed" | "overdue" | "today" | "soon" | "later";

/** Dates are ISO yyyy-mm-dd, compared as strings. "soon" is within 7 days. */
export function dueState(item: Pick<ComplianceItemLite, "status" | "due_on">, today: string): DueState {
    if (["completed", "waived", "cancelled"].includes(item.status)) return "closed";
    if (item.due_on < today) return "overdue";
    if (item.due_on === today) return "today";
    const t = Date.parse(today + "T00:00:00Z"), d = Date.parse(item.due_on + "T00:00:00Z");
    return (d - t) / 86400000 <= 7 ? "soon" : "later";
}

export interface Viewer { userId: string; canManage: boolean; canSignOff: boolean }
export interface Steps { submit: boolean; edit: boolean; cancel: boolean; signOff: boolean; returnBack: boolean; waive: boolean; hint: string | null }

/** Which buttons to show this viewer. Mirrors the database rules (owner submits; a different person signs off or waives). */
export function availableSteps(item: ComplianceItemLite, v: Viewer): Steps {
    const none: Steps = { submit: false, edit: false, cancel: false, signOff: false, returnBack: false, waive: false, hint: null };
    if (["completed", "waived", "cancelled"].includes(item.status)) return none;
    if (item.status === "open") {
        const own = item.owner_id === v.userId;
        return {
            ...none,
            submit: v.canManage && own,
            edit: v.canManage, cancel: v.canManage,
            waive: v.canSignOff && !own,
            hint: v.canManage && !own ? "Only the owner can submit this task. Reassign it if the owner has changed." : null,
        };
    }
    // submitted
    const mine = item.submitted_by === v.userId;
    return {
        ...none,
        signOff: v.canSignOff && !mine, returnBack: v.canSignOff && !mine,
        waive: v.canSignOff && item.owner_id !== v.userId,
        hint: v.canSignOff && mine ? "You submitted this task. A different person must sign it off." : null,
    };
}

export type ComplianceFilter = "attention" | "all" | "mine" | "submitted" | "closed";
export function filterItems<T extends ComplianceItemLite>(items: T[], filter: ComplianceFilter, userId: string, today: string): T[] {
    const isOpen = (i: T) => i.status === "open" || i.status === "submitted";
    switch (filter) {
        case "mine": return items.filter((i) => isOpen(i) && i.owner_id === userId);
        case "submitted": return items.filter((i) => i.status === "submitted");
        case "closed": return items.filter((i) => !isOpen(i));
        case "all": return items;
        default: return items.filter((i) => isOpen(i) && ["overdue", "today", "soon"].includes(dueState(i, today)) || i.status === "submitted");
    }
}
