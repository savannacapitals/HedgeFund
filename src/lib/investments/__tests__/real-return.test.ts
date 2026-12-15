import test from "node:test";
import assert from "node:assert/strict";
import { realReturn } from "../calculations/real-return";

const base = { amount: 1000, ratePct: 10, rateIsNet: false, taxPct: 15, inflationPct: 5, years: 1, reinvest: true };
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

test("one year: tax comes off the interest, then prices rise", () => {
    const r = realReturn(base);
    assert.ok(r.ok);
    if (!r.ok) return;
    close(r.afterTaxRatePct, 8.5);
    close(r.finalAmount, 1085);
    close(r.taxPaid, 15);
    close(r.finalInTodaysMoney, 1085 / 1.05);
    close(r.realRatePct, (1.085 / 1.05 - 1) * 100);
    assert.equal(r.losesPurchasingPower, false);
});

test("a rate already net of tax is not taxed again, and has no break-even rate", () => {
    const r = realReturn({ ...base, rateIsNet: true });
    assert.ok(r.ok);
    if (!r.ok) return;
    close(r.afterTaxRatePct, 10);
    assert.equal(r.taxPaid, 0);
    assert.equal(r.breakEvenRatePct, null);
});

test("inflation above the after-tax rate loses purchasing power", () => {
    const r = realReturn({ ...base, ratePct: 5, inflationPct: 7 });
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.losesPurchasingPower, true);
    assert.ok(r.realRatePct < 0 && r.realGain < 0);
});

test("break-even rate gives a real return of zero", () => {
    const first = realReturn(base);
    assert.ok(first.ok);
    if (!first.ok || first.breakEvenRatePct === null) return;
    const r = realReturn({ ...base, ratePct: first.breakEvenRatePct });
    assert.ok(r.ok);
    if (r.ok) close(r.realRatePct, 0);
});

test("compounding grows faster than paying interest out", () => {
    const a = realReturn({ ...base, years: 5 });
    const b = realReturn({ ...base, years: 5, reinvest: false });
    assert.ok(a.ok && b.ok);
    if (a.ok && b.ok) {
        close(b.finalAmount, 1000 * (1 + 0.085 * 5));
        assert.ok(a.finalAmount > b.finalAmount);
    }
});

test("a negative rate is not taxed", () => {
    const r = realReturn({ ...base, ratePct: -2 });
    assert.ok(r.ok);
    if (r.ok) { close(r.afterTaxRatePct, -2); assert.equal(r.taxPaid, 0); }
});

test("bad input is named, not guessed", () => {
    assert.deepEqual(realReturn({ ...base, amount: 0 }), { ok: false, problem: "amount" });
    assert.deepEqual(realReturn({ ...base, amount: NaN }), { ok: false, problem: "amount" });
    assert.deepEqual(realReturn({ ...base, ratePct: 101 }), { ok: false, problem: "rate" });
    assert.deepEqual(realReturn({ ...base, taxPct: 100 }), { ok: false, problem: "tax" });
    assert.deepEqual(realReturn({ ...base, inflationPct: NaN }), { ok: false, problem: "inflation" });
    assert.deepEqual(realReturn({ ...base, years: 0 }), { ok: false, problem: "years" });
});
