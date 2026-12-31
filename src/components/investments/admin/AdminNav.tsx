"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./icons";

export interface InvNavLink { label: string; href: string; icon: IconName; hint?: string; badge?: number }
export interface InvNavGroup { label: string; icon: IconName; href?: string; exact?: boolean; links?: InvNavLink[] }

const isActive = (pathname: string, href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(href + "/"));

/** Investment admin navigation: a few groups, each a link or a dropdown of related modules. */
export default function InvestmentsAdminNav({ groups }: { groups: InvNavGroup[] }) {
    const pathname = usePathname() || "";
    const [open, setOpen] = useState<string | null>(null);
    const root = useRef<HTMLElement>(null);

    useEffect(() => setOpen(null), [pathname]);
    useEffect(() => {
        const onDown = (e: MouseEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(null); };
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
    }, []);

    const base = "inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-terminal-gold";
    const on = "bg-terminal-gold/15 text-terminal-gold";
    const off = "text-terminal-muted hover:bg-terminal-surface hover:text-terminal-text";

    return (
        <nav ref={root} aria-label="Investment modules" className="mb-6 rounded-xl border border-terminal-border bg-terminal-surface/60 p-1.5">
            <ul className="flex flex-wrap items-center gap-1">
                {groups.map((g) => {
                    const active = g.links ? g.links.some((l) => isActive(pathname, l.href)) : isActive(pathname, g.href!, g.exact);
                    if (!g.links) {
                        return (
                            <li key={g.label}>
                                <Link href={g.href!} aria-current={active ? "page" : undefined} className={`${base} ${active ? on : off}`}>
                                    <Icon name={g.icon} />{g.label}
                                </Link>
                            </li>
                        );
                    }
                    const isOpen = open === g.label;
                    return (
                        <li key={g.label} className="relative">
                            <button type="button" aria-expanded={isOpen} aria-haspopup="menu" onClick={() => setOpen(isOpen ? null : g.label)} className={`${base} ${active ? on : off}`}>
                                <Icon name={g.icon} />{g.label}
                                {!isOpen && g.links.some((l) => l.badge) && <span className="rounded-full bg-terminal-gold px-1.5 text-[11px] font-bold leading-5 text-terminal-bg" aria-label="Items waiting">{g.links.reduce((n, l) => n + (l.badge || 0), 0)}</span>}
                                <Icon name="chevron" className={`h-3.5 w-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                            </button>
                            {isOpen && (
                                <ul role="menu" className="absolute left-0 top-full z-30 mt-2 w-72 rounded-xl border border-terminal-border bg-terminal-bg p-1.5 shadow-xl shadow-black/30">
                                    {g.links.map((l) => {
                                        const a = isActive(pathname, l.href);
                                        return (
                                            <li key={l.href} role="none">
                                                <Link role="menuitem" href={l.href} aria-current={a ? "page" : undefined} className={`flex items-start gap-3 rounded-lg px-3 py-2.5 ${a ? "bg-terminal-gold/10" : "hover:bg-terminal-surface"}`}>
                                                    <span className={`mt-0.5 ${a ? "text-terminal-gold" : "text-terminal-muted"}`}><Icon name={l.icon} /></span>
                                                    <span>
                                                        <span className={`block text-sm font-medium ${a ? "text-terminal-gold" : "text-terminal-text"}`}>{l.label}{!!l.badge && <span className="ml-2 rounded-full bg-terminal-gold px-1.5 text-[11px] font-bold leading-5 text-terminal-bg">{l.badge}</span>}</span>
                                                        {l.hint && <span className="block text-xs leading-5 text-terminal-muted">{l.hint}</span>}
                                                    </span>
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
