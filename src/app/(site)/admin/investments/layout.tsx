import { redirect } from "next/navigation";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import InvestmentsAdminNav, { type InvNavItem } from "@/components/investments/admin/AdminNav";
import { Unavailable } from "@/components/investments/admin/NoAccess";
import { getInvestmentAccess } from "@/lib/investments/permissions/server";
import { can } from "@/lib/investments/permissions/investmentPermissions";

export const dynamic = "force-dynamic";

/**
 * Server-side gate for /admin/investments. Anyone without an ACTIVE investment role gets nothing,
 * whatever their profiles.role. Each page below then checks its own permission.
 */
export default async function InvestmentsAdminLayout({ children }: { children: React.ReactNode }) {
    const a = await getInvestmentAccess();
    if (a.status === "anonymous") redirect("/login");
    if (a.status === "unavailable") return <Unavailable />;
    if (a.access.roles.length === 0) {
        return (
            <div className="mx-auto max-w-xl px-6 py-24 text-center">
                <h1 className="mb-2 text-2xl font-bold text-terminal-text">No investment access</h1>
                <p className="text-xs text-terminal-muted">This area is for people holding an investment role. Ask an investment administrator.</p>
            </div>
        );
    }

    const items: InvNavItem[] = [{ label: "Overview", href: "/admin/investments", exact: true }];
    if (can(a.access, "funds", "read")) items.push({ label: "Dashboard", href: "/admin/investments/dashboard" });
    if (can(a.access, "enquiries", "read") || can(a.access, "investor_profiles", "read")) items.push({ label: "Investors", href: "/admin/investments/investors" });
    const mods: [string, string, string][] = [["Funds & FX", "funds", "funds"], ["Accounting", "accounting", "journals"], ["Capital", "capital", "commitments"], ["Portfolio", "portfolio", "portfolio"], ["Valuation & NAV", "valuation", "valuations"], ["Fees", "fees", "nav"], ["Strategies", "strategies", "strategies"], ["Compliance", "compliance", "compliance"], ["Risk", "risk", "risk"]];
    for (const [label, path, res] of mods) if (can(a.access, res as any, "read")) items.push({ label, href: `/admin/investments/${path}` });
    if (can(a.access, "audit_log", "read")) items.push({ label: "Audit", href: "/admin/investments/audit" });
    if (can(a.access, "access", "read")) items.push({ label: "Access", href: "/admin/investments/access" });

    return (
        <div className="space-y-2">
            <AdminPageHeader
                eyebrow="Investment management"
                title="Savanna Strategic Opportunities Fund"
                description="Internal terminal. Records entered here are simulated and hidden from investors until operational recording is switched on. Nothing here accepts investor money."
            />
            <InvestmentsAdminNav items={items} />
            {children}
        </div>
    );
}
