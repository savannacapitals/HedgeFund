import test from "node:test";
import assert from "node:assert/strict";
import { buildAdvice } from "../advice";
import { kpiState, monthElapsed } from "../progress";
import type { Snapshot } from "../types";

function snap(over: Partial<Snapshot> = {}): Snapshot {
    const base: Snapshot = {
        takenAt: "2026-12-20T10:00:00Z",
        dayOfMonth: 20,
        daysInMonth: 31,
        finance: { revenueMonth: 1000, revenuePrevMonth: 1000, refundsMonth: 0, confirmedOrdersMonth: 10, pendingStale: 0 },
        academy: { newLearnersMonth: 20, newLearnersPrevMonth: 20, paidEnrolmentsMonth: 5, completionsMonth: 2, tutoringCapacity: 8, tutoringFilled: 5, tutoringRenewalsDue: 0, killzoneMembers: 3 },
        investorRelations: { enquiriesMonth: 5, enquiriesPrevMonth: 5, enquiriesUnanswered: 0, complianceOverdue: 0, highRisksUnmitigated: 0 },
    };
    return { ...base, ...over };
}
const ids = (s: Snapshot) => buildAdvice(s).map((a) => a.id);

test("a calm platform gives no urgent advice", () => {
    assert.deepEqual(buildAdvice(snap()).filter((a) => a.severity === "act"), []);
});

test("stale unpaid orders, unanswered enquiries and overdue compliance are flagged with a zero target", () => {
    const s = snap();
    s.finance.pendingStale = 3;
    s.investorRelations.enquiriesUnanswered = 2;
    s.investorRelations.complianceOverdue = 1;
    const advice = buildAdvice(s);
    for (const id of ["finance-stale-pending", "ir-unanswered", "ir-compliance-overdue"]) {
        const item = advice.find((a) => a.id === id);
        assert.ok(item, id);
        assert.equal(item!.kpi!.target, 0);
        assert.equal(item!.severity, "act");
    }
});

test("revenue falling on pace is flagged, with last month as the target", () => {
    const s = snap();
    s.finance.revenueMonth = 400; // 20 days -> projects to 620 against 1000
    const a = buildAdvice(s).find((x) => x.id === "finance-revenue-down");
    assert.ok(a);
    assert.equal(a!.kpi!.target, 1000);
});

test("trends are not judged in the first week", () => {
    const s = snap({ dayOfMonth: 3 });
    s.finance.revenueMonth = 0;
    assert.ok(!ids(s).includes("finance-revenue-down"));
});

test("numbers that could not be read are skipped, never guessed", () => {
    const s = snap();
    s.finance = { revenueMonth: null, revenuePrevMonth: null, refundsMonth: null, confirmedOrdersMonth: null, pendingStale: null };
    s.academy.tutoringFilled = null;
    assert.deepEqual(ids(s).filter((i) => i.startsWith("finance") || i.startsWith("academy-tutoring")), []);
});

test("tutoring full, nearly full and quiet", () => {
    const full = snap(); full.academy.tutoringFilled = 8;
    assert.ok(ids(full).includes("academy-tutoring-full"));
    const near = snap(); near.academy.tutoringFilled = 6;
    assert.ok(ids(near).includes("academy-tutoring-nearly-full"));
    const quiet = snap(); quiet.academy.tutoringFilled = 1;
    assert.ok(ids(quiet).includes("academy-tutoring-quiet"));
});

test("urgent advice comes first", () => {
    const s = snap(); s.academy.tutoringFilled = 8; s.finance.pendingStale = 1;
    assert.equal(buildAdvice(s)[0].severity, "act");
});

test("KPI state: higher is better uses pace, lower is better is a ceiling", () => {
    const monthly = { direction: "higher", kind: "cumulative" } as const;
    assert.equal(kpiState(monthly, 100, 100, 0.5), "met");
    assert.equal(kpiState(monthly, 45, 100, 0.5), "on_track");
    assert.equal(kpiState(monthly, 20, 100, 0.5), "behind");
    const ceiling = { direction: "lower", kind: "level" } as const;
    assert.equal(kpiState(ceiling, 0, 0, 0.5), "on_track");
    assert.equal(kpiState(ceiling, 2, 0, 0.5), "behind");
    assert.equal(kpiState(monthly, null, 10, 0.5), "unknown");
    assert.equal(monthElapsed(15, 30), 0.5);
});
