import "./invest.css";
import InvestFooter from "@/components/investments/site/InvestFooter";
import InvestHeader from "@/components/investments/site/InvestHeader";
import { SHORT_DISCLOSURE } from "@/lib/investments/content";
import { siteOrigin } from "@/lib/seo/site";

// The investments site (invest.savannacapitals.co.ke). The proxy serves it from /invest-site/*.
export default function InvestLayout({ children }: { children: React.ReactNode }) {
    const main = siteOrigin();
    return (
        <div className="invest-theme flex flex-1 flex-col antialiased">
            {/* The investments site is always light: set before first paint so nothing flashes dark. */}
            <script dangerouslySetInnerHTML={{ __html: `(function(){var d=document.documentElement;d.dataset.theme="light";d.classList.remove("dark");d.style.colorScheme="light";})();` }} />
            <InvestHeader mainUrl={main} disclosure={SHORT_DISCLOSURE} />
            <main id="main-content" tabIndex={-1} className="flex-1 overflow-x-clip focus:outline-none">{children}</main>
            <InvestFooter mainUrl={main} />
        </div>
    );
}
