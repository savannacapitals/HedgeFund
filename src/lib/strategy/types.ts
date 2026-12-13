export type Department = "finance" | "academy" | "investor_relations";

export const DEPARTMENTS: { key: Department; label: string }[] = [
    { key: "finance", label: "Finance" },
    { key: "academy", label: "Academy" },
    { key: "investor_relations", label: "Investor relations" },
];

/** A reading of the platform. null = could not be read (for example, a migration has not been run yet). */
export interface Snapshot {
    /** ISO time the reading was taken */
    takenAt: string;
    dayOfMonth: number;
    daysInMonth: number;
    finance: {
        revenueMonth: number | null;
        revenuePrevMonth: number | null;
        refundsMonth: number | null;
        confirmedOrdersMonth: number | null;
        /** Orders still unpaid after 48 hours */
        pendingStale: number | null;
    };
    academy: {
        newLearnersMonth: number | null;
        newLearnersPrevMonth: number | null;
        paidEnrolmentsMonth: number | null;
        completionsMonth: number | null;
        tutoringCapacity: number;
        tutoringFilled: number | null;
        /** Tutoring members whose month ends within 7 days */
        tutoringRenewalsDue: number | null;
        killzoneMembers: number | null;
    };
    investorRelations: {
        enquiriesMonth: number | null;
        enquiriesPrevMonth: number | null;
        /** Enquiries still marked "received" after 3 days */
        enquiriesUnanswered: number | null;
        complianceOverdue: number | null;
        /** Risks scored 15 or more that have no mitigation plan yet */
        highRisksUnmitigated: number | null;
    };
}

export type Severity = "act" | "watch" | "good";

export interface SuggestedKpi {
    department: Department;
    metricKey: string;
    target: number;
}

export interface Advice {
    /** Stable id, so the same advice is the same advice tomorrow */
    id: string;
    department: Department;
    severity: Severity;
    title: string;
    /** The numbers behind it, in plain words */
    why: string;
    /** What to do differently */
    action: string;
    kpi?: SuggestedKpi;
}
