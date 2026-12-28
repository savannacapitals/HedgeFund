"use client";

import { type ReactNode } from "react";
import Link from "next/link";
import DashboardShell, { type ShellNavItem } from "@/components/dashboard/DashboardShell";
import { canAccess, type SectionKey } from "@/lib/auth/roles";
import type { IconName } from "@/components/investments/admin/icons";
import MessageBell from "@/components/admin/MessageBell";

const ALL_ITEMS: { section: SectionKey; label: string; href: string; icon: IconName; group: string }[] = [
    { section: "overview", label: "Overview", href: "/admin/dashboard", icon: "gauge", group: "Workspace" },
    { section: "messages", label: "Messages", href: "/admin/messages", icon: "mail", group: "Workspace" },
    { section: "kpis", label: "My KPIs", href: "/admin/my-kpis", icon: "target", group: "Workspace" },
    { section: "content", label: "Research and content", href: "/admin/content", icon: "pen", group: "Publishing" },
    { section: "markets", label: "Markets", href: "/admin/markets", icon: "trend", group: "Publishing" },
    { section: "strategy", label: "Strategy advisor", href: "/admin/strategy", icon: "bulb", group: "Publishing" },
    { section: "academy", label: "Academy", href: "/admin/academy", icon: "cap", group: "Learning and people" },
    { section: "users", label: "Users and roles", href: "/admin/users", icon: "users", group: "Learning and people" },
    { section: "subscribers", label: "Subscribers", href: "/admin/subscribers", icon: "inbox", group: "Learning and people" },
    { section: "orders", label: "Orders and payments", href: "/admin/orders", icon: "receipt", group: "Revenue" },
    { section: "promotions", label: "Promotions", href: "/admin/promotions", icon: "tag", group: "Revenue" },
];

type AdminShellProps = {
    role?: string;
    /** True when the person holds an investment role (separate from profiles.role). */
    showInvestments?: boolean;
    /** True only for the founder (see founderCheck). */
    showBooks?: boolean;
    children: ReactNode;
    title?: string;
    subtitle?: string;
    actions?: ReactNode;
};

export default function AdminShell({ role, showInvestments, showBooks, children, title, subtitle, actions }: AdminShellProps) {
    const navItems: ShellNavItem[] = ALL_ITEMS.filter((i) => canAccess(role, i.section)).map((i) => ({
        label: i.label,
        href: i.href,
        section: i.section,
        icon: i.icon,
        group: i.group,
    }));

    if (showBooks) navItems.push({ label: "Company books", href: "/admin/books", icon: "receipt", group: "Revenue" });
    if (showInvestments) navItems.push({ label: "Investments", href: "/admin/investments", icon: "bank", group: "Investments" });

    // Always offer a way back to the member experience and the public site.
    navItems.push({ label: "Member dashboard", href: "/dashboard", icon: "user", group: "Quick links" });
    navItems.push({ label: "View site", href: "/", icon: "external", group: "Quick links" });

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
