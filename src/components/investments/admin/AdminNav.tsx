"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface InvNavItem { label: string; href: string; exact?: boolean }

export default function InvestmentsAdminNav({ items }: { items: InvNavItem[] }) {
    const pathname = usePathname() || "";
    return (
        <nav aria-label="Investment modules" className="mb-6 border-b border-terminal-border">
            <ul className="flex gap-1 overflow-x-auto text-[11px] font-mono">
                {items.map((i) => {
                    const active = i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(i.href + "/");
                    return (
                        <li key={i.href} className="shrink-0">
                            <Link
                                href={i.href}
                                aria-current={active ? "page" : undefined}
                                className={`block whitespace-nowrap border-b-2 px-4 py-2.5 ${active ? "border-terminal-gold font-bold text-terminal-gold" : "border-transparent text-terminal-muted hover:text-terminal-text"}`}
                            >
                                {i.label.toUpperCase()}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
