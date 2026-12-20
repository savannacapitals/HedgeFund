// Guards the hard rule: public investment copy must never invent fund data or regulatory status.
import test from "node:test";
import assert from "node:assert/strict";
import * as content from "../content";

const corpus = JSON.stringify({ ...content, TIERS: undefined }); // the tiers are the only place figures may appear
const everything = JSON.stringify(content);

test("no percentage figures anywhere in public copy except the tiers", () => {
    assert.equal(/\d+(\.\d+)?\s?%/.test(corpus), false);
});

test("no currency amounts or AUM-style figures except the tiers", () => {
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

test("tiers match exactly what the founder supplied", () => {
    assert.deepEqual(
        content.TIERS.map((t) => [t.name, t.minimum, t.fee, t.performance, t.reporting]),
        [
            ["Savanna Emerging Investors", "KES 100,000", "2.0% a year", "None", "Quarterly"],
            ["Savanna Private Wealth", "KES 1,000,000", "1.5% a year", "15% of eligible profits", "Monthly"],
            ["Savanna Institutional", "KES 10,000,000", "1.0% a year", "Negotiable, typically 10% to 15%", "Monthly, with customised reporting"],
        ],
    );
});

test("key terms point to the tiers instead of repeating figures", () => {
    for (const label of ["Minimum subscription", "Fees and expenses"]) {
        const t = content.KEY_TERMS.find((k) => k.label === label);
        assert.match(t!.value, /tier/);
    }
});

test("status terms match what the founder confirmed: authorised and domiciled in Mauritius", () => {
    assert.equal(content.KEY_TERMS.find((k) => k.label === "Regulatory authorisation")?.value, "Authorised in Mauritius by the Financial Services Commission (FSC)");
    assert.equal(content.KEY_TERMS.find((k) => k.label === "Domicile")?.value, "Mauritius");
    // No licence number until one is supplied.
    assert.equal(/licen[cs]e (no|number)/i.test(everything), false);
});

test("strategy slugs are unique and url-safe", () => {
    const slugs = content.STRATEGIES.map((s) => s.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const s of slugs) assert.match(s, /^[a-z0-9-]+$/);
});
