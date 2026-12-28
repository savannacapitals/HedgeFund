"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandMark from "@/components/BrandMark";
import { Icon, type IconName } from "@/components/investments/admin/icons";

export type ShellNavItem = {
    label: string;
    href: string;
    section?: string;
    badge?: string | number;
    /** Optional icon and group heading. Items with the same group are shown together under its heading. */
    icon?: IconName;
    group?: string;
};

type DashboardShellProps = {
    children: ReactNode;
    navItems: ShellNavItem[];
    title?: string;
    subtitle?: string;
    roleLabel?: string;
    topRight?: ReactNode;
    /** Optional secondary actions under the title */
    actions?: ReactNode;
};

/**
 * Shared institutional shell for all role dashboards.
 * Collapsible sidebar on desktop, drawer on mobile.
 * Keeps visual language consistent across Admin, Learner, AI, Research.
 */
export default function DashboardShell({
    children,
    navItems,
    title,
    subtitle,
    roleLabel,
    topRight,
    actions,
}: DashboardShellProps) {
    const pathname = usePathname() || "";
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);

    const isActive = (href: string) =>
        pathname === href || pathname.startsWith(href + "/");

    const NavList = ({ onNavigate, compact = false }: { onNavigate?: () => void; compact?: boolean }) => {
        const groups: { name: string | undefined; items: ShellNavItem[] }[] = [];
        for (const it of navItems) {
            const last = groups[groups.length - 1];
            if (last && last.name === it.group) last.items.push(it);
            else groups.push({ name: it.group, items: [it] });
        }
        return (
            <nav className="flex flex-col gap-4 px-3">
                {groups.map((g, gi) => (
                    <div key={`${g.name ?? "_"}-${gi}`}>
                        {g.name && !compact && <p className="mb-1.5 px-3 text-xs font-medium text-terminal-muted/80">{g.name}</p>}
                        {g.name && compact && gi > 0 && <div className="mx-3 mb-2 border-t border-terminal-border" />}
                        <div className="flex flex-col gap-0.5">
                            {g.items.map((item) => {
                                const active = isActive(item.href);
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        onClick={onNavigate}
                                        title={compact ? item.label : undefined}
                                        aria-current={active ? "page" : undefined}
                                        className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-terminal-gold ${compact ? "justify-center" : ""} ${
                                            active ? "bg-terminal-gold/[0.12] text-terminal-text" : "text-terminal-muted hover:bg-terminal-surface hover:text-terminal-text"
                                        }`}
                                    >
                                        {active && <span aria-hidden className="absolute left-0 top-2 bottom-2 w-1 rounded-full bg-terminal-gold" />}
                                        {item.icon && <span className={active ? "text-terminal-gold" : "text-terminal-muted group-hover:text-terminal-text"}><Icon name={item.icon} className="h-[18px] w-[18px]" /></span>}
                                        {!compact && <span className="truncate">{item.label}</span>}
                                        {!compact && item.badge != null && (
                                            <span className="ml-auto rounded-full bg-terminal-gold/15 px-2 py-0.5 text-xs font-semibold tabular-nums text-terminal-gold">{item.badge}</span>
                                        )}
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </nav>
        );
    };

    return (
        <div className="min-h-screen bg-[radial-gradient(1200px_600px_at_20%_-10%,rgb(var(--t-gold)/0.14),transparent),linear-gradient(180deg,rgb(var(--t-surface)),rgb(var(--t-bg)))] lg:p-4 text-terminal-text antialiased" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif' }}>
            <div className="flex min-h-screen bg-terminal-bg lg:min-h-[calc(100vh-2rem)] lg:overflow-clip lg:rounded-[28px] lg:border lg:border-terminal-border lg:shadow-2xl lg:shadow-black/20">
            {/* Desktop sidebar */}
            <aside
                className={`
                    hidden lg:flex flex-col border-r border-terminal-border bg-terminal-surface/60
                    transition-[width] duration-200 ease-out
                    ${collapsed ? "w-[72px]" : "w-[240px]"}
                `}
            >
                <div className="h-14 flex items-center px-4 border-b border-terminal-border shrink-0">
                    <Link href="/" className="flex items-center min-w-0" aria-label="Savanna Capitals home">
                        {collapsed ? <BrandMark variant="tree" height={18} /> : <BrandMark height={44} />}
                    </Link>
                </div>

                <div className="flex-1 overflow-y-auto py-4">
                    <NavList compact={collapsed} />
                </div>

                <div className="p-3 border-t border-terminal-border">
                    <button
                        type="button"
                        onClick={() => setCollapsed((c) => !c)}
                        className="w-full flex items-center justify-center gap-2 rounded-xl px-2 py-2 text-xs text-terminal-muted hover:text-terminal-text hover:bg-terminal-surface transition-colors"
                        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    >
                        <span className="font-mono">{collapsed ? "»" : "«"}</span>
                        {!collapsed && <span>Collapse</span>}
                    </button>
                </div>
            </aside>

            {/* Main column */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* Top bar */}
                <header className="h-14 shrink-0 border-b border-terminal-border bg-terminal-bg/90 backdrop-blur-sm sticky top-0 z-30 shadow-sm shadow-black/5">
                    <div className="h-full max-w-[1600px] mx-auto px-4 sm:px-6 flex items-center gap-4">
                        {/* Mobile menu trigger */}
                        <button
                            type="button"
                            className="lg:hidden p-2 -ml-2 rounded-xl text-terminal-muted hover:text-terminal-text hover:bg-terminal-surface"
                            onClick={() => setMobileOpen(true)}
                            aria-label="Open navigation"
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                                <path d="M4 7h16M4 12h16M4 17h16" />
                            </svg>
                        </button>

                        <div className="min-w-0 flex-1">
                            {title && (
                                <div>
                                    <h1 className="text-base sm:text-lg font-semibold tracking-tight truncate">
                                        {title}
                                    </h1>
                                    {subtitle && (
                                        <p className="text-xs text-terminal-muted truncate">
                                            {subtitle}
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            {roleLabel && (
                                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-terminal-gold/15 text-xs font-medium capitalize text-terminal-gold">
                                    {roleLabel}
                                </span>
                            )}
                            {topRight}
                        </div>
                    </div>
                </header>

                {/* Page actions row */}
                {actions && (
                    <div className="border-b border-terminal-border bg-terminal-surface/30">
                        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center gap-2">
                            {actions}
                        </div>
                    </div>
                )}

                {/* Content */}
                <div className="flex-1">
                    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 sm:py-8">{children}</div>
                </div>
            </div>

            </div>
            {/* Mobile drawer */}
            {mobileOpen && (
                <>
                    <div
                        className="fixed inset-0 z-40 bg-black/60 lg:hidden"
                        onClick={() => setMobileOpen(false)}
                    />
                    <div className="fixed inset-y-0 left-0 z-50 w-[280px] bg-terminal-bg border-r border-terminal-border flex flex-col lg:hidden">
                        <div className="h-14 flex items-center justify-between px-4 border-b border-terminal-border">
                            <Link href="/" className="flex items-center" aria-label="Savanna Capitals home" onClick={() => setMobileOpen(false)}>
                                <BrandMark height={44} />
                            </Link>
                            <button
                                type="button"
                                className="p-2 text-terminal-muted hover:text-terminal-text"
                                onClick={() => setMobileOpen(false)}
                                aria-label="Close"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto py-4">
                            <NavList onNavigate={() => setMobileOpen(false)} />
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
