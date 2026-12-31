import { readsAny } from "./messages";
import type { IconName } from "@/components/investments/admin/icons";

export interface AdminModule { group: "Money" | "Fund" | "Oversight"; label: string; path: string; icon: IconName; hint: string; resource: string; /** also visible to holders of any of these */ also?: string[] }

/** The investment admin modules, shared by the navigation and the overview. `resource` is the permission needed to read it. */
export const ADMIN_MODULES: AdminModule[] = [
    { group: "Money", label: "Capital", path: "capital", icon: "coins", hint: "Commitments, calls, receipts and subscriptions", resource: "commitments" },
    { group: "Money", label: "Accounting", path: "accounting", icon: "book", hint: "Journals and the ledger", resource: "journals" },
    { group: "Money", label: "Redemptions", path: "redemptions", icon: "coins", hint: "Terms, dealing dates and investor requests", resource: "redemptions" },
    { group: "Money", label: "Fees", path: "fees", icon: "percent", hint: "Tier terms, fee runs and charges", resource: "nav" },
    { group: "Fund", label: "Funds and FX", path: "funds", icon: "bank", hint: "Fund set-up, currencies and rates", resource: "funds" },
    { group: "Fund", label: "Portfolio", path: "portfolio", icon: "layers", hint: "Instruments and holdings", resource: "portfolio" },
    { group: "Fund", label: "Valuation and NAV", path: "valuation", icon: "scale", hint: "Prepare, approve and publish", resource: "valuations" },
    { group: "Fund", label: "Strategies", path: "strategies", icon: "target", hint: "The strategy registry", resource: "strategies" },
    { group: "Oversight", label: "Messages", path: "messages", icon: "mail", hint: "Investor conversations by office", resource: "messages_investor_relations", also: ["messages_accounts", "messages_compliance"] },
    { group: "Oversight", label: "Compliance", path: "compliance", icon: "check", hint: "Tasks and sign-off", resource: "compliance" },
    { group: "Oversight", label: "Risk", path: "risk", icon: "alert", hint: "The risk register", resource: "risk" },
    { group: "Oversight", label: "Audit", path: "audit", icon: "log", hint: "Permanent record of actions", resource: "audit_log" },
    { group: "Oversight", label: "Access", path: "access", icon: "key", hint: "Roles and who holds them", resource: "access" },
];

/** A module shows when the person can read its resource, or any of its alternatives. */
export const moduleVisible = (m: AdminModule, canRead: (resource: string) => boolean) => readsAny([m.resource, ...(m.also ?? [])], canRead);
