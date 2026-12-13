import type { Advice, Snapshot } from "./types";

// Every threshold is named here so it is easy to see and change. None of them is a market view.
export const RULES = {
    /** Months are only compared after this many days, because the first week is too noisy to judge */
    minDaysForTrend: 7,
    /** A projected fall bigger than this against last month is flagged */
    fallThreshold: 0.2,
    tutoringNearlyFull: 0.75,
    tutoringQuietAfterDay: 10,
    tutoringQuietBelow: 0.4,
    refundShare: 0.1,
};

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const pct = (n: number) => `${Math.round(n * 100)}%`;

/** Pace this month to a full-month figure. Only meaningful after minDaysForTrend days. */
function project(valueSoFar: number, day: number, daysInMonth: number) {
    return (valueSoFar / Math.max(1, day)) * daysInMonth;
}

/**
 * Turns a platform reading into plain advice. Pure and deterministic: the same numbers always give the same advice,
 * and anything that could not be read is skipped rather than guessed. This looks at the platform's own results only,
 * it does not look at markets and it is not investment advice.
 */
export function buildAdvice(s: Snapshot): Advice[] {
    const out: Advice[] = [];
    const trendOk = s.dayOfMonth >= RULES.minDaysForTrend;
    const f = s.finance;
    const a = s.academy;
    const ir = s.investorRelations;

    // ---- Finance
    if (f.pendingStale !== null && f.pendingStale > 0) {
        out.push({
            id: "finance-stale-pending",
            department: "finance",
            severity: "act",
            title: `${f.pendingStale} unpaid ${f.pendingStale === 1 ? "order has" : "orders have"} waited over 48 hours`,
            why: "Customers who started checkout and did not finish are revenue not yet collected, or a payment that has not been matched.",
            action: "Check each one: confirm it if the money has arrived, otherwise follow up with the customer or close the order.",
            kpi: { department: "finance", metricKey: "pending_stale", target: 0 },
        });
    }
    if (trendOk && f.revenueMonth !== null && f.revenuePrevMonth !== null && f.revenuePrevMonth > 0) {
        const projected = project(f.revenueMonth, s.dayOfMonth, s.daysInMonth);
        const change = projected / f.revenuePrevMonth - 1;
        if (change <= -RULES.fallThreshold) {
            out.push({
                id: "finance-revenue-down",
                department: "finance",
                severity: "act",
                title: "Revenue is on pace to fall against last month",
                why: `${usd(f.revenueMonth)} confirmed so far. At this pace the month ends near ${usd(projected)}, ${pct(-change)} below last month's ${usd(f.revenuePrevMonth)}.`,
                action: "Find where it dropped: fewer new learners, fewer paid enrolments, or unpaid orders. Fix that step first.",
                kpi: { department: "finance", metricKey: "revenue_month", target: Math.round(f.revenuePrevMonth) },
            });
        } else if (change >= RULES.fallThreshold) {
            out.push({
                id: "finance-revenue-up",
                department: "finance",
                severity: "good",
                title: "Revenue is on pace to beat last month",
                why: `${usd(f.revenueMonth)} confirmed so far. At this pace the month ends near ${usd(projected)} against ${usd(f.revenuePrevMonth)} last month.`,
                action: "Note what changed this month and keep doing it. Set the target above last month to hold the gain.",
                kpi: { department: "finance", metricKey: "revenue_month", target: Math.round(projected) },
            });
        }
    }
    if (f.refundsMonth !== null && f.confirmedOrdersMonth !== null && f.refundsMonth >= 2 && f.refundsMonth / Math.max(1, f.confirmedOrdersMonth + f.refundsMonth) > RULES.refundShare) {
        out.push({
            id: "finance-refunds",
            department: "finance",
            severity: "watch",
            title: "Refunds are a large share of this month's paid orders",
            why: `${f.refundsMonth} refunds against ${f.confirmedOrdersMonth} confirmed orders.`,
            action: "Read the refund notes for a pattern (a course, a payment method, unclear course descriptions) and fix the cause.",
            kpi: { department: "finance", metricKey: "refunds_month", target: 1 },
        });
    }

    // ---- Academy
    if (trendOk && a.newLearnersMonth !== null && a.newLearnersPrevMonth !== null && a.newLearnersPrevMonth >= 5) {
        const projected = project(a.newLearnersMonth, s.dayOfMonth, s.daysInMonth);
        const change = projected / a.newLearnersPrevMonth - 1;
        if (change <= -0.25) {
            out.push({
                id: "academy-learners-down",
                department: "academy",
                severity: "act",
                title: "Fewer people are signing up than last month",
                why: `${a.newLearnersMonth} new learners so far. At this pace about ${Math.round(projected)} for the month against ${a.newLearnersPrevMonth} last month.`,
                action: "Put new research and a free course in front of visitors, and check the sign-up page still works end to end.",
                kpi: { department: "academy", metricKey: "new_learners_month", target: a.newLearnersPrevMonth },
            });
        }
    }
    if (trendOk && a.newLearnersMonth !== null && a.newLearnersMonth >= 10 && a.paidEnrolmentsMonth === 0) {
        out.push({
            id: "academy-no-paid",
            department: "academy",
            severity: "act",
            title: "People are signing up but nobody has bought a course",
            why: `${a.newLearnersMonth} new learners this month and no paid enrolments.`,
            action: "Review the path from sign-up to checkout: course pages, prices and the payment steps. Offer a first-course incentive if it fits.",
            kpi: { department: "academy", metricKey: "paid_enrolments_month", target: 3 },
        });
    }
    if (a.tutoringFilled !== null && a.tutoringCapacity > 0) {
        const share = a.tutoringFilled / a.tutoringCapacity;
        if (a.tutoringFilled >= a.tutoringCapacity) {
            out.push({
                id: "academy-tutoring-full",
                department: "academy",
                severity: "good",
                title: "Private tutoring is full",
                why: `All ${a.tutoringCapacity} places are taken.`,
                action: "Point everyone else to the Killzone Journal. If demand stays high, consider adding places or a second tutor.",
                kpi: { department: "academy", metricKey: "killzone_members", target: Math.max(a.killzoneMembers ?? 0, 1) + 5 },
            });
        } else if (share >= RULES.tutoringNearlyFull) {
            out.push({
                id: "academy-tutoring-nearly-full",
                department: "academy",
                severity: "good",
                title: "Private tutoring is nearly full",
                why: `${a.tutoringFilled} of ${a.tutoringCapacity} places are taken.`,
                action: "Keep the page visible until the last places go, then send the overflow to the Killzone Journal.",
            });
        } else if (s.dayOfMonth >= RULES.tutoringQuietAfterDay && share < RULES.tutoringQuietBelow) {
            out.push({
                id: "academy-tutoring-quiet",
                department: "academy",
                severity: "watch",
                title: "Private tutoring has many open places",
                why: `${a.tutoringFilled} of ${a.tutoringCapacity} places are taken and the month is ${Math.round((s.dayOfMonth / s.daysInMonth) * 100)}% gone.`,
                action: "Tell current students and course graduates about it, and link it from your best research notes.",
                kpi: { department: "academy", metricKey: "tutoring_filled", target: a.tutoringCapacity },
            });
        }
    }
    if (a.tutoringRenewalsDue !== null && a.tutoringRenewalsDue > 0) {
        out.push({
            id: "academy-tutoring-renewals",
            department: "academy",
            severity: "act",
            title: `${a.tutoringRenewalsDue} tutoring ${a.tutoringRenewalsDue === 1 ? "month ends" : "months end"} within 7 days`,
            why: "Access ends the moment the month does and renewals are by hand, so students can lapse by accident.",
            action: "Message these students now about renewing, and tell them if the place will be offered to someone else.",
        });
    }

    // ---- Investor relations
    if (ir.enquiriesUnanswered !== null && ir.enquiriesUnanswered > 0) {
        out.push({
            id: "ir-unanswered",
            department: "investor_relations",
            severity: "act",
            title: `${ir.enquiriesUnanswered} investor ${ir.enquiriesUnanswered === 1 ? "enquiry has" : "enquiries have"} waited over 3 days`,
            why: "A slow first reply is the most common way a serious enquiry is lost.",
            action: "Give each a first reply this week and set a rule: every enquiry is answered within 2 working days.",
            kpi: { department: "investor_relations", metricKey: "enquiries_unanswered", target: 0 },
        });
    }
    if (ir.complianceOverdue !== null && ir.complianceOverdue > 0) {
        out.push({
            id: "ir-compliance-overdue",
            department: "investor_relations",
            severity: "act",
            title: `${ir.complianceOverdue} compliance ${ir.complianceOverdue === 1 ? "task is" : "tasks are"} overdue`,
            why: "Missed filings and reviews are a regulatory and reputational risk, and they build up.",
            action: "Clear the overdue items first, then ask each owner to confirm their next due dates.",
            kpi: { department: "investor_relations", metricKey: "compliance_overdue", target: 0 },
        });
    }
    if (ir.highRisksUnmitigated !== null && ir.highRisksUnmitigated > 0) {
        out.push({
            id: "ir-high-risks",
            department: "investor_relations",
            severity: "act",
            title: `${ir.highRisksUnmitigated} high ${ir.highRisksUnmitigated === 1 ? "risk has" : "risks have"} no mitigation plan`,
            why: "Risks scored 15 or more on the register that are still only identified.",
            action: "Agree a mitigation plan and an owner for each one, or record a reasoned decision to accept it.",
            kpi: { department: "investor_relations", metricKey: "high_risks_unmitigated", target: 0 },
        });
    }
    if (trendOk && ir.enquiriesMonth !== null && ir.enquiriesPrevMonth !== null && ir.enquiriesPrevMonth >= 4) {
        const projected = project(ir.enquiriesMonth, s.dayOfMonth, s.daysInMonth);
        if (projected / ir.enquiriesPrevMonth - 1 <= -0.3) {
            out.push({
                id: "ir-enquiries-down",
                department: "investor_relations",
                severity: "watch",
                title: "Investor enquiries are slower than last month",
                why: `${ir.enquiriesMonth} so far, on pace for about ${Math.round(projected)} against ${ir.enquiriesPrevMonth} last month.`,
                action: "Publish more on the Investments pages and share research with the investor contacts you already have.",
                kpi: { department: "investor_relations", metricKey: "enquiries_month", target: ir.enquiriesPrevMonth },
            });
        }
    }

    const rank = { act: 0, watch: 1, good: 2 } as const;
    return out.sort((x, y) => rank[x.severity] - rank[y.severity]);
}
