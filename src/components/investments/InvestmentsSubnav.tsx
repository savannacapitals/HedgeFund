"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
    { href: "/investments", label: "Overview", exact: true },
    { href: "/investments/approach", label: "Approach" },
    { href: "/investments/strategies", label: "Strategies" },
    { href: "/investments/risk", label: "Risk" },
    { href: "/investments/fee-calculator", label: "Fee calculator" },
    { href: "/investments/investor-relations", label: "Investor relations" },
];

export default function InvestmentsSubnav() {
    const pathname = usePathname() || "";
    return (
        <nav aria-label="Investments sections" className="border-b border-terminal-border bg-terminal-bg">
            <ul className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
                {LINKS.map((l) => {
                    const active = l.exact ? pathname === l.href : pathname === l.href || pathname.startsWith(`${l.href}/`);
                    return (
                        <li key={l.href} className="shrink-0">
                            <Link
                                href={l.href}
                                aria-current={active ? "page" : undefined}
                                className={`block border-b-2 px-3 py-3.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-terminal-gold ${
                                    active ? "border-terminal-text text-terminal-text" : "border-transparent text-terminal-muted hover:text-terminal-text"
                                }`}
                            >
                                {l.label}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
