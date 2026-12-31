import type { Metadata } from "next";
import Link from "next/link";

// Member area: kept out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

const TABS = [["Overview", "/investor"], ["Holdings", "/investor/holdings"], ["Performance", "/investor/performance"], ["Transactions", "/investor/transactions"], ["Statements", "/investor/statements"], ["Documents", "/investor/documents"], ["Messages", "/investor/messages"], ["Verification", "/investor/verification"], ["Android app", "/investor/app"]];

export default function InvestorLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="space-y-6">
            <nav aria-label="Investor" className="flex flex-wrap gap-1 border-b border-terminal-border pb-3 text-sm">
                {TABS.map(([l, h]) => <Link key={h} href={h} className="rounded px-3 py-1 text-terminal-muted hover:text-terminal-text">{l}</Link>)}
            </nav>
            {children}
        </div>
    );
}
