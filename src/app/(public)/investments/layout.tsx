import { Playfair_Display } from "next/font/google";
import InvestmentsSubnav from "@/components/investments/InvestmentsSubnav";
import { SHORT_DISCLOSURE } from "@/lib/investments/content";

// Editorial headline face, loaded for the investments section only (same family and variable as Research).
const headline = Playfair_Display({ subsets: ["latin"], variable: "--font-headline", display: "swap" });

export default function InvestmentsLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className={headline.variable}>
            <div role="note" className="border-b border-terminal-border bg-terminal-surface px-6 py-2 text-center text-[11px] leading-5 text-terminal-muted">
                {SHORT_DISCLOSURE}
            </div>
            <InvestmentsSubnav />
            {children}
        </div>
    );
}
