import test from "node:test";
import assert from "node:assert/strict";
import { MAIN_NAV, navItemIsActive } from "../nav";

test("every link in the menu is a site path, and no topic lists a page twice", () => {
    for (const item of MAIN_NAV) {
        assert.ok(item.href.startsWith("/"), item.label);
        const hrefs = (item.children ?? []).map((c) => c.href);
        assert.equal(new Set(hrefs).size, hrefs.length, `${item.label} lists a page twice`);
        for (const c of item.children ?? []) {
            assert.ok(c.href.startsWith("/") && c.label && c.description, `${item.label} > ${c.label}`);
        }
    }
});

test("a topic is highlighted on its own page and on the pages listed under it", () => {
    const research = MAIN_NAV.find((i) => i.label === "Research")!;
    assert.ok(navItemIsActive(research.href, "/research/some-report", research.children));
    assert.ok(navItemIsActive(research.href, "/markets", research.children));
    assert.ok(!navItemIsActive(research.href, "/academy", research.children));
    const tools = MAIN_NAV.find((i) => i.label === "Tools")!;
    assert.ok(navItemIsActive(tools.href, "/tools/position-size", tools.children));
});

test("topics without a page of their own only open their list", () => {
    for (const item of MAIN_NAV.filter((i) => i.menuOnly)) assert.ok((item.children ?? []).length > 0, item.label);
});
