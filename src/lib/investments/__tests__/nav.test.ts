import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { formatDecimal, MoneyError } from "../calculations/money";
import { valueHolding, computeNav, holdingValue } from "../calculations/nav";
import { periodReturn, chainLink, simpleGain } from "../calculations/performance";

const vectors = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../../src/lib/investments/__tests__/vectors.json"), "utf8"));
const F = (d: Parameters<typeof formatDecimal>[0], min = 0) => formatDecimal(d, min);

test("holding valuation matches the shared vectors (PostgreSQL is tested against the same ones)", () => {
    for (const v of vectors.valuation) {
        const r = valueHolding(v.quantity, v.price, v.rate, v.originalMinor, v.functionalMinor);
        assert.equal(F(r.original, v.originalMinor), v.expectedOriginal, JSON.stringify(v));
        assert.equal(F(r.functional, v.functionalMinor), v.expectedFunctional, JSON.stringify(v));
    }
});

test("the functional value is rounded once, from unrounded inputs", () => {
    // 333.333333 x 1.23456789 = 411.5226... (-> 411.52); x 131.5 = 54115.23. Rounding 411.52 x 131.5 would give 54116.80.
    const r = valueHolding("333.333333", "1.23456789", "131.5", 2, 2);
    assert.equal(F(r.functional, 2), "54115.23");
    assert.notEqual(F(r.functional, 2), "54116.80");
});

test("valuation rejects negatives and a non-positive rate", () => {
    assert.throws(() => valueHolding("-1", "1", "1", 2, 2), MoneyError);
    assert.throws(() => valueHolding("1", "-1", "1", 2, 2), MoneyError);
    assert.throws(() => valueHolding("1", "1", "0", 2, 2), MoneyError);
});

test("NAV and NAV per unit match the shared vectors", () => {
    for (const v of vectors.nav) {
        const r = computeNav({ ledgerAssets: v.ledgerAssets, investmentsValue: v.investments, ledgerLiabilities: v.liabilities, unitsOutstanding: v.units });
        assert.equal(F(r.nav, 2), v.expectedNav, JSON.stringify(v));
        assert.equal(r.navPerUnit === null ? null : F(r.navPerUnit, 6), v.expectedPerUnit, JSON.stringify(v));
    }
});

test("NAV per unit is null with no units, and truncates (never rounds up)", () => {
    assert.equal(computeNav({ ledgerAssets: "0", investmentsValue: "100", ledgerLiabilities: "0", unitsOutstanding: "0" }).navPerUnit, null);
    assert.equal(F(computeNav({ ledgerAssets: "10", investmentsValue: "0", ledgerLiabilities: "0.01", unitsOutstanding: "3" }).navPerUnit!, 6), "3.330000");
    assert.throws(() => computeNav({ ledgerAssets: "1", investmentsValue: "1", ledgerLiabilities: "0", unitsOutstanding: "-1" }), MoneyError);
});

test("investor holding value matches the shared vectors", () => {
    for (const v of vectors.holdingValue) assert.equal(F(holdingValue(v.units, v.navPerUnit, v.minor), v.minor), v.expected, JSON.stringify(v));
});

test("period return matches the shared vectors, including zero and negative returns", () => {
    for (const v of vectors.periodReturn) assert.equal(F(periodReturn(v.start, v.end), 8), v.expected, JSON.stringify(v));
    assert.throws(() => periodReturn("0", "1"), MoneyError);
    assert.throws(() => periodReturn("-1", "1"), MoneyError);
});

test("chain-linking is exact and order independent", () => {
    // +10% then -10% is -1%, not 0
    assert.equal(F(chainLink(["0.10", "-0.10"]), 8), "-0.01000000");
    assert.equal(F(chainLink(["-0.10", "0.10"]), 8), "-0.01000000");
    assert.equal(F(chainLink(["0.05"]), 8), "0.05000000");
    assert.equal(F(chainLink(["0.1", "0.1", "0.1"]), 8), "0.33100000");
    assert.throws(() => chainLink([]), MoneyError);
    assert.throws(() => chainLink(["-1.5"]), MoneyError);
});

test("chain-linking two published periods equals the single long period (no drift)", () => {
    const a = periodReturn("100", "110"), b = periodReturn("110", "121");
    assert.equal(F(chainLink([F(a, 8), F(b, 8)]), 8), F(periodReturn("100", "121"), 8));
});

test("simple gain is a money amount, rounded to the currency", () => {
    assert.equal(F(simpleGain("2480500.00", "400000.00", 2), 2), "2080500.00");
    assert.equal(F(simpleGain("100", "150.005", 2), 2), "-50.01");
});
