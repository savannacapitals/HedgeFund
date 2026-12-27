import Link from "next/link";
import BrandMark from "@/components/BrandMark";

const columns = [
    {
        title: "Platform",
        links: [
            { href: "/#platform", label: "How it works" },
            { href: "/investments", label: "Investments" },
            { href: "/investments/investor-relations", label: "Investor relations" },
            { href: "/investments/investor-relations/governance-framework", label: "Governance framework" },
            { href: "/investments/investor-relations/risk-management-policy", label: "Risk management policy" },
            { href: "/research", label: "Research library" },
            { href: "/guides", label: "Guides" },
            { href: "/markets", label: "Kenya rates and markets" },
            { href: "/academy", label: "Savanna Academy" },
            { href: "/pricing", label: "Pricing" },
        ],
    },
    {
        title: "Learn",
        links: [
            { href: "/academy", label: "Course catalogue" },
            { href: "/academy/tutoring", label: "Private tutoring" },
            { href: "/training", label: "Group training" },
            { href: "/dashboard", label: "Your dashboard" },
            { href: "/tools/position-size", label: "Journal and position size calculator" },
            { href: "/tools/real-return", label: "Real return calculator" },
            { href: "/verify", label: "Verify a certificate" },
            { href: "/community/killzone", label: "Killzone Journal" },
        ],
    },
    {
        title: "Company",
        links: [
            { href: "/about", label: "About" },
            { href: "/faq", label: "FAQ" },
            { href: "/contact", label: "Contact" },
        ],
    },
    {
        title: "Legal",
        links: [
            { href: "/legal/terms", label: "Terms of use" },
            { href: "/legal/privacy", label: "Privacy policy" },
            { href: "/legal/cookies", label: "Cookies" },
            { href: "/legal/refunds", label: "Refund policy" },
            { href: "/legal/disclaimer", label: "Disclaimer" },
        ],
    },
];

export default function SiteFooter() {
    const year = new Date().getFullYear();
    return (
        <footer className="site-footer">
            <div className="footer-grid">
                <div className="footer-brand">
                    <Link href="/" className="brand-lockup" aria-label="Savanna Capitals home">
                        <BrandMark />
                    </Link>
                    <p>Independent thinking. African perspective. Global context.</p>
                    <p className="footer-brand-note">Research, education and guidance. Not investment advice, job placement or a guarantee of work.</p>
                </div>
                {columns.map((column) => (
                    <div className="footer-col" key={column.title}>
                        <h2>{column.title}</h2>
                        {column.links.map((link) => (
                            <Link href={link.href} key={link.href + link.label}>
                                {link.label}
                            </Link>
                        ))}
                    </div>
                ))}
            </div>
            <div className="footer-bottom">
                <span>© {year} Savanna Capitals. All rights reserved.</span>
                <span>Research and education platform. Not investment advice. The fund is open to eligible investors only; nothing here is an offer to the public.</span>
            </div>
        </footer>
    );
}
