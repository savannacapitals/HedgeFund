import type { CSSProperties } from "react";
import "./invest.css";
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
        <div className="invest-theme flex flex-1 flex-col antialiased" style={{ "--font-inter": SF_STACK, fontFamily: SF_STACK } as CSSProperties}>
            {/* The investments site is always dark: set before first paint so nothing flashes light. */}
            <script dangerouslySetInnerHTML={{ __html: `(function(){var d=document.documentElement;d.dataset.theme="dark";d.classList.add("dark");d.style.colorScheme="dark";})();` }} />
            <InvestHeader mainUrl={main} disclosure={SHORT_DISCLOSURE} />
            <main id="main-content" tabIndex={-1} className="flex-1 overflow-x-clip focus:outline-none">{children}</main>
            <InvestFooter mainUrl={main} />
        </div>
    );
}
