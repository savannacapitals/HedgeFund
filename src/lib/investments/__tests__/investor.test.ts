import test from "node:test";
import assert from "node:assert/strict";
import { deriveInvestorState, holdingsView, fmtReturn } from "../investor/state";

const P = (v: string) => ({ id: "p1", full_name: "A B", verification_status: v });

test("no linked profile -> not_linked", () => {
    assert.equal(deriveInvestorState([]).kind, "not_linked");
    assert.equal(deriveInvestorState(null).kind, "not_linked");
});
test("only a verified profile unlocks the portal", () => {
    for (const s of ["not_started", "in_review", "info_requested", "rejected", "suspended"]) assert.equal(deriveInvestorState([P(s)]).kind, "not_verified", s);
    assert.equal(deriveInvestorState([P("verified")]).kind, "verified");
});
test("a verified profile wins over others", () => {
    const st = deriveInvestorState([P("in_review"), { ...P("verified"), id: "p2" }]);
    assert.equal(st.kind, "verified");
    assert.equal((st as any).profile.id, "p2");
});
test("holdings: nothing operational means an honest empty state, never simulated figures", () => {
    assert.deepEqual(holdingsView([]), [{ kind: "none" }]);
    assert.deepEqual(holdingsView(null), [{ kind: "none" }]);
    assert.deepEqual(holdingsView([{ fund_id: "f", units: "10.000000", data_status: "simulated" }]), [{ kind: "none" }]);
    assert.deepEqual(holdingsView([{ fund_id: "f", units: "0.000000", data_status: "operational" }]), [{ kind: "none" }]);
    assert.deepEqual(holdingsView([{ fund_id: "f", units: "10.5", data_status: "operational" }]), [{ kind: "holding", fundId: "f", units: "10.5" }]);
});
test("return formatting works on decimal strings", () => {
    assert.equal(fmtReturn("0.01234567"), "1.23%");
    assert.equal(fmtReturn("0.5"), "50.00%");
    assert.equal(fmtReturn("1.5"), "150.00%");
    assert.equal(fmtReturn("-0.05"), "-5.00%");
    assert.equal(fmtReturn("0"), "0.00%");
    assert.equal(fmtReturn("-0.00001"), "0.00%");
    assert.equal(fmtReturn(null), "—");
    assert.equal(fmtReturn("abc"), "—");
});
