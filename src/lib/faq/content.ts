/**
 * Frequently asked questions about the website, in plain language.
 * Every answer states only what the site itself says elsewhere (pricing, legal, academy and research pages),
 * so when one of those changes, update the matching answer here. Prices that change are not quoted: the answer points to the page that shows them.
 */
export interface Faq {
    q: string;
    a: string;
    /** Optional page to read more. */
    more?: { label: string; href: string };
}

export interface FaqGroup {
    id: string;
    title: string;
    items: Faq[];
}

export const FAQ_GROUPS: FaqGroup[] = [
    {
        id: "about",
        title: "About Savanna Capitals",
        items: [
            {
                q: "What is Savanna Capitals?",
                a: "Savanna Capitals is an independent investment research and financial education firm based in Nairobi, Kenya. We publish research on African and global markets, teach investing and trading through Savanna Academy, offer free investing tools, and run a multi-asset fund authorised in Mauritius.",
                more: { label: "About us", href: "/about" },
            },
            {
                q: "Where is Savanna Capitals based?",
                a: "Our office is in Nairobi, Kenya. It is our only office.",
                more: { label: "Contact us", href: "/contact" },
            },
            {
                q: "Does Savanna Capitals manage my money or take deposits?",
                a: "We do not take deposits through this website. The Savanna Strategic Opportunities Fund is authorised in Mauritius and open to eligible investors by application. Start with an enquiry; fees and terms are given to eligible investors, and nothing here is an offer to the public.",
                more: { label: "The fund", href: "/investments" },
            },
            {
                q: "Does Savanna Capitals give investment advice?",
                a: "No. Everything on this site is for information and education. It is not personal investment advice and not a recommendation to buy or sell anything. Please read our disclaimer before relying on any of it.",
                more: { label: "Disclaimer", href: "/legal/disclaimer" },
            },
            {
                q: "How do you keep your research honest?",
                a: "Research is published under the Savanna Research byline, figures are taken from their original source with the date, and mistakes are corrected openly. Our editorial standards explain this in full.",
                more: { label: "Editorial standards", href: "/about#standards" },
            },
        ],
    },
    {
        id: "academy",
        title: "Savanna Academy and tutoring",
        items: [
            {
                q: "What is Savanna Academy?",
                a: "Savanna Academy is our education arm. It offers structured courses in trading, financial markets, investment analysis, macroeconomics and risk, with certificates you can verify, plus private tutoring and the Killzone Journal.",
                more: { label: "Browse the Academy", href: "/academy" },
            },
            {
                q: "How much do Academy courses cost?",
                a: "Each course has its own price, shown on the course catalogue. Free courses stay free.",
                more: { label: "See pricing", href: "/pricing" },
            },
            {
                q: "Do I get a certificate, and can someone check it?",
                a: "A certificate of completion is awarded where a course offers one. Anyone can check that a certificate is genuine on our certificate verification page.",
                more: { label: "Verify a certificate", href: "/verify" },
            },
            {
                q: "What is private trading tutoring?",
                a: "One-to-one trading sessions focused on how you read the market, plan a trade and manage risk. There are 8 sessions a month, 2 each week, booked on Google Calendar, with a limited number of places each month. Access runs for one month from payment and is renewed by hand.",
                more: { label: "Private tutoring", href: "/academy/tutoring" },
            },
            {
                q: "Do you run training for organisations and groups?",
                a: "Yes. We run workshops and short programmes for SACCOs and chamas, employers, universities and professional groups, in person in Nairobi or online. Send an enquiry and we will reply with a plan and a quote.",
                more: { label: "Group training", href: "/training" },
            },
            {
                q: "What is the Killzone Journal?",
                a: "The Killzone Journal is Savanna Academy's trading journal community. Access comes with paid courses, and if tutoring places are full you can join its online class instead. Pricing is on the pricing page.",
                more: { label: "See pricing", href: "/pricing" },
            },
            {
                q: "I am a complete beginner. Where do I start?",
                a: "Start with our plain-language guides, try the free calculators, and then look at the course catalogue when you want a structured path. Learn how markets and risk work before you put real money in.",
                more: { label: "Read the guides", href: "/guides" },
            },
        ],
    },
    {
        id: "research",
        title: "Research, rates and free tools",
        items: [
            {
                q: "Is your research free?",
                a: "Yes. The research library is free to read and there is no research paywall today. Custom work for institutions is scoped separately by conversation.",
                more: { label: "Research library", href: "/research" },
            },
            {
                q: "Where can I find Kenya interest rates?",
                a: "The Kenya rates and markets page shows key Kenyan rates with their sources and dates, what changed since the last update, and a chart of the week.",
                more: { label: "Kenya rates and markets", href: "/markets" },
            },
            {
                q: "What free tools do you offer?",
                a: "A real return calculator that shows what a rate earns after tax and inflation, a position size calculator with a trading journal, and a fee calculator that shows what fees do to growth. They are educational tools that use your own numbers.",
                more: { label: "Real return calculator", href: "/tools/real-return" },
            },
            {
                q: "How do I get your research by email?",
                a: "Use the email signup on our home page, research library or Kenya rates page. When you create an account, the option to get our research by email is ticked by default and you can untick it. You can ask to be removed at any time.",
                more: { label: "Research library", href: "/research" },
            },
        ],
    },
    {
        id: "payments",
        title: "Payments, refunds and accounts",
        items: [
            {
                q: "How can I pay?",
                a: "Checkout supports M-Pesa (Pochi la Biashara), bank transfer, or USDC and USDT. Confirmed orders appear on your dashboard.",
                more: { label: "Pricing", href: "/pricing" },
            },
            {
                q: "Can I get a refund?",
                a: "Digital learning is available as soon as your payment is confirmed, so refunds are not automatic. We look at every request fairly and individually, and approved refunds are sent back by the same kind of method where possible. Our refund policy explains when we will, may and will not refund.",
                more: { label: "Refund policy", href: "/legal/refunds" },
            },
            {
                q: "How do I contact Savanna Capitals?",
                a: "Use the contact page. It points to the right place for Academy, research, payments and institutional questions.",
                more: { label: "Contact", href: "/contact" },
            },
        ],
    },
    {
        id: "investing",
        title: "Investing and trading basics",
        items: [
            {
                q: "How do I buy Treasury bills in Kenya?",
                a: "According to the Central Bank of Kenya, Treasury bills are offered every week in 91, 182 and 364-day maturities. You can bid yourself through the DhowCSD portal or app, or go through a bank or investment bank acting as your custodian. Check the Central Bank page for current minimums and rules.",
                more: { label: "Step-by-step guide", href: "/guides/how-to-buy-treasury-bills-in-kenya" },
            },
            {
                q: "How do I start learning to trade?",
                a: "Learn how markets work first, practise on a demo account, decide how much you can lose before you enter any trade, keep a journal, and check that any broker is licensed by the Capital Markets Authority before you send money.",
                more: { label: "A beginner's path to trading", href: "/guides/how-to-learn-trading-for-beginners" },
            },
            {
                q: "Is trading risky?",
                a: "Yes. Trading carries a real risk of loss, many beginners lose money, and leverage can make losses larger than the amount you put in. Only trade with money you can afford to lose, and be wary of anyone promising guaranteed returns.",
                more: { label: "Risk and the fund", href: "/investments/risk" },
            },
        ],
    },
];

export const ALL_FAQS: Faq[] = FAQ_GROUPS.flatMap((g) => g.items);
