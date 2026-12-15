"use client";

import { type ReactNode } from "react";
import Link from "next/link";
import DashboardShell, { type ShellNavItem } from "@/components/dashboard/DashboardShell";
import { canAccess, type SectionKey } from "@/lib/auth/roles";
import MessageBell from "@/components/admin/MessageBell";

const ALL_ITEMS: { section: SectionKey; label: string; href: string }[] = [
    { section: "overview", label: "Overview", href: "/admin/dashboard" },
    { section: "content", label: "Research & Content", href: "/admin/content" },
    { section: "markets", label: "Markets", href: "/admin/markets" },
    { section: "academy", label: "Academy", href: "/admin/academy" },
    { section: "users", label: "Users & Roles", href: "/admin/users" },
    { section: "orders", label: "Orders & Payments", href: "/admin/orders" },
    { section: "promotions", label: "Promotions", href: "/admin/promotions" },
    { section: "messages", label: "Messages", href: "/admin/messages" },
    { section: "subscribers", label: "Subscribers", href: "/admin/subscribers" },
    { section: "strategy", label: "Strategy advisor", href: "/admin/strategy" },
    { section: "kpis", label: "My KPIs", href: "/admin/my-kpis" },
];

type AdminShellProps = {
    role?: string;
    /** True when the person holds an investment role (separate from profiles.role). */
    showInvestments?: boolean;
    children: ReactNode;
    title?: string;
    subtitle?: string;
    actions?: ReactNode;
};

export default function AdminShell({ role, showInvestments, children, title, subtitle, actions }: AdminShellProps) {
    const navItems: ShellNavItem[] = ALL_ITEMS.filter((i) => canAccess(role, i.section)).map((i) => ({
        label: i.label,
        href: i.href,
        section: i.section,
    }));

    if (showInvestments) navItems.push({ label: "Investments", href: "/admin/investments" });

    // Always offer a way back to the member experience and the public site.
    navItems.push({ label: "Member Dashboard", href: "/dashboard" });
    navItems.push({ label: "View Site", href: "/" });

    return (
        <DashboardShell
            navItems={navItems}
            title={title}
            subtitle={subtitle}
            roleLabel={role ? role.replace("_", " ") : undefined}
            topRight={
                <div className="flex items-center gap-4">
                {canAccess(role, "messages") && <MessageBell />}
                <Link
                    href="/dashboard"
                    className="text-xs text-terminal-muted hover:text-terminal-text transition-colors"
                >
                    Exit admin →
                </Link>
                </div>
            }
            actions={actions}
        >
            {children}
        </DashboardShell>
    );
}
