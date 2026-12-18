import test from "node:test";
import assert from "node:assert/strict";
import { investShortPath, isInvestHostName, isPreviewHostName } from "../seo/host";

test("invest host detection", () => {
    assert.equal(isInvestHostName("invest.savannacapitals.co.ke"), true);
    assert.equal(isInvestHostName("invest.localhost:3100"), true);
    assert.equal(isInvestHostName("savannacapitals.co.ke"), false);
    assert.equal(isInvestHostName(null), false);
});

test("preview switch is limited to preview and local hosts", () => {
    assert.equal(isPreviewHostName("hedge-fund-git-x.vercel.app"), true);
    assert.equal(isPreviewHostName("localhost:3100"), true);
    assert.equal(isPreviewHostName("savannacapitals.co.ke"), false);
    assert.equal(isPreviewHostName("invest.savannacapitals.co.ke"), false);
});

test("main-site investments paths map to short paths", () => {
    assert.equal(investShortPath("/investments"), "/");
    assert.equal(investShortPath("/investments/"), "/");
    assert.equal(investShortPath("/investments/approach"), "/approach");
    assert.equal(investShortPath("/investments/strategies/x"), "/strategies/x");
});
