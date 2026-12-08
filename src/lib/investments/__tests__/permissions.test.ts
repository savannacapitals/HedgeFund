// Drift guard: the TypeScript permission matrix must equal the seed in migration 00019.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PERMISSION_MATRIX, INVESTMENT_ROLES, ASSIGNABLE_ROLES, can, permissionsForRoles } from "../permissions/investmentPermissions";

// Every migration that seeds investment_permissions is read, so Phase 3's rows (00023) are covered too.
const migDir = path.resolve(__dirname, "../../../../supabase/migrations");
const sql = fs.readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort()
    .map((f) => fs.readFileSync(path.join(migDir, f), "utf8"))
    .filter((t) => /insert into public\.investment_permissions/i.test(t)).join("\n");

function seed(): Record<string, string[]> {
    const out: Record<string, string[]> = {};
    for (const m of sql.matchAll(/\('([a-z_]+)',\s*'([a-z_]+)',\s*'([a-z_]+)'\)/g)) {
        if (!(INVESTMENT_ROLES as readonly string[]).includes(m[1])) continue;   // ignores CHECK-constraint lists such as ('proposed','active','closed')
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

test("Phase 3 separation of duties is built into the matrix", () => {
    const has = (r: keyof typeof PERMISSION_MATRIX, p: string) => PERMISSION_MATRIX[r].includes(p);
    // Nobody but the administrator can create funds or manage currencies; no role can activate a fund.
    for (const r of INVESTMENT_ROLES) assert.equal(has(r, "funds:create"), r === "investment_admin");
    for (const r of INVESTMENT_ROLES) assert.ok(!PERMISSION_MATRIX[r].some((p) => p === "funds:activate"));
    // Operations prepares; it never approves or posts.
    for (const p of ["commitments:approve", "capital_calls:approve", "subscriptions:approve", "journals:post", "fx_rates:approve", "capital_receipts:confirm"]) assert.ok(!has("operations_officer", p), p);
    // Accountants keep the books but do not approve commitments or subscriptions, and cannot issue units.
    for (const p of ["commitments:approve", "subscriptions:approve", "subscriptions:issue", "commitments:create"]) assert.ok(!has("fund_accountant", p), p);
    // Compliance approves but cannot create or post anything.
    for (const p of ["commitments:create", "journals:create", "journals:post", "fx_rates:create", "subscriptions:issue", "capital_receipts:record"]) assert.ok(!has("compliance_officer", p), p);
    // Portfolio managers and analysts see reference data only.
    for (const r of ["portfolio_manager", "investment_analyst"] as const) for (const p of PERMISSION_MATRIX[r].filter((x) => !/^(portfolio|valuations|nav|strategies|risk):/.test(x))) assert.match(p, /:read$/);   // Phase 4 resources are covered by their own test
    // Auditor is read-only everywhere.
    for (const p of PERMISSION_MATRIX.auditor) assert.match(p, /:read$/);
});

test("Phase 4 separation of duties is built into the matrix", () => {
    const has = (r: keyof typeof PERMISSION_MATRIX, p: string) => PERMISSION_MATRIX[r].includes(p);
    // Preparing, reviewing and approving a valuation sit with different roles (and the database requires three people).
    assert.ok(has("portfolio_manager", "valuations:create") && !has("portfolio_manager", "valuations:review") && !has("portfolio_manager", "valuations:approve"));
    assert.ok(has("fund_accountant", "valuations:review") && !has("fund_accountant", "valuations:create") && !has("fund_accountant", "valuations:approve"));
    assert.ok(has("compliance_officer", "valuations:approve") && !has("compliance_officer", "valuations:create") && !has("compliance_officer", "valuations:review"));
    // The accountant who computes NAV cannot publish it; the publisher cannot compute it.
    assert.ok(has("fund_accountant", "nav:create") && !has("fund_accountant", "nav:publish"));
    assert.ok(has("compliance_officer", "nav:publish") && !has("compliance_officer", "nav:create"));
    // Holdings are recorded by portfolio managers and approved by someone else.
    assert.ok(has("portfolio_manager", "portfolio:record") && !has("portfolio_manager", "portfolio:approve"));
    assert.ok(has("compliance_officer", "portfolio:approve") && !has("compliance_officer", "portfolio:record"));
    // Read-only roles stay read-only for the new resources.
    for (const r of ["auditor", "investment_analyst", "operations_officer"] as const) for (const p of PERMISSION_MATRIX[r].filter((x) => /^(portfolio|valuations|nav):/.test(x))) assert.match(p, /:read$/, `${r} ${p}`);
});

test("Phase 6 strategy registry: drafting and publishing sit with different roles; no role can do both except the administrator", () => {
    const has = (r: keyof typeof PERMISSION_MATRIX, p: string) => PERMISSION_MATRIX[r].includes(p);
    for (const r of ["portfolio_manager", "investment_analyst"] as const) assert.ok(has(r, "strategies:create") && !has(r, "strategies:publish"), r);
    assert.ok(has("compliance_officer", "strategies:publish") && !has("compliance_officer", "strategies:create"));
    for (const r of ["operations_officer", "auditor", "fund_accountant"] as const) assert.ok(!has(r, "strategies:create") && !has(r, "strategies:publish"), r);
    assert.deepEqual(PERMISSION_MATRIX.investor, []);
    // No role can mark a strategy approved, active or allocated: there is no such permission.
    for (const r of INVESTMENT_ROLES) assert.ok(!PERMISSION_MATRIX[r].some((p) => /^strategies:(approve|activate|allocate)$/.test(p)));
});

test("Phase 9: compliance tasks - managing and signing off sit with different roles; auditors and investors only read or nothing", () => {
    const has = (r: keyof typeof PERMISSION_MATRIX, p: string) => PERMISSION_MATRIX[r].includes(p);
    assert.ok(has("compliance_officer", "compliance:manage") && has("compliance_officer", "compliance:sign_off"));
    assert.ok(has("operations_officer", "compliance:manage") && !has("operations_officer", "compliance:sign_off"));
    assert.ok(has("auditor", "compliance:read") && !has("auditor", "compliance:manage") && !has("auditor", "compliance:sign_off"));
    for (const r of ["portfolio_manager", "investment_analyst", "fund_accountant", "investor"] as const) assert.ok(!PERMISSION_MATRIX[r].some((p) => p.startsWith("compliance:")), r);
});

test("Phase 10: risk register - owners manage, a different approver accepts or closes; read-only roles cannot write", () => {
    const has = (r: keyof typeof PERMISSION_MATRIX, p: string) => PERMISSION_MATRIX[r].includes(p);
    assert.ok(has("compliance_officer", "risk:approve") && has("investment_admin", "risk:approve"));
    for (const r of ["portfolio_manager", "operations_officer"] as const) assert.ok(has(r, "risk:manage") && !has(r, "risk:approve"), r);
    for (const r of ["auditor", "investment_analyst", "fund_accountant"] as const) assert.ok(has(r, "risk:read") && !has(r, "risk:manage") && !has(r, "risk:approve"), r);
    assert.ok(!PERMISSION_MATRIX.investor.some((p) => p.startsWith("risk:")));
});
