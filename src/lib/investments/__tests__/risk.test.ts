import test from "node:test";
import assert from "node:assert/strict";
import { availableSteps, filterRisks, matrixCounts, reviewState, riskScore } from "../risk";

const T = "2026-12-08";
const r = (o: Partial<{ status: string; owner_id: string; likelihood: number; impact: number; next_review_on: string }> = {}) => ({ status: "identified", owner_id: "owner", likelihood: 3, impact: 4, next_review_on: "2027-03-01", ...o });

test("score is likelihood x impact", () => { assert.equal(riskScore(r()), 12); assert.equal(riskScore(r({ likelihood: 5, impact: 5 })), 25); });
test("review state", () => {
    assert.equal(reviewState(r({ next_review_on: "2026-12-07" }), T), "overdue");
    assert.equal(reviewState(r({ next_review_on: T }), T), "today");
    assert.equal(reviewState(r({ next_review_on: "2026-12-22" }), T), "soon");
    assert.equal(reviewState(r({ next_review_on: "2026-12-23" }), T), "later");
    assert.equal(reviewState(r({ status: "closed", next_review_on: "2020-01-01" }), T), "closed");
});
test("matrix counts live risks only", () => {
    const m = matrixCounts([r(), r(), r({ likelihood: 5, impact: 1 }), r({ status: "closed" })]);
    assert.equal(m[2][3], 2); assert.equal(m[4][0], 1);
    assert.equal(m.flat().reduce((a, b) => a + b, 0), 3);
});
test("owner records treatment; a different person accepts or closes", () => {
    const own = { userId: "owner", canManage: true, canApprove: true };
    const other = { userId: "x", canManage: true, canApprove: true };
    assert.ok(availableSteps(r(), own).treat && !availableSteps(r(), own).accept && !availableSteps(r(), own).close);
    assert.match(availableSteps(r(), own).hint || "", /different person/);
    assert.ok(!availableSteps(r(), other).treat && availableSteps(r(), other).accept && availableSteps(r(), other).close);
    assert.match(availableSteps(r(), other).hint || "", /owner can record/);
    assert.ok(!availableSteps(r({ status: "accepted" }), other).accept && availableSteps(r({ status: "accepted" }), other).close);
    assert.ok(!availableSteps(r(), { userId: "x", canManage: false, canApprove: false }).edit);
});
test("closed risks offer nothing", () => {
    const s = availableSteps(r({ status: "closed" }), { userId: "x", canManage: true, canApprove: true });
    assert.ok(!s.edit && !s.reassess && !s.treat && !s.accept && !s.close);
});
test("filters", () => {
    const rows = [r(), r({ status: "mitigating", next_review_on: "2026-12-01" }), r({ status: "mitigating" }), r({ status: "accepted", owner_id: "me" }), r({ status: "closed" })];
    assert.equal(filterRisks(rows, "attention", "me", T).length, 2);
    assert.equal(filterRisks(rows, "mine", "me", T).length, 1);
    assert.equal(filterRisks(rows, "accepted", "me", T).length, 1);
    assert.equal(filterRisks(rows, "closed", "me", T).length, 1);
    assert.equal(filterRisks(rows, "all", "me", T).length, 5);
});
