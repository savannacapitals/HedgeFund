import test from "node:test";
import assert from "node:assert/strict";
import { accountView, TIER_LABELS } from "../accountView";

const latest = { valuation_date: "2026-12-26", tier: "private_wealth", units: "100000.000000", nav_per_unit: "1.190000", currency: "KES", gross_value: "119000.00", fees_to_date: "3074.2600", net_value: "115925.74", invested: "100000.0000" };

test("fees published: shows net value, fees to date and a net gain", () => {
    const v = accountView({ active: true, latest });
    assert.equal(v.kind, "net");
    if (v.kind === "net") {
        assert.equal(v.net, "115925.74");
        assert.equal(v.fees, "3074.2600");
        assert.equal(v.gain, "15925.74");
        assert.equal(v.tier, "Savanna Private Wealth");
    }
});
test("fees active but none published for this investor yet: pending, never a gross figure", () => {
    assert.equal(accountView({ active: true, latest: null }).kind, "pending");
});
test("fund has not started fees: the gross view is used", () => {
    assert.equal(accountView({ active: false, latest: null }).kind, "gross");
});
test("invested unknown (mixed currencies): no gain is shown", () => {
    const v = accountView({ active: true, latest: { ...latest, invested: null } });
    assert.equal(v.kind === "net" && v.gain, null);
});
test("every tier in the database has a label", () => {
    assert.deepEqual(Object.keys(TIER_LABELS).sort(), ["emerging", "institutional", "private_wealth"]);
});
