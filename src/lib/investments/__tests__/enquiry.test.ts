// All data in this file is SIMULATED test data. No real person, investor or amount is represented.
import test from "node:test";
import assert from "node:assert/strict";
import { validateEnquiry, looksLikeSensitiveData } from "../validation/investmentSchemas";

const valid = {
    fullName: "Test Person (simulated)",
    email: "Test.Person@Example.com",
    country: "Kenya",
    investorCategory: "Individual investor",
    investmentInterests: ["african-equities", "flagship-fund"],
    indicativeCapacity: "",
    message: "Please send general information.",
    consent: true,
};

test("accepts a valid enquiry and normalises the email", () => {
    const r = validateEnquiry(valid);
    assert.equal(r.ok, true);
    if (r.ok) {
        assert.equal(r.value.email, "test.person@example.com");
        assert.equal(r.value.indicativeCapacity, null);
        assert.equal(r.value.source, "investments_page");
    }
});

test("rejects missing consent", () => {
    const r = validateEnquiry({ ...valid, consent: false });
    assert.equal(r.ok, false);
    if (!r.ok) assert.ok(r.errors.consent);
});

test("rejects an unknown investor category", () => {
    const r = validateEnquiry({ ...valid, investorCategory: "Whale" });
    assert.equal(r.ok, false);
    if (!r.ok) assert.ok(r.errors.investorCategory);
});

test("rejects unknown or empty interests", () => {
    const a = validateEnquiry({ ...valid, investmentInterests: ["not-a-strategy"] });
    const b = validateEnquiry({ ...valid, investmentInterests: [] });
    assert.equal(a.ok, false);
    assert.equal(b.ok, false);
});

test("rejects bad emails and short names", () => {
    assert.equal(validateEnquiry({ ...valid, email: "nope" }).ok, false);
    assert.equal(validateEnquiry({ ...valid, fullName: "A" }).ok, false);
});

test("rejects over-long message", () => {
    assert.equal(validateEnquiry({ ...valid, message: "x".repeat(2001) }).ok, false);
});

test("screens card-like numbers and credentials out of free text", () => {
    assert.equal(looksLikeSensitiveData("my card 4111 1111 1111 1111"), true);
    assert.equal(looksLikeSensitiveData("password: hunter2"), true);
    assert.equal(looksLikeSensitiveData("I am interested in African equities."), false);
    assert.equal(validateEnquiry({ ...valid, message: "card number is 4111111111111111" }).ok, false);
    assert.equal(validateEnquiry({ ...valid, indicativeCapacity: "4111 1111 1111 1111" }).ok, false);
});

test("never trusts client-supplied status or identity fields", () => {
    const r = validateEnquiry({ ...valid, status: "qualified", id: "x", investorId: "y", user_id: "z" });
    assert.equal(r.ok, true);
    if (r.ok) {
        const keys = Object.keys(r.value);
        for (const k of ["status", "id", "investorId", "user_id"]) assert.ok(!keys.includes(k));
    }
});

test("non-object input is rejected without throwing", () => {
    assert.equal(validateEnquiry(null).ok, false);
    assert.equal(validateEnquiry("string").ok, false);
    assert.equal(validateEnquiry(undefined).ok, false);
});
