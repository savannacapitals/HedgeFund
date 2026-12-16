/**
 * Guides: plain-language answers to the questions people actually search for.
 * Each one is written to be checked: facts come from a named source with the date it was read,
 * and anything that changes (minimum amounts, rates, rules) points back to the official page.
 * Edit the text here; the pages, sitemap and search entries pick it up automatically.
 */
export interface GuideSection {
    id: string;
    heading: string;
    paragraphs?: string[];
    /** Numbered steps, in order. */
    steps?: string[];
    bullets?: string[];
}

export interface Guide {
    slug: string;
    title: string;
    /** Search result description, about 150 characters. */
    description: string;
    /** A few words shown on the card, for example "Government securities". */
    topic: string;
    /** ISO date this version was written. */
    published: string;
    /** Each is one short sentence. */
    inShort: string[];
    sections: GuideSection[];
    sources: Array<{ label: string; url: string; note?: string }>;
    related: Array<{ label: string; href: string }>;
}

export const GUIDES: Guide[] = [
    {
        slug: "how-to-buy-treasury-bills-in-kenya",
        title: "How to buy Treasury bills in Kenya, step by step",
        description:
            "A plain guide to buying Kenyan Treasury bills at the Central Bank auction through DhowCSD: the maturities, how to bid, the minimums, and when you get paid.",
        topic: "Government securities",
        published: "2026-12-16",
        inShort: [
            "Treasury bills are short loans to the Kenyan government. You are paid the face value when they mature.",
            "The Central Bank of Kenya sells them at a weekly auction, in 91, 182 and 364-day maturities.",
            "You can bid yourself through the DhowCSD portal or app, or go through a bank or investment bank that acts as your custodian.",
            "Check the Central Bank page for current minimums and rules before you bid. They can change.",
        ],
        sections: [
            {
                id: "what-is-a-treasury-bill",
                heading: "What a Treasury bill is",
                paragraphs: [
                    "A Treasury bill is a short-term loan you make to the government. You pay less than the face value today, and the government pays you the full face value on the maturity date. The difference is your return.",
                    "Because the return is set when you buy and the borrower is the government, Treasury bills are often treated as one of the lowest-risk places to hold money in a local currency. Low risk is not no risk: inflation can still eat into what the money buys, which is why it helps to look at the real return after inflation and tax.",
                ],
            },
            {
                id: "maturities",
                heading: "The three maturities",
                paragraphs: [
                    "According to the Central Bank of Kenya, Treasury bills are offered every week with maturities of 91, 182 and 364 days. Pick the one that matches when you will need the money back, because selling early is not the same as waiting for maturity.",
                ],
            },
            {
                id: "open-an-account",
                heading: "Opening an account",
                paragraphs: [
                    "Individuals and companies can invest without an intermediary by registering for a CSD account on the DhowCSD portal or app. The other route is a Kenyan commercial or investment bank acting as your custodian, which does the bidding on your behalf.",
                ],
            },
            {
                id: "placing-a-bid",
                heading: "Placing a bid on DhowCSD",
                steps: [
                    "Log in to the Investor Portal and open the Auctions menu.",
                    "Choose the security you want, then select Create bid.",
                    "Choose Competitive or Non-Competitive (explained below).",
                    "Enter the face value in the Amount field. For a competitive bid, also enter the yield you want.",
                    "Select your source of funds, accept the terms and place the bid.",
                ],
                paragraphs: [
                    "Bids can be cancelled before the auction cut-off. Company and joint accounts need one or two approvers, who confirm with a one-time password.",
                ],
            },
            {
                id: "competitive-or-not",
                heading: "Competitive or non-competitive?",
                paragraphs: [
                    "In a non-competitive bid you do not name a rate: you accept the rate the auction produces. In a competitive bid you name the yield you want, and if it is higher than where the auction settles, your bid may not be accepted. In either case the Central Bank can accept or reject bids in full or in part.",
                    "For a first purchase, the non-competitive route is the simpler one to understand.",
                ],
            },
            {
                id: "minimums-and-timing",
                heading: "Minimums and timing",
                paragraphs: [
                    "The Central Bank page, as we read it on 16 December 2026, lists a minimum of Kshs 50,000 for non-competitive bids and Kshs 2,000,000 for competitive bids, in multiples of Kshs 50,000. Auctions are held on Thursdays, or the working day before if Thursday is a public holiday.",
                    "Results appear under the Transactions tab in DhowCSD. Payment is due by 2pm on the settlement date, which is the Monday after the auction. The Central Bank may accept or reject bids in full or in part.",
                    "Minimums and rules are set by the Central Bank and can change, so confirm them on its page before you commit money.",
                ],
            },
            {
                id: "check-the-return",
                heading: "Check what you really earn",
                paragraphs: [
                    "The rate on the auction result is before tax and before inflation. Our real return calculator lets you enter the rate, the tax that applies to you and the inflation figure you want to test, and shows what is left in purchasing power. The numbers you type are your own: the tool does not tell you what tax or inflation to use.",
                ],
            },
        ],
        sources: [
            {
                label: "Central Bank of Kenya: Treasury bills (primary transactions on DhowCSD)",
                url: "https://centralbank.go.ke/cbk-dhowcsd/primary-transactions/",
                note: "Maturities, how to bid, minimums and settlement. Read on 16 December 2026.",
            },
            { label: "Central Bank of Kenya: Treasury bill rates", url: "https://www.centralbank.go.ke/rates/treasury-bills/" },
        ],
        related: [
            { label: "Real return calculator", href: "/tools/real-return" },
            { label: "Kenya rates and markets", href: "/markets" },
            { label: "Savanna Academy courses", href: "/academy" },
        ],
    },
    {
        slug: "real-return-explained",
        title: "Real return explained: why a 10% rate can earn you less",
        description:
            "What 'real return' means, why inflation and tax shrink what an investment earns, and how to work it out for a Treasury bill, bond or savings rate.",
        topic: "Investing basics",
        published: "2026-12-16",
        inShort: [
            "The rate you are quoted is the nominal rate. What matters is what the money can buy afterwards.",
            "Tax takes a share of the interest, and inflation lowers what the rest can buy.",
            "Real return is roughly the rate after tax, adjusted for inflation. If it is zero or negative, you are not getting ahead.",
        ],
        sections: [
            {
                id: "nominal-and-real",
                heading: "Nominal rate versus real return",
                paragraphs: [
                    "A savings account, money market fund or Treasury bill quotes a nominal rate: the percentage of extra money you receive. The real return asks a different question: after tax and after prices have risen, how much more can you actually buy?",
                    "If your money grows by 10% in a year but the things you buy cost 10% more, you are exactly where you started in what you can afford.",
                ],
            },
            {
                id: "the-three-steps",
                heading: "Working it out in three steps",
                steps: [
                    "Start with the quoted rate. Example only: 10%.",
                    "Take off tax on the interest, if it applies to you. Example only: if 15% of the interest is taken, a 10% rate becomes 8.5%.",
                    "Adjust for inflation. Divide (1 + the after-tax rate) by (1 + inflation), then subtract 1. Example only: with 5% inflation, 1.085 divided by 1.05 is about 1.033, so the real return is about 3.3%.",
                ],
                paragraphs: [
                    "These numbers are examples to show the method. They are not today's tax or inflation figures. Use the official figures that apply to you.",
                ],
            },
            {
                id: "break-even",
                heading: "The break-even rate",
                paragraphs: [
                    "The break-even rate is the quoted rate you need just to keep your purchasing power. Working backwards from the example above, with 15% of interest taken and 5% inflation, a quoted rate of about 5.9% leaves you level. Anything above it is genuine growth, and anything below it is a quiet loss.",
                ],
            },
            {
                id: "why-it-matters",
                heading: "Why this changes decisions",
                bullets: [
                    "Two investments with the same quoted rate can leave you with different amounts if one is taxed differently.",
                    "A lower quoted rate with lower tax can beat a higher rate that is fully taxed.",
                    "When inflation moves, yesterday's good rate can stop being one.",
                ],
            },
            {
                id: "try-it",
                heading: "Try it with your own numbers",
                paragraphs: [
                    "Our real return calculator does this arithmetic for you over a number of years and shows the break-even rate. Enter your own rate, tax and inflation assumptions. It is an educational tool and not advice on what to buy.",
                ],
            },
        ],
        sources: [
            { label: "Kenya National Bureau of Statistics: consumer price index and inflation", url: "https://www.knbs.or.ke/", note: "Where official Kenyan inflation figures are published." },
            { label: "Central Bank of Kenya: rates", url: "https://www.centralbank.go.ke/rates/treasury-bills/" },
        ],
        related: [
            { label: "Real return calculator", href: "/tools/real-return" },
            { label: "How to buy Treasury bills in Kenya", href: "/guides/how-to-buy-treasury-bills-in-kenya" },
            { label: "Fee calculator", href: "/investments/fee-calculator" },
        ],
    },
    {
        slug: "how-to-learn-trading-for-beginners",
        title: "How to learn trading: a beginner's path",
        description:
            "A practical order for learning to trade: understand the market first, practise without real money, size every position, keep a journal, and check a broker is licensed.",
        topic: "Trading education",
        published: "2026-12-16",
        inShort: [
            "Learn how markets and risk work before you risk real money.",
            "Practise on a demo account and keep a written record of every trade.",
            "Decide how much you can lose on a trade before you enter it.",
            "In Kenya, check that any broker is licensed before you send money. Regulators have warned against unlicensed online platforms.",
        ],
        sections: [
            {
                id: "start-with-how-markets-work",
                heading: "1. Start with how markets work",
                paragraphs: [
                    "Before charts and strategies, learn what is being traded, who is on the other side, what moves prices, and what it costs to trade. Understanding spreads, fees and how an order is filled stops many early mistakes.",
                    "Start with one market and learn it properly instead of jumping between several.",
                ],
            },
            {
                id: "practise-without-real-money",
                heading: "2. Practise without real money",
                paragraphs: [
                    "A demo or simulated account lets you test ideas with no money at risk. Treat it seriously: follow the same rules you would use with real money, because the habits you build there are the ones you will carry over.",
                    "A demo account cannot teach you how it feels to lose real money, so move to small real amounts slowly, if at all.",
                ],
            },
            {
                id: "decide-your-risk-first",
                heading: "3. Decide how much you can lose before you enter",
                paragraphs: [
                    "Position sizing means choosing the size of a trade so that a loss stays within an amount you set in advance. Many people lose money in trading not from a bad idea but from a trade that was too large for their account.",
                    "Our position size calculator works out the size from your account size, the risk you accept and your stop level.",
                ],
            },
            {
                id: "keep-a-journal",
                heading: "4. Keep a journal",
                paragraphs: [
                    "Write down why you entered, where you planned to exit, what happened and what you learned. Reviewing a journal shows patterns you cannot see in the moment, such as the same mistake repeated, and it is the fastest way to improve. The trading journal on this site is free to use.",
                ],
            },
            {
                id: "check-the-broker",
                heading: "5. Check your broker is licensed",
                paragraphs: [
                    "Kenya's Capital Markets Authority has warned Kenyans against trading foreign exchange online through unlicensed platforms, saying people who do so risk losing their investments and may not be protected by the law.",
                    "Before you deposit anything, check the firm's licence with the regulator directly, not from the firm's own website or a social media message. Be wary of anyone promising guaranteed returns or fast profits.",
                ],
            },
            {
                id: "be-honest-about-risk",
                heading: "Be honest about the risk",
                paragraphs: [
                    "Trading carries a real risk of loss, many beginners lose money, and leverage can make losses larger than the amount you put in. Only trade with money you can afford to lose, and do not borrow to trade. Nothing here is advice to trade or a promise of results.",
                ],
            },
        ],
        sources: [
            {
                label: "The Standard: CMA warns Kenyans against online foreign exchange trading",
                url: "https://www.standardmedia.co.ke/business/article/2001299953/cma-warns-kenyans-against-online-foreign-exchange-trading",
                note: "Published 22 October 2018.",
            },
            { label: "Capital Markets Authority, Kenya", url: "https://cma.or.ke/", note: "Check a firm's licence here." },
        ],
        related: [
            { label: "Position size calculator and trading journal", href: "/tools/position-size" },
            { label: "Savanna Academy courses", href: "/academy" },
            { label: "Private tutoring", href: "/academy/tutoring" },
        ],
    },
];

export function getGuide(slug: string): Guide | undefined {
    return GUIDES.find((g) => g.slug === slug);
}
