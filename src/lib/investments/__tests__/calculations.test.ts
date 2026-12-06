import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { parseDecimal, formatDecimal, add, sub, multiply, compare, roundTo, divideTruncated, parseAmount, decimalPlaces, MoneyError } from "../calculations/money";
import { selectRate, translate, revalue, previewJournal, FxError, FxRateRecord } from "../calculations/fx";
import { unitsForSubscription, ownershipPercent } from "../calculations/units";

const vectors = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../../src/lib/investments/__tests__/vectors.json"), "utf8"));
const F = (d: ReturnType<typeof parseDecimal>, min = 0) => formatDecimal(d, min);

test("decimal parsing is strict: no floats, exponents, blanks or signs mid-string", () => {
    for (const bad of ["", " 1", "1e6", "1,000", "1.", ".5", "--1", "abc", "1.2.3", "0x10"]) assert.throws(() => parseDecimal(bad), MoneyError, bad);
    assert.equal(F(parseDecimal("-0.50")), "-0.50");
    assert.equal(F(parseDecimal("007.10")), "7.10");
    assert.throws(() => parseDecimal(100 as unknown as string));
});

test("addition, subtraction and multiplication are exact where floats are not", () => {
    // 0.1 + 0.2 === 0.30000000000000004 in floating point
    assert.equal(F(add(parseDecimal("0.1"), parseDecimal("0.2"))), "0.3");
    assert.equal(F(sub(parseDecimal("1.00"), parseDecimal("0.99"))), "0.01");
    assert.equal(F(multiply(parseDecimal("1.1"), parseDecimal("1.1"))), "1.21");
    assert.equal(compare(parseDecimal("1.0"), parseDecimal("1.00")), 0);
    assert.equal(compare(parseDecimal("-1"), parseDecimal("0.001")), -1);
});

test("rounding modes: half away from zero vs truncation, both signs", () => {
    assert.equal(F(roundTo(parseDecimal("2.5"), 0, "half_away")), "3");
    assert.equal(F(roundTo(parseDecimal("-2.5"), 0, "half_away")), "-3");
    assert.equal(F(roundTo(parseDecimal("2.4999"), 0, "half_away")), "2");
    assert.equal(F(roundTo(parseDecimal("2.999"), 0, "down")), "2");
    assert.equal(F(roundTo(parseDecimal("-2.999"), 0, "down")), "-2");
    assert.equal(F(roundTo(parseDecimal("1.5"), 2, "half_away")), "1.50");   // never loses scale
});

test("truncated division", () => {
    assert.equal(F(divideTruncated(parseDecimal("100"), parseDecimal("3"), 6)), "33.333333");
    assert.equal(F(divideTruncated(parseDecimal("-100"), parseDecimal("3"), 2)), "-33.33");
    assert.throws(() => divideTruncated(parseDecimal("1"), parseDecimal("0"), 2), MoneyError);
});

test("parseAmount mirrors the database rules", () => {
    assert.equal(F(parseAmount("100.25", 2)), "100.25");
    for (const bad of ["0", "0.00", "-1", "1e3", "100.123", "1234567890123456789", " 5", 5 as unknown]) assert.throws(() => parseAmount(bad, 2), MoneyError, String(bad));
    assert.throws(() => parseAmount("1.5", 0), MoneyError);   // currency with no minor units
    assert.equal(decimalPlaces(parseDecimal("1.500")), 1);
});

test("translation matches the shared vectors (which PostgreSQL is also tested against)", () => {
    for (const v of vectors.translate) assert.equal(F(translate(v.amount, v.rate, v.minor), v.minor), v.expected, JSON.stringify(v));
});

test("unit issuance matches the shared vectors and never rounds up", () => {
    for (const v of vectors.units) assert.equal(F(unitsForSubscription(v.amount, v.price), 6), v.expected, JSON.stringify(v));
    assert.throws(() => unitsForSubscription("0", "1"), MoneyError);
    assert.throws(() => unitsForSubscription("1", "0"), MoneyError);
});

test("ownership percentage is truncated and bounded", () => {
    assert.equal(ownershipPercent("1", "3"), "33.3333");
    assert.equal(ownershipPercent("4000", "4000"), "100.0000");
    assert.throws(() => ownershipPercent("5", "4"), MoneyError);
    assert.throws(() => ownershipPercent("1", "0"), MoneyError);
});

const rate = (o: Partial<FxRateRecord> & { id: string }): FxRateRecord => ({
    base: "USD", quote: "KES", rate: "130", effectiveDate: "2026-02-10", source: "CBK-sim", rateType: "spot", version: 1, approvalStatus: "approved", ...o,
});

