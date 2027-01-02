import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildChecklist, checklistSummary, requiredTypes } from "../investor/requiredDocuments";

test("everyone needs identity, address and source of funds; entities also need entity documents", () => {
    assert.deepEqual(requiredTypes("Individual investor"), ["identity", "proof_of_address", "source_of_funds"]);
    assert.deepEqual(requiredTypes(null), ["identity", "proof_of_address", "source_of_funds"]);
    assert.ok(requiredTypes("Family office").includes("entity_documents"));
    assert.ok(requiredTypes("Institutional investor").includes("entity_documents"));
    assert.ok(!requiredTypes("Adviser or intermediary").includes("entity_documents"));
});
test("nothing sent means every type is missing", () => {
    const c = buildChecklist("Individual investor", []);
    assert.equal(c.missing, 3); assert.equal(c.complete, false); assert.equal(c.allSent, false);
    assert.ok(c.items.every((i) => i.state === "missing"));
    assert.match(checklistSummary(c), /3 required documents still need/);
});
test("states follow the best non-superseded file and other types do not count", () => {
    const c = buildChecklist("Individual investor", [
        { document_type: "identity", status: "accepted" },
        { document_type: "proof_of_address", status: "pending_review" },
        { document_type: "source_of_funds", status: "rejected", review_note: "Unreadable" },
        { document_type: "other", status: "accepted" },
        { document_type: "source_of_funds", status: "superseded" },
    ]);
    assert.deepEqual(c.items.map((i) => i.state), ["accepted", "waiting", "rejected"]);
    assert.match(c.items[2].note || "", /Unreadable/);
    assert.equal(c.complete, false); assert.equal(c.allSent, false);
});
test("a new copy after a rejection turns the item to waiting, and all accepted is complete", () => {
    const re = buildChecklist("Individual investor", [
        { document_type: "identity", status: "accepted" }, { document_type: "proof_of_address", status: "accepted" },
        { document_type: "source_of_funds", status: "rejected" }, { document_type: "source_of_funds", status: "pending_review" },
    ]);
    assert.equal(re.items[2].state, "waiting"); assert.equal(re.allSent, true); assert.equal(re.complete, false);
    const ok = buildChecklist("Individual investor", ["identity", "proof_of_address", "source_of_funds"].map((t) => ({ document_type: t, status: "accepted" })));
    assert.equal(ok.complete, true); assert.match(checklistSummary(ok), /All required documents are accepted/);
});
test("the database rule in migration 00051 matches this module", () => {
    const dir = path.join(process.cwd(), "supabase/migrations");
    const f = fs.readdirSync(dir).find((n) => n.startsWith("00051"));
    assert.ok(f, "migration 00051 exists");
    const sql = fs.readFileSync(path.join(dir, f!), "utf8");
    for (const t of ["identity", "proof_of_address", "source_of_funds", "entity_documents", "Family office", "Institutional investor"]) assert.ok(sql.includes(`'${t}'`), t);
});
