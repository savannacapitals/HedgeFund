import { redirect } from "next/navigation";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import InvestmentsAdminNav, { type InvNavGroup, type InvNavLink } from "@/components/investments/admin/AdminNav";
import { Unavailable } from "@/components/investments/admin/NoAccess";
import { getInvestmentAccess } from "@/lib/investments/permissions/server";
import { ADMIN_MODULES, moduleVisible, type AdminModule } from "@/lib/investments/adminModules";
import { createClient } from "@/lib/supabase/server";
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

    // Conversations waiting for a reply, limited by row-level security to the offices this person covers.
    let waiting = 0;
    if (ADMIN_MODULES.some((m) => m.path === "messages" && moduleVisible(m, (r) => can(a.access, r as any, "read")))) {
        const { count } = await (await createClient()).from("message_threads").select("id", { count: "exact", head: true }).eq("last_sender", "investor").neq("status", "closed");
        waiting = count ?? 0;
    }
    const mods = ADMIN_MODULES.filter((m) => moduleVisible(m, (r) => can(a.access, r as any, "read")));
    const sub = (g: AdminModule["group"]): InvNavGroup[] => {
        const links: InvNavLink[] = mods.filter((m) => m.group === g).map((m) => ({ label: m.label, href: `/admin/investments/${m.path}`, icon: m.icon, hint: m.hint, badge: m.path === "messages" ? waiting : undefined }));
        return links.length ? [{ label: g, icon: g === "Money" ? "wallet" : g === "Fund" ? "bank" : "shield", links }] : [];
    };
    const groups: InvNavGroup[] = [
        { label: "Overview", icon: "home", href: "/admin/investments", exact: true },
        ...(can(a.access, "funds", "read") ? [{ label: "Dashboard", icon: "chart", href: "/admin/investments/dashboard" } as InvNavGroup] : []),
        ...(can(a.access, "enquiries", "read") || can(a.access, "investor_profiles", "read") ? [{ label: "Investors", icon: "users", href: "/admin/investments/investors" } as InvNavGroup] : []),
        ...sub("Money"), ...sub("Fund"), ...sub("Oversight"),
    ];

    return (
        <div className="space-y-2">
            <AdminPageHeader
                eyebrow="Investment management"
                title="Savanna Strategic Opportunities Fund"
                description="Records here are simulated and hidden from investors until operational recording is switched on."
            />
            <InvestmentsAdminNav groups={groups} />
            {children}
        </div>
    );
}
