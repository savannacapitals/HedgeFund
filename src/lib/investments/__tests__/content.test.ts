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

test("fund is marked Proposed and every strategy is Proposed and unapproved", () => {
    assert.equal(content.FUND.status, "Proposed");
    assert.ok(content.STRATEGIES.length >= 6);
    for (const s of content.STRATEGIES) {
        assert.equal(s.status, "proposed");
        assert.equal(s.approved, false);
    }
});

test("undecided terms are explicitly marked, not filled in", () => {
    for (const label of ["Minimum subscription", "Fees and expenses", "Legal form and domicile"]) {
        const t = content.KEY_TERMS.find((k) => k.label === label);
        assert.ok(t, label);
        assert.equal(t!.settled, false);
        assert.equal(t!.value, content.TBC);
    }
    const reg = content.KEY_TERMS.find((k) => k.label === "Regulatory authorisation");
    assert.equal(reg?.value, "Not obtained");
});

test("strategy slugs are unique and url-safe", () => {
    const slugs = content.STRATEGIES.map((s) => s.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const s of slugs) assert.match(s, /^[a-z0-9-]+$/);
});
