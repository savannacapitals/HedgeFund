// Drift guard: the TypeScript permission matrix must equal the seed in migration 00019.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PERMISSION_MATRIX, INVESTMENT_ROLES, ASSIGNABLE_ROLES, can, permissionsForRoles } from "../permissions/investmentPermissions";

const sql = fs.readFileSync(path.resolve(__dirname, "../../../../supabase/migrations/00019_investment_access_and_audit.sql"), "utf8");

function seed(): Record<string, string[]> {
    const out: Record<string, string[]> = {};
    for (const m of sql.matchAll(/\('([a-z_]+)',\s*'([a-z_]+)',\s*'([a-z_]+)'\)/g)) {
        (out[m[1]] ||= []).push(`${m[2]}:${m[3]}`);
    }
    return out;
}

test("permission matrix equals the SQL seed, role by role", () => {
    const s = seed();
    for (const role of INVESTMENT_ROLES) {
        assert.deepEqual([...(s[role] || [])].sort(), [...PERMISSION_MATRIX[role]].sort(), role);
    }
    assert.ok(Object.keys(s).length >= 4);
});

test("separation of duties is built into the matrix", () => {
    // Operations can prepare but never approve verification.
    assert.ok(!PERMISSION_MATRIX.operations_officer.includes("investor_verification:approve"));
    // Compliance can approve but cannot upload documents or link accounts.
    assert.ok(!PERMISSION_MATRIX.compliance_officer.includes("investor_documents:upload"));
    assert.ok(!PERMISSION_MATRIX.compliance_officer.includes("investor_profiles:link"));
    // Auditor is read-only.
    for (const p of PERMISSION_MATRIX.auditor) assert.match(p, /:read$/);
    // Investors hold no staff permissions.
    assert.equal(PERMISSION_MATRIX.investor.length, 0);
    // Only the administrator manages access.
    for (const r of INVESTMENT_ROLES) assert.equal(PERMISSION_MATRIX[r].includes("access:manage"), r === "investment_admin");
});

test("investor is not assignable by hand", () => {
    assert.ok(!(ASSIGNABLE_ROLES as string[]).includes("investor"));
});

test("can() reads the snapshot and defaults to deny", () => {
    const snap = { permissions: permissionsForRoles(["auditor"]) };
    assert.equal(can(snap, "audit_log", "read"), true);
    assert.equal(can(snap, "enquiries", "update"), false);
    assert.equal(can(null, "audit_log", "read"), false);
    assert.equal(can({ permissions: new Set() }, "access", "manage"), false);
});
