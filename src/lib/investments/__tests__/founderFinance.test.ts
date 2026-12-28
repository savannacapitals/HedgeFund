import { test } from "node:test";
import assert from "node:assert/strict";
import { founderVerdict, tokenAal } from "../founderAccess";
import { feeSummary, fromMinor, fundSummary, lastTwelveMonths, salesSummary, toMinor } from "../founderFinance";

const founder = { founderEmail: " Boss@Example.com ", email: "boss@example.com", emailConfirmed: true, role: "administrator", aal: "aal2" };

test("only the named, confirmed administrator with two-step gets in", () => {
    assert.equal(founderVerdict(founder), "ok");
    assert.equal(founderVerdict({ ...founder, aal: "aal1" }), "two_step");
    assert.equal(founderVerdict({ ...founder, aal: null }), "two_step");
    assert.equal(founderVerdict({ ...founder, role: "finance_operator" }), "no");
    assert.equal(founderVerdict({ ...founder, email: "other@example.com" }), "no");
    assert.equal(founderVerdict({ ...founder, emailConfirmed: false }), "no");
    assert.equal(founderVerdict({ ...founder, founderEmail: undefined }), "no");
    assert.equal(founderVerdict({ ...founder, founderEmail: "", email: "" }), "no");
});

test("assurance level is read from the token", () => {
    const token = `x.${Buffer.from(JSON.stringify({ aal: "aal2" })).toString("base64url")}.y`;
    assert.equal(tokenAal(token), "aal2");
    assert.equal(tokenAal("nonsense"), null);
    assert.equal(tokenAal(undefined), null);
});

test("amounts add exactly and round half away from zero", () => {
    assert.equal(fromMinor(toMinor("0.10") + toMinor("0.20")), "0.30");
    assert.equal(fromMinor(toMinor("2.0050")), "2.01");
    assert.equal(fromMinor(toMinor("-2.005")), "-2.01");
    assert.equal(fromMinor(toMinor("900719925474099.99")), "900719925474099.99");
    assert.throws(() => toMinor("1e3"));
});

const months = lastTwelveMonths(new Date("2026-12-28T07:00:00Z"));

test("twelve months end with the current Nairobi month", () => {
    assert.equal(months.length, 12);
    assert.equal(months[0], "2026-01");
    assert.equal(months[11], "2026-12");
    assert.equal(lastTwelveMonths(new Date("2026-12-31T22:00:00Z"))[11], "2027-01");
});

test("sales keep currencies apart and group by business line", () => {
    const [kes, usd] = salesSummary([
        { total_amount: "1500.00", currency: "KES", kind: "course", updated_at: "2026-12-02T10:00:00Z" },
        { total_amount: "500.00", currency: "kes", kind: "tutoring", updated_at: "2026-11-30T22:00:00Z" }, // 1 December in Nairobi
        { total_amount: "20.00", currency: "USD", kind: null, updated_at: "2026-11-10T10:00:00Z" },
        { total_amount: "99.00", currency: "KES", kind: "course", updated_at: "2025-12-01T10:00:00Z" }, // too old
    ], months);
    assert.equal(kes.currency, "KES");
    assert.equal(kes.thisMonth, "2000.00");
    assert.equal(kes.last12, "2000.00");
    assert.deepEqual(kes.lines.map((l) => l.label), ["Academy courses", "Private tutoring"]);
    assert.equal(usd.lastMonth, "20.00");
    assert.equal(usd.series.length, 12);
});

test("fees add management and performance", () => {
    const [t] = feeSummary([{ management_fee: "10.1250", performance_fee: "4.0000", currency: "KES", valuation_date: "2026-12-01" }], months);
    assert.equal(t.thisMonth, "14.13");
    assert.deepEqual(feeSummary([], months), []);
});

test("funds show the latest value and the period's unit prices", () => {
    const row = { fund_id: "a", functional_currency: "KES", nav: "1000.0000", nav_per_unit: "100.000000" };
    const [f] = fundSummary([
        { ...row, valuation_date: "2026-12-01", nav: "1100.0000", nav_per_unit: "110.000000" },
        { ...row, valuation_date: "2025-06-01" },
        { ...row, valuation_date: "2026-03-01" },
    ], new Map([["a", "Fund A"]]), months);
    assert.equal(f.name, "Fund A");
    assert.equal(f.nav, "1100.00");
    assert.equal(f.date, "2026-12-01");
    assert.deepEqual(f.history.map((h) => h.date), ["2026-03-01", "2026-12-01"]);
});
