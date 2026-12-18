export interface SearchPage {
    title: string;
    href: string;
    hint: string;
}

/** Public pages offered by the site search. */
export const SEARCH_PAGES: SearchPage[] = [
    { title: "Home", href: "/", hint: "Savanna Capitals" },
    { title: "Kenya rates and markets", href: "/markets", hint: "Rates desk and chart of the week" },
    { title: "Research library", href: "/research", hint: "Market research and analysis" },
    { title: "Savanna Academy", href: "/academy", hint: "Courses and certificates" },
    { title: "Investments (proposed)", href: "/investments", hint: "Proposed fund information" },
    { title: "Our approach", href: "/investments/approach", hint: "Philosophy, process and team" },
    { title: "Proposed strategies", href: "/investments/strategies", hint: "Investments" },
    { title: "Risk", href: "/investments/risk", hint: "Investments" },
    { title: "Fee calculator", href: "/investments/fee-calculator", hint: "See what fees do to growth" },
    { title: "Investor relations", href: "/investments/investor-relations", hint: "Investor enquiries" },
    { title: "Group training", href: "/training", hint: "Financial education workshops for organisations" },
    { title: "FAQ", href: "/faq", hint: "Answers about Savanna Capitals, the Academy and our tools" },
    { title: "Guides", href: "/guides", hint: "Plain-language answers on investing and trading" },
    { title: "About Savanna Capitals", href: "/about", hint: "Who we are and our editorial standards" },
    { title: "Real return calculator", href: "/tools/real-return", hint: "What a rate earns after tax and inflation" },
    { title: "Trading journal and position size calculator", href: "/tools/position-size", hint: "Size a trade, then log it" },
    { title: "Private trading tutoring", href: "/academy/tutoring", hint: "One-to-one sessions, 8 a month" },
    { title: "Terms of use", href: "/legal/terms", hint: "The rules for using Savanna Capitals" },
    { title: "Privacy policy", href: "/legal/privacy", hint: "How we handle your information" },
    { title: "Cookies and storage", href: "/legal/cookies", hint: "What this site stores in your browser" },
    { title: "Refund policy", href: "/legal/refunds", hint: "Courses, tutoring and the Killzone Journal" },
    { title: "Disclaimer", href: "/legal/disclaimer", hint: "Education, not investment advice" },
    { title: "Pricing", href: "/pricing", hint: "Academy course pricing" },
    { title: "Contact", href: "/contact", hint: "Get in touch" },
    { title: "Verify a certificate", href: "/verify", hint: "Check a Savanna Academy certificate" },
];
