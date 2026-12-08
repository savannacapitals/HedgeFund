import test from "node:test";
import assert from "node:assert/strict";
import { availableSteps, dueState, filterItems } from "../compliance";

const T = "2026-12-07";
test("due state: overdue, today, soon, later, closed", () => {
    assert.equal(dueState({ status: "open", due_on: "2026-12-06" }, T), "overdue");
    assert.equal(dueState({ status: "submitted", due_on: "2026-12-07" }, T), "today");
    assert.equal(dueState({ status: "open", due_on: "2026-12-14" }, T), "soon");
    assert.equal(dueState({ status: "open", due_on: "2026-12-15" }, T), "later");
    assert.equal(dueState({ status: "completed", due_on: "2020-01-01" }, T), "closed");
    assert.equal(dueState({ status: "waived", due_on: "2020-01-01" }, T), "closed");
});
const item = (o: Partial<{ status: string; owner_id: string; submitted_by: string | null; due_on: string }> = {}) => ({ status: "open", owner_id: "owner", submitted_by: null, due_on: T, ...o });
test("only the owner can submit; others get a hint", () => {
    const manager = { userId: "m", canManage: true, canSignOff: true };
    assert.ok(!availableSteps(item(), manager).submit);
    assert.match(availableSteps(item(), manager).hint || "", /owner/);
    assert.ok(availableSteps(item(), { userId: "owner", canManage: true, canSignOff: false }).submit);
    assert.ok(!availableSteps(item(), { userId: "owner", canManage: false, canSignOff: false }).submit);
});
test("sign-off and waiver need a different person", () => {
    const s = item({ status: "submitted", submitted_by: "owner" });
    assert.ok(!availableSteps(s, { userId: "owner", canManage: true, canSignOff: true }).signOff);
    assert.ok(!availableSteps(s, { userId: "owner", canManage: true, canSignOff: true }).waive);
    assert.ok(availableSteps(s, { userId: "x", canManage: false, canSignOff: true }).signOff);
    assert.ok(availableSteps(s, { userId: "x", canManage: false, canSignOff: true }).returnBack);
    assert.ok(!availableSteps(s, { userId: "x", canManage: true, canSignOff: false }).signOff);
    assert.ok(availableSteps(item(), { userId: "x", canManage: false, canSignOff: true }).waive);
    assert.ok(!availableSteps(item(), { userId: "owner", canManage: true, canSignOff: true }).waive);
});
test("closed tasks offer nothing", () => {
    for (const st of ["completed", "waived", "cancelled"]) {
        const s = availableSteps(item({ status: st }), { userId: "owner", canManage: true, canSignOff: true });
        assert.ok(!s.submit && !s.edit && !s.cancel && !s.signOff && !s.waive && !s.returnBack);
    }
});
test("filters", () => {
    const rows = [item({ due_on: "2026-12-01" }), item({ due_on: "2027-03-01" }), item({ status: "submitted", submitted_by: "o", due_on: "2027-03-01" }), item({ status: "completed" }), item({ owner_id: "me", due_on: "2027-05-01" })];
    assert.equal(filterItems(rows, "attention", "me", T).length, 2);   // overdue + submitted
    assert.equal(filterItems(rows, "mine", "me", T).length, 1);
    assert.equal(filterItems(rows, "submitted", "me", T).length, 1);
    assert.equal(filterItems(rows, "closed", "me", T).length, 1);
    assert.equal(filterItems(rows, "all", "me", T).length, 5);
});
