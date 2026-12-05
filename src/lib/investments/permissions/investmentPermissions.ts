/**
 * Investment permission model: pure data and helpers, safe for server and browser code.
 *
 * The DATABASE is the authority. `investment_has_permission()` and the SECURITY DEFINER functions
 * enforce every rule. This matrix mirrors the seed in migration 00019 so pages can decide which
 * controls to show; `__tests__/permissions.test.ts` fails if it drifts from the SQL seed.
 */

export const INVESTMENT_ROLES = [
    "investment_admin",
    "portfolio_manager",
    "investment_analyst",
    "fund_accountant",
    "compliance_officer",
    "operations_officer",
    "auditor",
    "investor",
] as const;
export type InvestmentRole = (typeof INVESTMENT_ROLES)[number];

/** Roles an administrator may assign by hand. `investor` is assigned only by linking a profile. */
export const ASSIGNABLE_ROLES = INVESTMENT_ROLES.filter((r) => r !== "investor") as Exclude<InvestmentRole, "investor">[];

export const ROLE_LABELS: Record<InvestmentRole, string> = {
    investment_admin: "Investment administrator",
    portfolio_manager: "Portfolio manager",
    investment_analyst: "Investment analyst",
    fund_accountant: "Fund accountant",
    compliance_officer: "Compliance officer",
    operations_officer: "Operations officer",
    auditor: "Auditor",
    investor: "Investor",
};

export type Resource =
    | "enquiries"
    | "investor_profiles"
    | "investor_verification"
    | "investor_documents"
    | "audit_log"
    | "access";

export interface PermissionKey {
    resource: Resource;
    action: string;
}

/** role -> "resource:action" */
export const PERMISSION_MATRIX: Record<InvestmentRole, readonly string[]> = {
    investment_admin: [
        "enquiries:read", "enquiries:update",
        "investor_profiles:read", "investor_profiles:create", "investor_profiles:link",
        "investor_verification:review", "investor_verification:approve",
        "investor_documents:read", "investor_documents:upload", "investor_documents:review", "investor_documents:publish", "investor_documents:download",
        "audit_log:read", "access:read", "access:manage",
    ],
    compliance_officer: [
        "enquiries:read", "enquiries:update",
        "investor_profiles:read",
        "investor_verification:review", "investor_verification:approve",
        "investor_documents:read", "investor_documents:review", "investor_documents:publish", "investor_documents:download",
        "audit_log:read",
    ],
    operations_officer: [
        "enquiries:read", "enquiries:update",
        "investor_profiles:read", "investor_profiles:create", "investor_profiles:link",
        "investor_verification:review",
        "investor_documents:read", "investor_documents:upload", "investor_documents:download",
    ],
    auditor: ["enquiries:read", "investor_profiles:read", "investor_documents:read", "audit_log:read", "access:read"],
    portfolio_manager: [],
    investment_analyst: [],
    fund_accountant: [],
    investor: [],
};

/** What a signed-in person can do, as loaded from the database for them. */
export interface AccessSnapshot {
    roles: InvestmentRole[];
    /** "resource:action" strings the database says this user holds (all-funds scope) */
    permissions: ReadonlySet<string>;
}

export function can(access: Pick<AccessSnapshot, "permissions"> | null | undefined, resource: Resource, action: string): boolean {
    return !!access && access.permissions.has(`${resource}:${action}`);
}

/** Permissions implied by a set of roles, from the matrix. Used for display and tests only. */
export function permissionsForRoles(roles: readonly InvestmentRole[]): Set<string> {
    const out = new Set<string>();
    for (const r of roles) for (const p of PERMISSION_MATRIX[r] || []) out.add(p);
    return out;
}

export function isInvestmentRole(v: unknown): v is InvestmentRole {
    return typeof v === "string" && (INVESTMENT_ROLES as readonly string[]).includes(v);
}
