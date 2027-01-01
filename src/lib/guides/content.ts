/**
 * Guides: plain-language answers to the questions people actually search for.
 * Each one is written to be checked: facts come from a named source with the date it was read,
 * and anything that changes (minimum amounts, rates, rules) points back to the official page.
 * Edit the text here; the pages, sitemap and search entries pick it up automatically.
 */
import { FIXED_INCOME_GUIDES } from "./fixed-income";
import { MORE_GUIDES } from "./more";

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
    /** ISO date of the last real change to the text. Leave out until the guide is edited. */
    updated?: string;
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
    {
        slug: "how-to-buy-treasury-bonds-in-kenya",
        title: "How to buy Treasury bonds in Kenya",
        description:
            "What Kenyan Treasury bonds are, how the interest is paid, the difference between fixed-rate, zero-coupon and infrastructure bonds, and how to bid for one through DhowCSD.",
        topic: "Government securities",
        published: "2026-12-16",
        inShort: [
            "A Treasury bond is a medium to long-term loan to the government. Most pay interest twice a year.",
            "Most are fixed-rate, so the rate set at auction stays the same for the life of the bond.",
            "You buy through the Central Bank's DhowCSD portal or app, or through a bank or investment bank acting as your custodian.",
            "Always read the prospectus for the specific bond: it states the rate, the maturity and how the returns are taxed.",
        ],
        sections: [
            {
                id: "what-is-a-treasury-bond",
                heading: "What a Treasury bond is",
                paragraphs: [
                    "A Treasury bond is a loan to the government for a longer period than a Treasury bill. According to the Central Bank of Kenya, bonds are offered for between one and 30 years and usually pay interest every six months.",
                    "Most Kenyan bonds are fixed-rate: the interest rate is set at the auction and does not change for the life of the bond. That makes the income predictable, but it also means that if market rates rise after you buy, you are stuck with the lower rate until the bond matures.",
                ],
            },
            {
                id: "types-of-bond",
                heading: "Types of bond",
                bullets: [
                    "Fixed-coupon bonds: pay a set rate of interest, usually twice a year, then return the face value at maturity.",
                    "Infrastructure bonds: raise money for specified projects. The Central Bank says their returns are tax exempt.",
                    "Zero-coupon bonds: sold at a discount, pay no interest, and are typically short-term. Your return is the difference between what you pay and the face value.",
                ],
                paragraphs: [
                    "For bonds other than infrastructure bonds, the Central Bank says the prospectus shows how much tax applies to the returns. It does not give a rate on the page, so read each bond's prospectus rather than relying on a number you have heard elsewhere.",
                ],
            },
            {
                id: "how-to-buy",
                heading: "How to buy",
                steps: [
                    "Register for a CSD account on the DhowCSD web portal or app, or choose a Kenyan commercial or investment bank to act as your custodian.",
                    "Find the bond on offer in the auction calendar and read its prospectus: the rate, maturity, tax treatment and closing date.",
                    "Place your bid by face value. Choose competitive (you name the yield you want) or non-competitive (you accept the rate the auction produces).",
                    "If your bid is successful, pay by 2pm on the settlement date, which the Central Bank gives as the Monday after the auction.",
                ],
                paragraphs: [
                    "Bidding can also be done by USSD through Treasury Mobile Direct. The Central Bank page does not state a minimum amount for bonds, so check the current prospectus for it.",
                ],
            },
            {
                id: "before-you-commit",
                heading: "Before you commit",
                bullets: [
                    "Match the maturity to when you will need the money. Selling a bond early means accepting whatever price the market offers then.",
                    "Compare the rate after tax with inflation, not just the headline coupon. Our real return calculator does this.",
                    "Government bonds are not risk-free: prices move when interest rates move, and inflation can erode fixed payments.",
                ],
            },
        ],
        sources: [
            {
                label: "Central Bank of Kenya: Treasury bonds",
                url: "https://centralbank.go.ke/?p=12244",
                note: "Read on 16 December 2026. The page is not consistent about how often bonds are auctioned, so check the current auction calendar.",
            },
            { label: "Central Bank of Kenya: DhowCSD primary transactions", url: "https://centralbank.go.ke/cbk-dhowcsd/primary-transactions/" },
        ],
        related: [
            { label: "How to buy Treasury bills in Kenya", href: "/guides/how-to-buy-treasury-bills-in-kenya" },
            { label: "Real return calculator", href: "/tools/real-return" },
            { label: "Kenya rates and markets", href: "/markets" },
        ],
    },
    {
        slug: "how-to-buy-shares-on-the-nse",
        title: "How to buy shares on the Nairobi Securities Exchange",
        description:
            "A beginner's route to buying shares in Kenya: work out your goals, use a CMA-licensed broker, open a CDS account, keep your records, and avoid common traps.",
        topic: "Stocks",
        published: "2026-12-16",
        inShort: [
            "You cannot buy NSE shares directly. You go through a licensed stockbroker or investment bank.",
            "Your shares are held electronically in a CDS account, opened through a Central Depository Agent.",
            "The Capital Markets Authority says to deal only with licensed firms and to keep every record.",
            "Ask for a written list of the broker's fees before you trade. Prices and costs are not covered here.",
        ],
        sections: [
            {
                id: "know-your-goals",
                heading: "1. Know your goals and how much risk you can take",
                paragraphs: [
                    "The Capital Markets Authority (CMA) starts its beginner guide here: look at your financial objectives, your sources of income, your constraints and your tolerance for risk before you invest. Share prices go up and down, so only money you will not need soon belongs in shares.",
                ],
            },
            {
                id: "use-a-licensed-firm",
                heading: "2. Use only a licensed firm",
                paragraphs: [
                    "The CMA says your investment adviser, whether an investment bank, stockbroker or another firm, must be licensed by the CMA. Check this with the regulator directly, not from the firm's own marketing or a message you received on social media. If in doubt, contact the CMA or the NSE and ask.",
                ],
            },
            {
                id: "open-a-cds-account",
                heading: "3. Open a CDS account",
                paragraphs: [
                    "A Central Depository System (CDS) account holds your securities electronically. You open one through a Central Depository Agent, which can be a stockbroker, an investment bank or a custodian bank.",
                    "The CMA guide says you sign an account opening form and provide two passport-size photographs and a photocopy of your national ID. Requirements can change, so confirm with the firm you choose.",
                ],
            },
            {
                id: "stay-in-control",
                heading: "4. Stay in control of your account",
                paragraphs: [
                    "The CMA advises making sure your broker does not trade without your knowledge, and keeping receipts, transaction statements, contracts and CDS statements. It also says you can register for SMS alerts from the CDS by texting \"Register\" to 22372. Confirm that this service is still offered before relying on it.",
                ],
            },
            {
                id: "dont-concentrate",
                heading: "5. Do not put everything in one company",
                paragraphs: [
                    "The CMA warns against putting all your eggs in one basket and urges caution about scams. Spreading money across several companies, or using a fund, reduces the damage when one investment goes wrong. Be wary of anyone promising guaranteed or unusually high returns.",
                ],
            },
            {
                id: "costs",
                heading: "What it will cost",
                paragraphs: [
                    "The CMA guide does not cover fees, and we do not quote them here because they differ between firms and change. Before you open an account, ask in writing for the full list of charges, including brokerage, taxes and levies, account fees and what it costs to sell, so you can work out how much a trade has to gain just to break even.",
                ],
            },
        ],
        sources: [
            {
                label: "Capital Markets Authority: Beginner's guide to investing",
                url: "https://cma.or.ke/wp-content/uploads/2023/03/CMA-Beginners-guide.pdf",
                note: "Five steps, CDS accounts and licensed firms. Read on 16 December 2026; the guide itself notes the CMA accepts no responsibility for decisions made from it.",
            },
            { label: "Capital Markets Authority, Kenya", url: "https://cma.or.ke/", note: "Check whether a firm is licensed." },
            { label: "Nairobi Securities Exchange", url: "https://www.nse.co.ke/" },
        ],
        related: [
            { label: "How to learn trading: a beginner's path", href: "/guides/how-to-learn-trading-for-beginners" },
            { label: "Fee calculator", href: "/investments/fee-calculator" },
            { label: "Savanna Academy courses", href: "/academy" },
        ],
    },
    {
        slug: "money-market-funds-explained",
        title: "Money market fund vs unit trust: the difference explained",
        description:
            "A money market fund is one type of unit trust. How the two differ in Kenya, how the interest is taxed, and what to check before you invest.",
        topic: "Funds",
        published: "2026-12-16",
        updated: "2027-01-01",
        inShort: [
            "A unit trust pools money from many investors and a professional manager invests it for them.",
            "You buy and sell units at a price that is worked out daily. A money market fund is one type of unit trust.",
            "Returns and dividends are not guaranteed, and fees reduce what you keep.",
            "Check the fund is approved by the Capital Markets Authority and the manager is licensed.",
        ],
        sections: [
            {
                id: "how-a-unit-trust-works",
                heading: "How a unit trust works",
                paragraphs: [
                    "The Capital Markets Authority (CMA) describes a unit trust, also called a collective investment scheme, as a fund that pools money from many investors who share a financial objective. Professional managers invest the pool in assets such as shares, bonds and money market instruments, and investors receive units in the fund.",
                    "The fund earns income from dividends, interest and gains on what it holds. Funds like this are called open-ended: you buy units from the manager at a selling price calculated daily, and you can sell them back at the buying price.",
                ],
            },
            {
                id: "money-market-funds",
                heading: "Where money market funds fit",
                paragraphs: [
                    "Money market funds are one of the fund types offered in Kenya. In general they hold short-term instruments such as Treasury bills and bank deposits, which is why people often use them for savings they may need soon. The mix differs between funds, so read each fund's own documents instead of assuming.",
                ],
            },
            {
                id: "difference",
                heading: "Money market fund or other unit trust?",
                paragraphs: ["A unit trust is the structure: many people pool money and a professional manager invests it. A money market fund is the version that holds short-term investments."],
                bullets: [
                    "Money market fund: mainly Treasury bills, deposits and short-term debt; price movements are usually small; often used for emergency savings and short-term goals.",
                    "Equity and balanced funds: shares, bonds or a mix; price movements can be large; usually for goals several years away.",
                    "Neither is guaranteed.",
                ],
            },
            {
                id: "tax",
                heading: "Tax on money market funds",
                paragraphs: [
                    "Money market fund interest has 15% withholding tax, which the fund deducts for you. Quoted yields are usually before this tax. Tax law changes, so confirm the current rate with KRA or a tax adviser.",
                    "For example, a quoted 10% leaves about 8.5% after tax. With inflation at 7.6% (November 2026), that is a real return of under 1%. The 10% here is an illustration, not a current fund rate.",
                ],
            },
            {
                id: "risks",
                heading: "The risks",
                bullets: [
                    "A unit's price can be higher or lower than when you bought it, especially in funds that hold shares.",
                    "Dividends are not guaranteed and a fund may pay none.",
                    "If you sell for less than you paid, you make a loss.",
                    "Past performance does not guarantee future results.",
                    "Be wary of promises of spectacular profit or guaranteed returns.",
                ],
            },
            {
                id: "fees",
                heading: "The fees",
                paragraphs: [
                    "The CMA notes that transaction or management fees and other costs reduce the value of the fund's underlying assets. Buying and selling prices are based on net asset value plus any charges, so read the charges and fees in the prospectus. A small yearly fee compounds into a large difference over time: our fee calculator shows how much.",
                ],
            },
            {
                id: "checklist",
                heading: "A checklist before you invest",
                bullets: [
                    "Read the prospectus: the objectives, strategy, portfolio and fees, and whether they match your goal.",
                    "Look at performance over the longer term, not only the last year.",
                    "Check the fund manager is licensed, and look at the company's strength and track record.",
                    "Find out the minimum investment, the dividend policy and how easily you can buy and sell units.",
                    "Check that the fund is approved by the CMA. The approval is shown on the prospectus cover.",
                ],
            },
        ],
        sources: [
            {
                label: "Capital Markets Authority: What you should know about unit trusts",
                url: "https://cma.or.ke/wp-content/uploads/2023/03/WHAT-YOU-SHOULD-KNOW-ABOUT-UNIT-TRUSTS-last.pdf",
                note: "Read on 16 December 2026. A general guide, not investment advice.",
            },
            { label: "Capital Markets Authority, Kenya", url: "https://cma.or.ke/" },
            { label: "PayBill Kenya: tax on money market funds", url: "https://paybillke.com/money-market-funds/tax", note: "Read on 1 January 2027." },
        ],
        related: [
            { label: "Fee calculator", href: "/investments/fee-calculator" },
            { label: "Real return calculator", href: "/tools/real-return" },
            { label: "Real return explained", href: "/guides/real-return-explained" },
        ],
    },
    {
        slug: "how-to-read-candlestick-charts",
        title: "How to read candlestick charts",
        description:
            "What each candlestick shows (open, high, low and close), how to read the body and wicks, and why a single candle is context, not a trading signal.",
        topic: "Trading education",
        published: "2026-12-16",
        inShort: [
            "Each candle summarises one period of trading: the open, high, low and close.",
            "The thick body shows open to close. The thin lines, called wicks, show the high and low.",
            "Colours differ between platforms, so check which colour means up and which means down.",
            "A candle describes what happened. It does not tell you what will happen next.",
        ],
        sections: [
            {
                id: "four-prices",
                heading: "The four prices in every candle",
                paragraphs: [
                    "A candlestick chart draws one candle for each period, such as a minute, an hour or a day. Each candle records four prices for that period: where it opened, the highest price, the lowest price, and where it closed.",
                ],
            },
            {
                id: "body-and-wicks",
                heading: "Body and wicks",
                bullets: [
                    "The body is the thick part. It runs from the opening price to the closing price.",
                    "The upper wick is the thin line above the body, up to the highest price reached.",
                    "The lower wick is the thin line below the body, down to the lowest price reached.",
                ],
                paragraphs: [
                    "If the close is higher than the open, price rose over the period. If the close is lower than the open, price fell. Many platforms colour rising candles green and falling ones red, but this is a setting and some use other colours, so check yours.",
                ],
            },
            {
                id: "reading-a-candle",
                heading: "What the shapes tell you",
                bullets: [
                    "A long body means price moved a lot between open and close. A short body means little net change.",
                    "A long wick means price went far in one direction and was pushed back before the period ended.",
                    "A very small body with wicks on both sides shows indecision: buyers and sellers ended roughly where they started.",
                ],
            },
            {
                id: "timeframes",
                heading: "Timeframes matter",
                paragraphs: [
                    "The same market looks different on different timeframes. A daily candle is built from many hourly ones. Decide which timeframe fits how long you plan to hold a trade, and be careful about mixing signals from several without a plan.",
                ],
            },
            {
                id: "dont-trade-one-candle",
                heading: "Do not trade on one candle",
                paragraphs: [
                    "Named patterns like a hammer or an engulfing candle are popular, but a pattern on its own has no guaranteed meaning. Context matters: where price has been, how much volume there was, and what is scheduled to happen next. Test any idea on a demo account first, and size your position so a wrong call costs an amount you chose in advance.",
                ],
            },
        ],
        sources: [],
        related: [
            { label: "How to learn trading: a beginner's path", href: "/guides/how-to-learn-trading-for-beginners" },
            { label: "Position size calculator and trading journal", href: "/tools/position-size" },
            { label: "Savanna Academy courses", href: "/academy" },
        ],
    },
    ...MORE_GUIDES,
    ...FIXED_INCOME_GUIDES,
];

export function getGuide(slug: string): Guide | undefined {
    return GUIDES.find((g) => g.slug === slug);
}
