import type { Department, Snapshot } from "./types";

export interface MetricDef {
    key: string;
    department: Department;
    label: string;
    unit: "usd" | "count";
    /** higher: more is better (a target to reach). lower: less is better (a ceiling to stay under). */
    direction: "higher" | "lower";
    /** cumulative: builds up over the month, so progress is measured against the days gone. level: a reading right now. */
    kind: "cumulative" | "level";
    read: (s: Snapshot) => number | null;
}

export const METRICS: MetricDef[] = [
    { key: "revenue_month", department: "finance", label: "Confirmed revenue this month", unit: "usd", direction: "higher", kind: "cumulative", read: (s) => s.finance.revenueMonth },
    { key: "pending_stale", department: "finance", label: "Orders unpaid after 48 hours", unit: "count", direction: "lower", kind: "level", read: (s) => s.finance.pendingStale },
    { key: "refunds_month", department: "finance", label: "Refunds this month", unit: "count", direction: "lower", kind: "cumulative", read: (s) => s.finance.refundsMonth },

    { key: "new_learners_month", department: "academy", label: "New learners this month", unit: "count", direction: "higher", kind: "cumulative", read: (s) => s.academy.newLearnersMonth },
    { key: "paid_enrolments_month", department: "academy", label: "Paid enrolments this month", unit: "count", direction: "higher", kind: "cumulative", read: (s) => s.academy.paidEnrolmentsMonth },
    { key: "completions_month", department: "academy", label: "Course completions this month", unit: "count", direction: "higher", kind: "cumulative", read: (s) => s.academy.completionsMonth },
    { key: "tutoring_filled", department: "academy", label: "Tutoring places filled", unit: "count", direction: "higher", kind: "level", read: (s) => s.academy.tutoringFilled },
    { key: "killzone_members", department: "academy", label: "Killzone Journal members", unit: "count", direction: "higher", kind: "level", read: (s) => s.academy.killzoneMembers },

    { key: "enquiries_month", department: "investor_relations", label: "Investor enquiries this month", unit: "count", direction: "higher", kind: "cumulative", read: (s) => s.investorRelations.enquiriesMonth },
    { key: "enquiries_unanswered", department: "investor_relations", label: "Enquiries waiting over 3 days", unit: "count", direction: "lower", kind: "level", read: (s) => s.investorRelations.enquiriesUnanswered },
    { key: "compliance_overdue", department: "investor_relations", label: "Overdue compliance tasks", unit: "count", direction: "lower", kind: "level", read: (s) => s.investorRelations.complianceOverdue },
    { key: "high_risks_unmitigated", department: "investor_relations", label: "High risks with no plan", unit: "count", direction: "lower", kind: "level", read: (s) => s.investorRelations.highRisksUnmitigated },
];

export const METRIC_BY_KEY: Record<string, MetricDef> = Object.fromEntries(METRICS.map((m) => [m.key, m]));

export function formatValue(unit: MetricDef["unit"], v: number | null) {
    if (v === null || v === undefined) return "—";
    return unit === "usd" ? `$${Math.round(v).toLocaleString("en-US")}` : String(Math.round(v * 100) / 100);
}
