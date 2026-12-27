import Link from "next/link";
import BrandMark from "@/components/BrandMark";
import { SHORT_DISCLOSURE } from "@/lib/investments/content";

export default function InvestFooter({ mainUrl }: { mainUrl: string }) {
    const m = (path: string) => `${mainUrl}${path}`;
    return (
        <footer className="border-t border-terminal-gold/30 bg-terminal-bg">
            <div className="mx-auto max-w-7xl px-6 py-14 text-sm">
                <div className="grid gap-8 sm:grid-cols-3">
                    <div>
                        <BrandMark variant="tree" />
                        <p className="mt-4 font-semibold text-terminal-text">Savanna Investments</p>
                        <p className="mt-2 leading-6 text-terminal-muted">The investments arm of Savanna Capitals, Nairobi.</p>
                    </div>
                    <div>
                        <p className="font-medium text-terminal-text">This site</p>
                        <ul className="mt-2 space-y-1.5 text-terminal-muted">
                            <li><Link href="/approach" className="hover:text-terminal-text">Approach</Link></li>
                            <li><Link href="/strategies" className="hover:text-terminal-text">Strategies</Link></li>
                            <li><Link href="/risk" className="hover:text-terminal-text">Risk</Link></li>
                            <li><Link href="/investor-relations" className="hover:text-terminal-text">Investor relations</Link></li>
                            <li><Link href="/investor-relations/investment-thesis" className="hover:text-terminal-text">Investment thesis</Link></li>
                            <li><Link href="/investor-relations/governance-framework" className="hover:text-terminal-text">Governance framework</Link></li>
                            <li><Link href="/investor-relations/risk-management-policy" className="hover:text-terminal-text">Risk management policy</Link></li>
                            <li><Link href="/investor-relations/due-diligence-checklist" className="hover:text-terminal-text">Due diligence checklist</Link></li>
                        </ul>
                    </div>
                    <div>
                        <p className="font-medium text-terminal-text">Savanna Capitals</p>
                        <ul className="mt-2 space-y-1.5 text-terminal-muted">
                            <li><a href={m("/")} className="hover:text-terminal-text">Main site</a></li>
                            <li><a href={m("/research")} className="hover:text-terminal-text">Research</a></li>
                            <li><a href={m("/academy")} className="hover:text-terminal-text">Academy</a></li>
                            <li><a href={m("/about")} className="hover:text-terminal-text">About</a></li>
                            <li><a href={m("/legal/terms")} className="hover:text-terminal-text">Terms</a></li>
                            <li><a href={m("/legal/privacy")} className="hover:text-terminal-text">Privacy</a></li>
                            <li><a href={m("/legal/disclaimer")} className="hover:text-terminal-text">Disclaimer</a></li>
                        </ul>
                    </div>
                </div>
                <p className="mt-8 border-t border-terminal-border pt-6 text-xs leading-5 text-terminal-muted">{SHORT_DISCLOSURE}</p>
            </div>
        </footer>
    );
}
