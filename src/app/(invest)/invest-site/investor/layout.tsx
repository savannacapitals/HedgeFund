import type { Metadata } from "next";
import Link from "next/link";

// Member area: kept out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

const TABS = [["Overview", "/investor"], ["Holdings", "/investor/holdings"], ["Performance", "/investor/performance"], ["Transactions", "/investor/transactions"], ["Statements", "/investor/statements"], ["Documents", "/investor/documents"], ["Messages", "/investor/messages"], ["Verification", "/investor/verification"], ["Android app", "/investor/app"]];

export default function InvestorPortalLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="mx-auto max-w-7xl space-y-6 px-6 py-8">
            <h1 className="text-xl font-semibold text-terminal-text">Investor portal</h1>
            <nav aria-label="Investor" className="flex gap-1 overflow-x-auto border-b border-terminal-border pb-3 text-sm">
                {TABS.map(([l, h]) => <Link key={h} href={h} className="shrink-0 rounded px-3 py-1 text-terminal-muted hover:text-terminal-text">{l}</Link>)}
            </nav>
            {children}
        </div>
    );
}
