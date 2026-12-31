/**
 * Investment permission model: pure data and helpers, safe for server and browser code.
 *
 * The DATABASE is the authority. `investment_has_permission()` and the SECURITY DEFINER functions
 * enforce every rule. This matrix mirrors the seeds in migrations 00019 (access, enquiries, verification, documents) and 00023 (fund accounting) so pages can decide which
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
    | "access"
    // Phase 3 - fund accounting
    | "funds"
    | "currencies"
    | "fx_rates"
    | "accounting_periods"
    | "chart_of_accounts"
    | "journals"
    | "commitments"
    | "capital_calls"
    | "capital_receipts"
    | "subscriptions"
    | "unit_register"
    // Phase 4 - portfolio, valuation, NAV
    | "portfolio"
    | "valuations"
    | "nav"
    // Phase 6 - strategy registry
    | "strategies"
    // Phase 9 - compliance workflows
    | "compliance"
    // Phase 10 - risk register
    | "risk"
    // Scheduled redemptions
    | "redemptions"
    // Investor messages, one resource per office
    | "messages_investor_relations"
    | "messages_accounts"
    | "messages_compliance";

export interface PermissionKey {
    resource: Resource;
    action: string;
}

/** role -> "resource:action" */
export const PERMISSION_MATRIX: Record<InvestmentRole, readonly string[]> = {
    investment_admin: [
        // Investor messages
        "messages_investor_relations:read", "messages_investor_relations:reply", "messages_accounts:read", "messages_accounts:reply", "messages_compliance:read", "messages_compliance:reply",
        // Scheduled redemptions
        "redemptions:read", "redemptions:manage", "redemptions:review", "redemptions:approve", "redemptions:pay",
        "enquiries:read", "enquiries:update",
        "investor_profiles:read", "investor_profiles:create", "investor_profiles:link",
        "investor_verification:review", "investor_verification:approve",
        "investor_documents:read", "investor_documents:upload", "investor_documents:review", "investor_documents:publish", "investor_documents:download",
        "audit_log:read", "access:read", "access:manage",
        // Phase 3
        "funds:read", "funds:create", "funds:manage", "funds:activate", "currencies:read", "currencies:manage", "fx_rates:read", "fx_rates:create", "fx_rates:approve", "accounting_periods:read", "accounting_periods:manage", "chart_of_accounts:read", "chart_of_accounts:manage", "journals:read", "journals:create", "journals:post", "commitments:read", "commitments:create", "commitments:approve", "capital_calls:read", "capital_calls:create", "capital_calls:approve", "capital_receipts:read", "capital_receipts:record", "capital_receipts:confirm", "subscriptions:read", "subscriptions:create", "subscriptions:approve", "subscriptions:issue", "unit_register:read",
        // Phase 4
        "portfolio:read", "portfolio:manage", "portfolio:record", "portfolio:approve", "valuations:read", "valuations:create", "valuations:review", "valuations:approve", "nav:read", "nav:create", "nav:publish",
        // Phase 6
        "strategies:read", "strategies:create", "strategies:publish",
        // Phase 9
        "compliance:read", "compliance:manage", "compliance:sign_off",
        // Phase 10
        "risk:read", "risk:manage", "risk:approve",
    ],
    compliance_officer: [
        // Investor messages
        "messages_compliance:read", "messages_compliance:reply",
        // Scheduled redemptions
        "redemptions:read",
        "enquiries:read", "enquiries:update",
        "investor_profiles:read",
        "investor_verification:review", "investor_verification:approve",
        "investor_documents:read", "investor_documents:review", "investor_documents:publish", "investor_documents:download",
        "audit_log:read",
        // Phase 3
        "funds:read", "fx_rates:read", "journals:read", "commitments:read", "commitments:approve", "capital_calls:read", "capital_receipts:read", "subscriptions:read", "subscriptions:approve", "unit_register:read",
        // Phase 4
        "portfolio:read", "portfolio:approve", "valuations:read", "valuations:approve", "nav:read", "nav:publish",
        // Phase 6
        "strategies:read", "strategies:publish",
        // Phase 9
        "compliance:read", "compliance:manage", "compliance:sign_off",
        // Phase 10
        "risk:read", "risk:manage", "risk:approve",
    ],
    operations_officer: [
        "enquiries:read", "enquiries:update",
        "investor_profiles:read", "investor_profiles:create", "investor_profiles:link",
        "investor_verification:review",
        "investor_documents:read", "investor_documents:upload", "investor_documents:download",
        // Phase 3
        "funds:read", "currencies:read", "commitments:read", "commitments:create", "capital_calls:read", "capital_calls:create", "capital_receipts:read", "capital_receipts:record", "subscriptions:read", "subscriptions:create", "subscriptions:issue", "unit_register:read",
        // Phase 4
        "portfolio:read", "valuations:read", "nav:read",
        // Phase 6
        "strategies:read",
        // Phase 9
        "compliance:read", "compliance:manage",
        // Phase 10
        "risk:read", "risk:manage",
    ],
    auditor: [
        // Scheduled redemptions
        "redemptions:read",
        "enquiries:read", "investor_profiles:read", "investor_documents:read", "audit_log:read", "access:read",
        // Phase 3 (read-only)
        "funds:read", "currencies:read", "fx_rates:read", "accounting_periods:read", "chart_of_accounts:read", "journals:read", "commitments:read", "capital_calls:read", "capital_receipts:read", "subscriptions:read", "unit_register:read",
        // Phase 4
        "portfolio:read", "valuations:read", "nav:read",
        // Phase 6
        "strategies:read",
        // Phase 9
        "compliance:read",
        // Phase 10
        "risk:read",
    ],
    portfolio_manager: ["funds:read", "currencies:read", "fx_rates:read", "portfolio:read", "portfolio:manage", "portfolio:record", "valuations:read", "valuations:create", "nav:read", "strategies:read", "strategies:create", "risk:read", "risk:manage"],
    investment_analyst: ["funds:read", "currencies:read", "fx_rates:read", "portfolio:read", "valuations:read", "nav:read", "strategies:read", "strategies:create", "risk:read"],
    fund_accountant: [
        // Investor messages
        "messages_accounts:read", "messages_accounts:reply",
        // Scheduled redemptions
        "redemptions:read", "redemptions:pay",
        "funds:read", "currencies:read", "fx_rates:read", "fx_rates:create", "fx_rates:approve", "accounting_periods:read", "accounting_periods:manage", "chart_of_accounts:read", "chart_of_accounts:manage", "journals:read", "journals:create", "journals:post", "commitments:read", "capital_calls:read", "capital_calls:create", "capital_receipts:read", "capital_receipts:confirm", "subscriptions:read", "unit_register:read",
        // Phase 4
        "portfolio:read", "valuations:read", "valuations:review", "nav:read", "nav:create",
        // Phase 10
        "risk:read",
    ],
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
