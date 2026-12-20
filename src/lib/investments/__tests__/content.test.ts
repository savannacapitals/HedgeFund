// Guards the hard rule: public investment copy must never invent fund data or regulatory status.
import test from "node:test";
import assert from "node:assert/strict";
import * as content from "../content";

const corpus = JSON.stringify(content);

test("no percentage figures anywhere in public copy", () => {
    assert.equal(/\d+(\.\d+)?\s?%/.test(corpus), false);
});

test("no currency amounts or AUM-style figures", () => {
    assert.equal(/\b(USD|KES|EUR|GBP|US\$|KSh)\s?\d/i.test(corpus), false);
    assert.equal(/\$\s?\d/.test(corpus), false);
    assert.equal(/\b\d+(\.\d+)?\s?(million|billion|bn|m)\b/i.test(corpus), false);
});

test("no claims of authorisation, performance or targets", () => {
    for (const re of [/\bCMA[- ]approved\b/i, /\bfully (licensed|regulated|authorised)\b/i, /\btarget(ed)? return/i, /\bhistorical return/i, /\bguaranteed\b/i]) {
        assert.equal(re.test(corpus), false, String(re));
    }
});

test("fund is open to eligible investors, but every strategy is still Proposed and unapproved", () => {
    assert.equal(content.FUND.status, "Open to eligible investors");
    assert.ok(content.STRATEGIES.length >= 6);
    for (const s of content.STRATEGIES) {
        assert.equal(s.status, "proposed");
        assert.equal(s.approved, false);
    }
});

test("fee and minimum figures are never published here; they are given on enquiry", () => {
    for (const label of ["Minimum subscription", "Fees and expenses", "Term and exit arrangements"]) {
        const t = content.KEY_TERMS.find((k) => k.label === label);
        assert.ok(t, label);
        assert.equal(t!.settled, false);
        assert.equal(t!.value, content.ON_ENQUIRY);
    }
});

test("status terms match what the founder confirmed: authorised and domiciled in Mauritius", () => {
    assert.equal(content.KEY_TERMS.find((k) => k.label === "Regulatory authorisation")?.value, "Authorised in Mauritius");
    assert.equal(content.KEY_TERMS.find((k) => k.label === "Domicile")?.value, "Mauritius");
    // No regulator name or licence number until one is supplied.
    assert.equal(/licen[cs]e (no|number)|regulated by|FSC/i.test(corpus), false);
});

test("strategy slugs are unique and url-safe", () => {
    const slugs = content.STRATEGIES.map((s) => s.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const s of slugs) assert.match(s, /^[a-z0-9-]+$/);
});
