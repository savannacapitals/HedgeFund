export interface SearchPage {
    title: string;
    href: string;
    hint: string;
}

/** Public pages offered by the site search. */
export const SEARCH_PAGES: SearchPage[] = [
    { title: "Home", href: "/", hint: "Savanna Capitals" },
    { title: "Research library", href: "/research", hint: "Market research and analysis" },
    { title: "Savanna Academy", href: "/academy", hint: "Courses and certificates" },
    { title: "Investments (proposed)", href: "/investments", hint: "Proposed fund information" },
    { title: "Our approach", href: "/investments/approach", hint: "Philosophy, process and team" },
    { title: "Proposed strategies", href: "/investments/strategies", hint: "Investments" },
    { title: "Risk", href: "/investments/risk", hint: "Investments" },
    { title: "Fee calculator", href: "/investments/fee-calculator", hint: "See what fees do to growth" },
    { title: "Investor relations", href: "/investments/investor-relations", hint: "Investor enquiries" },
    { title: "Position size calculator", href: "/tools/position-size", hint: "Size a trade by the loss you accept" },
    { title: "Private trading tutoring", href: "/academy/tutoring", hint: "One-to-one sessions, 8 a month" },
    { title: "Pricing", href: "/pricing", hint: "Academy course pricing" },
    { title: "Contact", href: "/contact", hint: "Get in touch" },
    { title: "Verify a certificate", href: "/verify", hint: "Check a Savanna Academy certificate" },
];
