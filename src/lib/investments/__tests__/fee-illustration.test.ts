import test from "node:test";
import assert from "node:assert/strict";
import { illustrateFees } from "../calculations/fee-illustration";

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);

test("no fees: ends where compounding alone ends", () => {
    const r = illustrateFees({ amount: 1000, years: 2, returnPct: 10, mgmtPct: 0, perfPct: 0 });
    close(r.endWithFees, 1210);
    close(r.endWithoutFees, 1210);
    close(r.totalFees, 0);
    close(r.netAnnualPct, 10);
});

test("one year with both fees", () => {
    // gain 100, management 10, performance 20% of 90 = 18, closing 1000 + 100 - 10 - 18 = 1072
    const r = illustrateFees({ amount: 1000, years: 1, returnPct: 10, mgmtPct: 1, perfPct: 20 });
    close(r.totalMgmt, 10);
    close(r.totalPerf, 18);
    close(r.endWithFees, 1072);
    close(r.shareOfGain!, 28 / 100);
});

test("no performance fee in a losing year, management fee still applies", () => {
    const r = illustrateFees({ amount: 1000, years: 1, returnPct: -5, mgmtPct: 1, perfPct: 20 });
    close(r.totalPerf, 0);
    close(r.endWithFees, 940);
    assert.equal(r.shareOfGain, null);
});

test("inputs are clamped and never produce NaN", () => {
    const r = illustrateFees({ amount: NaN, years: 999, returnPct: Infinity, mgmtPct: -3, perfPct: 500 });
    assert.equal(r.rows.length, 40);
    assert.ok(Number.isFinite(r.endWithFees) && Number.isFinite(r.netAnnualPct));
});
