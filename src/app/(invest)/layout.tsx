import type { CSSProperties } from "react";
import InvestFooter from "@/components/investments/site/InvestFooter";
import InvestHeader from "@/components/investments/site/InvestHeader";
import { SHORT_DISCLOSURE } from "@/lib/investments/content";
import { siteOrigin } from "@/lib/seo/site";

// Apple-system type stack: SF Pro on Apple devices, Inter (already loaded site-wide) everywhere else.
const SF_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif';

// The investments site (invest.savannacapitals.co.ke). The proxy serves it from /invest-site/*.
export default function InvestLayout({ children }: { children: React.ReactNode }) {
    const main = siteOrigin();
    return (
        <div className="flex flex-1 flex-col antialiased" style={{ "--font-inter": SF_STACK, fontFamily: SF_STACK } as CSSProperties}>
            <InvestHeader mainUrl={main} />
            <div role="note" className="border-b border-terminal-border bg-terminal-surface px-6 py-2 text-center text-xs leading-5 text-terminal-muted">
                {SHORT_DISCLOSURE}
            </div>
            <main className="flex-1 overflow-x-clip">{children}</main>
            <InvestFooter mainUrl={main} />
        </div>
    );
}