test("selectRate only uses approved, direct, in-window rates", () => {
    const rates = [
        rate({ id: "draft", approvalStatus: "draft" }), rate({ id: "rej", approvalStatus: "rejected" }),
        rate({ id: "inv", base: "KES", quote: "USD", rate: "0.0076923077" }), rate({ id: "ok" }),
    ];
    assert.equal(selectRate(rates, "USD", "KES", "2026-02-10", "spot")?.id, "ok");
    assert.equal(selectRate(rates, "USD", "KES", "2026-02-09", "spot"), null, "future-dated rate is not usable");
    assert.equal(selectRate(rates, "USD", "KES", "2026-02-11", "spot", 0), null, "stale at max age 0");
    assert.equal(selectRate(rates, "USD", "KES", "2026-02-13", "spot", 3)?.id, "ok");
    assert.equal(selectRate(rates, "USD", "KES", "2026-02-14", "spot", 3), null, "4 days old with a 3-day window");
    assert.equal(selectRate(rates, "USD", "KES", "2026-02-10", "closing"), null, "rate type must match");
    assert.equal(selectRate([rate({ id: "x", approvalStatus: "draft" })], "USD", "KES", "2026-02-10", "spot"), null);
});

test("selectRate prefers the latest date, then the latest version, and refuses conflicting sources", () => {
    const rates = [rate({ id: "old", effectiveDate: "2026-02-08" }), rate({ id: "v1" }), rate({ id: "v2", version: 2, rate: "131" })];
    assert.equal(selectRate(rates, "USD", "KES", "2026-02-10", "spot", 5)?.id, "v2");
    const conflict = [...rates, rate({ id: "other", source: "OTHER-sim", version: 1 })];
    assert.throws(() => selectRate(conflict, "USD", "KES", "2026-02-10", "spot"), (e: unknown) => e instanceof FxError && e.code === "ambiguous");
    assert.equal(selectRate(conflict, "USD", "KES", "2026-02-10", "spot", 0, "OTHER-sim")?.id, "other");
});

test("revaluation sign convention: assets and liabilities are opposite", () => {
    // 100 USD carried at 13,000 KES; closing rate 131 -> 13,100
    const a = revalue("100.00", "13000.00", "131", 2, "asset");
    assert.equal(F(a.revalued, 2), "13100.00"); assert.equal(F(a.difference, 2), "100.00"); assert.equal(a.outcome, "gain");
    const l = revalue("100.00", "13000.00", "131", 2, "liability");
    assert.equal(l.outcome, "loss");
    assert.equal(revalue("100.00", "13000.00", "129", 2, "asset").outcome, "loss");
    assert.equal(revalue("100.00", "13000.00", "129", 2, "liability").outcome, "gain");
    assert.equal(revalue("100.00", "13000.00", "130", 2, "asset").outcome, "none");
});

const minors = { KES: 2, USD: 2, JPY: 0 };
test("previewJournal translates server-style and checks the balance", () => {
    const usd = rate({ id: "u", rate: "130.0" });
    const p = previewJournal([
        { side: "debit", amount: "100.00", currency: "USD", rate: usd },
        { side: "credit", amount: "13000.00", currency: "KES" },
    ], "KES", 2, "2026-02-10", 0, minors);
    assert.equal(p.debits, "13000.00"); assert.equal(p.balanced, true); assert.equal(p.lines[0].rate, "130.0");
    const off = previewJournal([{ side: "debit", amount: "100.00", currency: "KES" }, { side: "credit", amount: "99.99", currency: "KES" }], "KES", 2, "2026-02-10", 0, minors);
    assert.equal(off.balanced, false); assert.equal(off.difference, "0.01");
});

test("previewJournal enforces the same rate rules as the database", () => {
    const base = { side: "debit" as const, amount: "1.00", currency: "USD" };
    const cr = { side: "credit" as const, amount: "130.00", currency: "KES" };
    const go = (r?: FxRateRecord, date = "2026-02-10") => () => previewJournal([{ ...base, rate: r }, cr], "KES", 2, date, 0, minors);
    assert.throws(go(undefined), FxError);
    assert.throws(go(rate({ id: "d", approvalStatus: "draft" })), FxError);
    assert.throws(go(rate({ id: "p", base: "EUR" })), FxError);
    assert.throws(go(rate({ id: "b", rateType: "budget" })), FxError);
    assert.throws(go(rate({ id: "f" }), "2026-02-09"), FxError);       // rate dated after posting date
    assert.throws(go(rate({ id: "s" }), "2026-02-11"), FxError);       // stale at max age 0
    assert.throws(() => previewJournal([{ ...cr }], "KES", 2, "2026-02-10", 0, minors), FxError);   // single line
    assert.throws(() => previewJournal([{ side: "debit", amount: "1.001", currency: "KES" }, cr], "KES", 2, "2026-02-10", 0, minors));   // too many decimals
    assert.throws(() => previewJournal([{ side: "debit", amount: "0.001", currency: "JPY" }, cr], "KES", 2, "2026-02-10", 0, minors));   // JPY has no decimals
});
