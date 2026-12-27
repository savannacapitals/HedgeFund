export type NavChild = { label: string; href: string; description: string };
export type NavItem = {
    label: string;
    href: string;
    highlight?: boolean;
    /** Pages listed in the dropdown (desktop) or the expandable section (phone). */
    children?: NavChild[];
    /** True when the topic has no page of its own, so clicking it only opens the list. */
    menuOnly?: boolean;
};

export const MAIN_NAV: NavItem[] = [
    { label: "Platform", href: "/#platform" },
    {
        label: "Investments",
        href: "/investments",
        children: [
            { label: "Our approach", href: "/investments/approach", description: "How we think about investing, and who is behind it" },
            { label: "Strategies", href: "/investments/strategies", description: "The strategies we are proposing" },
            { label: "Risk", href: "/investments/risk", description: "How we think about and limit risk" },
            { label: "Fee calculator", href: "/investments/fee-calculator", description: "An illustration only, using your own assumptions" },
            { label: "Investor relations", href: "/investments/investor-relations", description: "Investor documents, due diligence and enquiries" },
        ],
    },
    {
        label: "Research",
        href: "/research",
        children: [
            { label: "Research library", href: "/research", description: "Reports on African and global markets" },
            { label: "Guides", href: "/guides", description: "Plain-language answers on investing and trading" },
            { label: "Kenya rates and markets", href: "/markets", description: "Rates with their sources, and the chart of the week" },
        ],
    },
    {
        label: "Academy",
        href: "/academy",
        children: [
            { label: "Course catalogue", href: "/academy", description: "Structured courses in markets and investing" },
            { label: "Private tutoring", href: "/academy/tutoring", description: "One-to-one sessions" },
            { label: "Group training", href: "/training", description: "Workshops for organisations" },
            { label: "Verify a certificate", href: "/verify", description: "Check a Savanna Academy certificate" },
        ],
    },
    {
        label: "Tools",
        href: "/tools/real-return",
        menuOnly: true,
        children: [
            { label: "Real return calculator", href: "/tools/real-return", description: "What a rate earns after tax and inflation" },
            { label: "Position size calculator", href: "/tools/position-size", description: "Size a trade, then log it in the journal" },
            { label: "Fee calculator", href: "/investments/fee-calculator", description: "An illustration of how fees work" },
        ],
    },
    { label: "Pricing", href: "/pricing" },
];

function matches(href: string, pathname: string) {
    if (href.startsWith("/#")) return pathname === "/";
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
}

/** True for the topic's own page and for any page listed under it. */
export function navItemIsActive(href: string, pathname: string, children: NavChild[] = []) {
    return matches(href, pathname) || children.some((c) => matches(c.href, pathname));
}
