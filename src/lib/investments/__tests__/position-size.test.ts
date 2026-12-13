import test from "node:test";
import assert from "node:assert/strict";
import { sizePosition } from "../calculations/position-size";

const base = { account: 10000, riskPct: 1, entry: 100, stop: 95, allowFractions: false };
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

test("long: risks 1% of the account and sizes to the stop", () => {
    const r = sizePosition(base);
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.direction, "long");
    close(r.riskAmount, 100);
    close(r.riskPerUnit, 5);
    assert.equal(r.units, 20);
    close(r.positionValue, 2000);
    close(r.actualLoss, 100);
    assert.equal(r.needsLeverage, false);
    assert.deepEqual(r.levels.map((l) => l.price), [105, 110, 115]);
    assert.deepEqual(r.levels.map((l) => l.gain), [100, 200, 300]);
});

test("short: levels run below the entry", () => {
    const r = sizePosition({ ...base, stop: 105 });
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.direction, "short");
    assert.deepEqual(r.levels.map((l) => l.price), [95, 90, 85]);
});

test("whole units round down so the loss never exceeds the risk amount", () => {
    const r = sizePosition({ ...base, stop: 93 }); // risk per unit 7, 100 / 7 = 14.28
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.units, 14);
    assert.ok(r.actualLoss <= r.riskAmount);
    const f = sizePosition({ ...base, stop: 93, allowFractions: true });
    assert.ok(f.ok);
    if (f.ok) close(f.actualLoss, 100);
});

test("flags a position bigger than the account", () => {
    const r = sizePosition({ ...base, stop: 99.5, riskPct: 2 });
    assert.ok(r.ok);
    if (r.ok) assert.equal(r.needsLeverage, true);
});

test("rejects unusable inputs instead of guessing", () => {
    assert.deepEqual(sizePosition({ ...base, account: 0 }), { ok: false, problem: "account" });
    assert.deepEqual(sizePosition({ ...base, riskPct: 0 }), { ok: false, problem: "risk" });
    assert.deepEqual(sizePosition({ ...base, riskPct: 101 }), { ok: false, problem: "risk" });
    assert.deepEqual(sizePosition({ ...base, entry: NaN }), { ok: false, problem: "prices" });
    assert.deepEqual(sizePosition({ ...base, stop: 100 }), { ok: false, problem: "same" });
});
