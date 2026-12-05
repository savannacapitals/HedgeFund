import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ENQUIRY_STATUSES, ENQUIRY_TRANSITIONS, availableDecisions, VERIFICATION_STATUSES, APPROVER_DECISIONS } from "../workflow";

const sql = fs.readFileSync(path.resolve(__dirname, "../../../../supabase/migrations/00020_investor_enquiry_workflow.sql"), "utf8");

test("enquiry transition graph equals the SQL function", () => {
    const fromSql: Record<string, string[]> = {};
    for (const m of sql.matchAll(/when '([a-z_]+)'\s+then p_to in \(([^)]*)\)/g)) {
        fromSql[m[1]] = [...m[2].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]).sort();
    }
    for (const s of ENQUIRY_STATUSES) {
        assert.deepEqual(fromSql[s] || [], [...ENQUIRY_TRANSITIONS[s]].sort(), s);
    }
});

test("closed is terminal and every target is a known status", () => {
    assert.equal(ENQUIRY_TRANSITIONS.closed.length, 0);
    for (const targets of Object.values(ENQUIRY_TRANSITIONS)) for (const t of targets) assert.ok((ENQUIRY_STATUSES as readonly string[]).includes(t));
});

test("verification: a verified profile can only be suspended; nothing skips review", () => {
    assert.deepEqual(availableDecisions("verified"), ["suspend"]);
    assert.deepEqual(availableDecisions("not_started"), ["start_review"]);
    for (const s of VERIFICATION_STATUSES) {
        if (s !== "in_review") for (const d of availableDecisions(s)) assert.ok(d === "start_review" || d === "suspend", `${s}:${d}`);
    }
});

test("final decisions are approver-only", () => {
    assert.deepEqual([...APPROVER_DECISIONS].sort(), ["reject", "suspend", "verify"]);
});
