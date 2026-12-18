import type { CSSProperties } from "react";
import InvestmentsSubnav from "@/components/investments/InvestmentsSubnav";
import { SHORT_DISCLOSURE } from "@/lib/investments/content";

// Apple-system type stack: SF Pro on Apple devices, Inter (already loaded site-wide) everywhere else.
// Overriding --font-inter for this section switches every `font-sans` element below to it.
const SF_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif';

export default function InvestmentsLayout({ children }: { children: React.ReactNode }) {
    return (
        <div style={{ "--sf-stack": SF_STACK } as CSSProperties}>
            <div className="antialiased" style={{ "--font-inter": "var(--sf-stack)", fontFamily: "var(--sf-stack)" } as CSSProperties}>
                <div role="note" className="border-b border-terminal-border bg-terminal-surface px-6 py-2 text-center text-xs leading-5 text-terminal-muted">
                    {SHORT_DISCLOSURE}
                </div>
                <InvestmentsSubnav />
                {children}
            </div>
        </div>
    );
}
