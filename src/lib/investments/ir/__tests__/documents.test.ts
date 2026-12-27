import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { IR_DOCS, irPdfPath } from "../documents";
import { ANNUAL_COST, PROJECTIONS, TARGET_AUM } from "../gated";

const root = process.cwd();

test("ten documents with unique slugs", () => {
    assert.equal(IR_DOCS.length, 10);
    assert.equal(new Set(IR_DOCS.map((d) => d.slug)).size, 10);
});

test("public documents have a body and restricted ones do not", () => {
    for (const d of IR_DOCS) {
        if (d.access === "public") assert.ok((d.blocks?.length ?? 0) > 0, d.slug);
        else { assert.equal(d.blocks, undefined); assert.ok((d.contents?.length ?? 0) > 0, d.slug); }
    }
});

test("public PDFs are committed and restricted PDFs are not in public", () => {
    for (const d of IR_DOCS) {
        const f = path.join(root, "public", irPdfPath(d.slug));
        if (d.access === "public") assert.ok(fs.statSync(f).size > 1000, d.slug);
        else assert.equal(fs.existsSync(f), false, d.slug);
    }
});

test("only the print route imports the restricted bodies", () => {
    const walk = (dir: string): string[] => fs.readdirSync(dir).flatMap((f) => { const p = path.join(dir, f); return fs.statSync(p).isDirectory() ? walk(p) : [p]; });
    const users = walk(path.join(root, "src")).filter((p) => /\.tsx?$/.test(p) && !p.includes("__tests__") && /ir\/gated"/.test(fs.readFileSync(p, "utf8")));
    assert.deepEqual(users.map((p) => path.relative(root, p)), [path.join("src", "app", "(print)", "ir-print", "[slug]", "page.tsx")]);
});

test("projection arithmetic follows the management targets", () => {
    assert.equal(TARGET_AUM * 0.02, 400_000);
    assert.equal(ANNUAL_COST / 0.02, 25_000_000);
    assert.ok(JSON.stringify(PROJECTIONS).includes("US$25,000,000"));
    assert.ok(JSON.stringify(PROJECTIONS).includes("US$33,333,333"));
});
