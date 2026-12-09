import test from "node:test";
import assert from "node:assert/strict";
import { truncateDecimal, allocationByType, attentionItems, chooseMode, fromScaled, holdersCount, lineGeometry, navPoints, percentChange, sharePercent, sumByCurrency, sumDecimals, toScaled } from "../dashboard";

test("decimal strings are parsed and printed exactly", () => {
    assert.equal(toScaled("1234.5678", 4), 12345678n);
    assert.equal(toScaled("0.1", 4), 1000n);
    assert.equal(toScaled("1.23456789", 4), 12345n);   // truncated, not rounded
    assert.equal(toScaled("-2.5", 2), -250n);
    assert.equal(toScaled("abc", 2), null);
    assert.equal(toScaled("1e5", 2), null);
    assert.equal(fromScaled(-250n, 2), "-2.50");
    assert.equal(fromScaled(5n, 4), "0.0005");
});
test("sums are exact where floats are not", () => {
    assert.equal(sumDecimals(["0.1", "0.2"], 2).total, "0.30");                     // 0.1 + 0.2 !== 0.3 with floats
    assert.equal(sumDecimals(["9007199254740993.01", "1.00"], 2).total, "9007199254740994.01");
    assert.deepEqual(sumDecimals(["1.00", "x", null], 2), { total: "1.00", skipped: 2 });
});
test("percent change and share use integer maths and truncate", () => {
    assert.equal(percentChange("10.000000", "10.125000"), "1.25");
    assert.equal(percentChange("10", "9"), "-10.00");
    assert.equal(percentChange("0", "5"), null);
    assert.equal(percentChange(null, "5"), null);
    assert.equal(sharePercent("1", "3"), "33.3");
    assert.equal(sharePercent("5", "0"), null);
});
test("currencies are never added together", () => {
    const r = sumByCurrency([{ currency: "kes", amount: "100.10" }, { currency: "KES", amount: "0.20" }, { currency: "USD", amount: "5.00" }, { currency: "", amount: "9" }, { currency: "USD", amount: "bad" }]);
    assert.deepEqual(r, [{ currency: "KES", total: "100.30", count: 2 }, { currency: "USD", total: "5.00", count: 1 }]);
    assert.deepEqual(sumByCurrency([]), []);
});
test("nav points are sorted and unreadable rows dropped", () => {
    const p = navPoints([{ valuation_date: "2026-03-01", nav: "200.0000", nav_per_unit: "10.5", units_outstanding: "19" }, { valuation_date: "2026-01-01", nav: "100.0000", nav_per_unit: null }, { valuation_date: "2026-02-01", nav: "oops" }]);
    assert.deepEqual(p.map((x) => x.date), ["2026-01-01", "2026-03-01"]);
    assert.equal(p[0].navPerUnit, null);
});
test("mode: operational when any exists, otherwise simulated; an explicit request wins", () => {
    assert.equal(chooseMode(undefined, 0), "simulated");
    assert.equal(chooseMode(undefined, 2), "operational");
    assert.equal(chooseMode("simulated", 2), "simulated");
    assert.equal(chooseMode("nonsense", 0), "simulated");
});
test("allocation groups by instrument type, sorted, with truncated percentages", () => {
    const a = allocationByType([{ instrument_id: "a", value_functional: "600.0000" }, { instrument_id: "b", value_functional: "300.0000" }, { instrument_id: "c", value_functional: "100.0000" }, { instrument_id: "z", value_functional: "x" }], { a: "equity", b: "fixed_income", c: "equity" });
    assert.deepEqual(a.map((s) => [s.type, s.value, s.percent]), [["equity", "700.0000", "70.0"], ["fixed_income", "300.0000", "30.0"]]);
    assert.deepEqual(allocationByType([], {}), []);
});
test("holders counts investors with positive units", () => {
    assert.equal(holdersCount([{ investor_profile_id: "a", units: "10.000000" }, { investor_profile_id: "a", units: "-10.000000" }, { investor_profile_id: "b", units: "1.5" }, { investor_profile_id: "c", units: "bad" }]), 1);
});
test("attention items skip zero and unknown counts", () => {
    const a = attentionItems({ commitments: 2, calls: 0, receipts: null, followUps: 1, riskOverdue: 3 });
    assert.deepEqual(a.map((x) => x.key), ["commitments", "followUps", "riskOverdue"]);
    assert.equal(a.find((x) => x.key === "followUps")?.tone, "bad");
    assert.deepEqual(attentionItems({}), []);
});
test("line geometry needs two points and stays inside the box", () => {
    assert.equal(lineGeometry(["1"], 100, 50), null);
    const g = lineGeometry(["10", "20", "15"], 100, 50)!;
    assert.equal(g.length, 3);
    for (const p of g) assert.ok(p.x >= 8 && p.x <= 92 && p.y >= 8 && p.y <= 42);
    assert.ok(g[1].y < g[0].y);   // higher value is higher on screen (smaller y)
    assert.equal(lineGeometry(["5", "5"], 100, 50)!.length, 2);   // flat series does not divide by zero
});

test("display truncation never rounds", () => {
    assert.equal(truncateDecimal("1100000.0000", 2), "1,100,000.00");
    assert.equal(truncateDecimal("10.999999", 4), "10.9999");
    assert.equal(truncateDecimal("100000.000000", 2), "100,000.00");
    assert.equal(truncateDecimal("7", 2), "7.00");
    assert.equal(truncateDecimal("x", 2), "—");
    assert.equal(truncateDecimal(null, 2), "—");
});
