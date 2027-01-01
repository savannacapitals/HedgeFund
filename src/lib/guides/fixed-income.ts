import type { Guide } from "./content";

// Added January 2027. Same rules as content.ts: sourced facts, and point readers to the official page for anything that changes.
export const FIXED_INCOME_GUIDES: Guide[] = [
    {
        "slug": "infrastructure-bonds-vs-treasury-bonds",
        "title": "Infrastructure bonds vs Treasury bonds: which pays more after tax?",
        "description": "A side by side example of infrastructure bonds and ordinary Treasury bonds in Kenya: what is withheld, what you keep, and what else to compare.",
        "topic": "Government securities",
        "published": "2027-01-01",
        "inShort": [
            "At the same coupon and price, an infrastructure bond pays more, because nothing is withheld from its interest.",
            "Ordinary Treasury bonds have 10% or 15% withheld, depending on the bond's original term.",
            "Compare the after-tax yield at the price you would pay, not the coupon alone."
        ],
        "sections": [
            {
                "id": "example",
                "heading": "On KSh 100,000 at a 12.5% coupon",
                "paragraphs": [
                    "The coupon is held equal to show the effect of tax. Actual coupons and prices differ from bond to bond. The figures after inflation use 7.6%, the rate for November 2026, and assume you paid face value."
                ],
                "bullets": [
                    "Infrastructure bond: 0% withheld, KSh 12,500 a year, about 4.6% after inflation.",
                    "Treasury bond of 10 years or more: 10% withheld, KSh 11,250 a year, about 3.4% after inflation.",
                    "Treasury bond under 10 years: 15% withheld, KSh 10,625 a year, about 2.8% after inflation."
                ]
            },
            {
                "id": "tenor",
                "heading": "Which term counts",
                "paragraphs": [
                    "The term that counts for tax is the bond's original life, not the time it has left.",
                    "These are the rates as currently applied. Tax law changes, so confirm with KRA or a tax adviser before you rely on them."
                ]
            },
            {
                "id": "before-you-choose",
                "heading": "Before you choose",
                "bullets": [
                    "Price: a higher coupon can cost more to buy.",
                    "Timing: infrastructure bonds are not on offer every month.",
                    "Repayment: check when your money comes back.",
                    "Need for cash: either kind can lose value if you sell when interest rates are higher."
                ]
            }
        ],
        "sources": [
            {
                "label": "Central Bank of Kenya: weekly bulletin, 11 December 2026",
                "url": "https://centralbank.go.ke/wp-content/uploads/documents/Weekly-CBK-Bulletin-December-11-2026.pdf",
                "note": "Rates and inflation. Read on 1 January 2027."
            },
            {
                "label": "Central Bank of Kenya: prospectus for reopened infrastructure bonds, August 2025",
                "url": "https://www.centralbank.go.ke/uploads/treasury_bonds_prospectuses/654434758_AUGUST%202025%20IFB1-2018-15%20AND%20IFB1-2022-019%20DATED%20%2018-08-2025.pdf",
                "note": "Minimum, coupon, tax and repayment terms. Read on 1 January 2027."
            },
            {
                "label": "PwC: Kenya withholding tax rates",
                "url": "https://taxsummaries.pwc.com/kenya/corporate/withholding-taxes",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "Mwangaza Yield: withholding tax on bills and bonds",
                "url": "https://mwangazayield.org/insights/pdf/withholding-tax.pdf",
                "note": "Read on 1 January 2027."
            }
        ],
        "related": [
            {
                "label": "Infrastructure bonds: how they work",
                "href": "/guides/infrastructure-bonds-in-kenya"
            },
            {
                "label": "How to buy Treasury bonds",
                "href": "/guides/how-to-buy-treasury-bonds-in-kenya"
            },
            {
                "label": "Real return calculator",
                "href": "/tools/real-return"
            }
        ]
    },
    {
        "slug": "treasury-bond-interest-rates-in-kenya",
        "title": "Treasury bond interest rates in Kenya: latest figures, December 2026",
        "description": "The Treasury bond auction rate, Treasury bill rates, Central Bank Rate and inflation in Kenya as published on 11 December 2026, and how to read them.",
        "topic": "Government securities",
        "published": "2027-01-01",
        "inShort": [
            "The reopened 15-year bond auctioned on 9 December 2026 averaged 12.79%.",
            "The 364-day Treasury bill was 8.987% on 10 December 2026.",
            "A past auction rate is not a promise for the next one."
        ],
        "sections": [
            {
                "id": "latest",
                "heading": "The figures",
                "paragraphs": [
                    "These come from the Central Bank of Kenya's weekly bulletin of 11 December 2026. Newer auctions may have taken place since, so check the latest bulletin before you act."
                ],
                "bullets": [
                    "15-year Treasury bond (FXD1/2020/015), auction average, 9 December 2026: 12.79%.",
                    "364-day Treasury bill, 10 December 2026: 8.987%.",
                    "182-day Treasury bill, 10 December 2026: 8.808%.",
                    "91-day Treasury bill, 10 December 2026: 8.749%.",
                    "Central Bank Rate, 9 December 2026: 8.75%.",
                    "Inflation, November 2026: 7.6%."
                ]
            },
            {
                "id": "how-to-read",
                "heading": "How to read a bond rate",
                "paragraphs": [
                    "These are the rates as currently applied. Tax law changes, so confirm with KRA or a tax adviser before you rely on them."
                ],
                "bullets": [
                    "Coupon: the interest paid on the bond's face value.",
                    "Auction average rate: the yield that accepted bids earned, which reflects the price paid.",
                    "Your return: what remains after tax. On a bond of 10 years or more, 10% is currently withheld."
                ]
            }
        ],
        "sources": [
            {
                "label": "Central Bank of Kenya: weekly bulletin, 11 December 2026",
                "url": "https://centralbank.go.ke/wp-content/uploads/documents/Weekly-CBK-Bulletin-December-11-2026.pdf",
                "note": "Rates and inflation. Read on 1 January 2027."
            },
            {
                "label": "PwC: Kenya withholding tax rates",
                "url": "https://taxsummaries.pwc.com/kenya/corporate/withholding-taxes",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "Mwangaza Yield: withholding tax on bills and bonds",
                "url": "https://mwangazayield.org/insights/pdf/withholding-tax.pdf",
                "note": "Read on 1 January 2027."
            }
        ],
        "related": [
            {
                "label": "What a Treasury bond really pays",
                "href": "/guides/what-a-treasury-bond-really-pays"
            },
            {
                "label": "How to buy Treasury bonds",
                "href": "/guides/how-to-buy-treasury-bonds-in-kenya"
            },
            {
                "label": "Kenya rates and markets",
                "href": "/markets"
            }
        ]
    },
    {
        "slug": "what-a-treasury-bond-really-pays",
        "title": "How to work out what a Treasury bond really pays you",
        "description": "Work out a Kenyan Treasury bond's real return step by step: coupon, withholding tax, the price you paid and inflation, with a worked example.",
        "topic": "Government securities",
        "published": "2027-01-01",
        "inShort": [
            "The coupon is not your return.",
            "Take off tax, then allow for the price you paid and for inflation.",
            "In our example, a 12.5% coupon leaves about 3.4% after tax and inflation."
        ],
        "sections": [
            {
                "id": "step-by-step",
                "heading": "Step by step, on a 15-year bond",
                "paragraphs": [
                    "Assume KSh 100,000 of face value and a 12.5% coupon. The calculation assumes you paid exactly face value and uses inflation of 7.6%, the rate for November 2026.",
                    "These are the rates as currently applied. Tax law changes, so confirm with KRA or a tax adviser before you rely on them."
                ],
                "steps": [
                    "Yearly interest: KSh 100,000 × 12.5% = KSh 12,500.",
                    "Tax at 10%: KSh 1,250.",
                    "You receive KSh 11,250 a year, or KSh 5,625 every six months.",
                    "After inflation: 1.1125 ÷ 1.076 − 1 = about 3.4%."
                ]
            },
            {
                "id": "price",
                "heading": "Why the price matters",
                "bullets": [
                    "Pay less than face value and your yield is higher than the coupon suggests.",
                    "Pay more and your yield is lower.",
                    "Tax is also withheld on a purchase discount, at the time you buy.",
                    "A bond bought between interest dates includes interest already built up, which you pay upfront."
                ]
            },
            {
                "id": "mistakes",
                "heading": "Three mistakes to avoid",
                "bullets": [
                    "Treating the coupon as your return.",
                    "Forgetting tax when comparing with other investments.",
                    "Assuming you can sell at the price you paid."
                ]
            }
        ],
        "sources": [
            {
                "label": "Central Bank of Kenya: weekly bulletin, 11 December 2026",
                "url": "https://centralbank.go.ke/wp-content/uploads/documents/Weekly-CBK-Bulletin-December-11-2026.pdf",
                "note": "Rates and inflation. Read on 1 January 2027."
            },
            {
                "label": "PwC: Kenya withholding tax rates",
                "url": "https://taxsummaries.pwc.com/kenya/corporate/withholding-taxes",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "Mwangaza Yield: withholding tax on bills and bonds",
                "url": "https://mwangazayield.org/insights/pdf/withholding-tax.pdf",
                "note": "Read on 1 January 2027."
            }
        ],
        "related": [
            {
                "label": "Real return explained",
                "href": "/guides/real-return-explained"
            },
            {
                "label": "Real return calculator",
                "href": "/tools/real-return"
            },
            {
                "label": "How to buy Treasury bonds",
                "href": "/guides/how-to-buy-treasury-bonds-in-kenya"
            }
        ]
    },
    {
        "slug": "fixed-income-investments-in-kenya",
        "title": "Fixed income investments in Kenya: a beginner's guide",
        "description": "Compare money market funds, fixed deposits, Treasury bills, Treasury bonds and infrastructure bonds by term, tax and what happens if you need money early.",
        "topic": "Getting started",
        "published": "2027-01-01",
        "inShort": [
            "Fixed income means you lend money and are paid interest on agreed terms.",
            "The right choice depends mostly on when you will need the money back.",
            "Many people split their money so that not everything is locked up."
        ],
        "sections": [
            {
                "id": "options",
                "heading": "The main options",
                "paragraphs": [
                    "These are the rates as currently applied. Tax law changes, so confirm with KRA or a tax adviser before you rely on them."
                ],
                "bullets": [
                    "Money market fund: no fixed term; 15% tax on interest; withdrawals usually take days, so check the fund.",
                    "Bank fixed deposit: an agreed term; usually 15% tax; leaving early may cost you interest.",
                    "Treasury bill: 91, 182 or 364 days; 15% tax; plan to hold to maturity.",
                    "Treasury bond: years; 10% or 15% tax; to leave early you sell at the market price.",
                    "Infrastructure bond: years; not taxed if it qualifies; to leave early you sell at the market price."
                ]
            },
            {
                "id": "match",
                "heading": "Match the money to the date",
                "bullets": [
                    "Any day, such as emergencies: a money market fund or savings account.",
                    "Within a year: Treasury bills, or a fixed deposit that ends before you need the cash.",
                    "Several years: Treasury or infrastructure bonds."
                ]
            }
        ],
        "sources": [
            {
                "label": "PwC: Kenya withholding tax rates",
                "url": "https://taxsummaries.pwc.com/kenya/corporate/withholding-taxes",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "PayBill Kenya: tax on money market funds",
                "url": "https://paybillke.com/money-market-funds/tax",
                "note": "Read on 1 January 2027."
            },
            {
                "label": "Central Bank of Kenya: prospectus for reopened infrastructure bonds, August 2025",
                "url": "https://www.centralbank.go.ke/uploads/treasury_bonds_prospectuses/654434758_AUGUST%202025%20IFB1-2018-15%20AND%20IFB1-2022-019%20DATED%20%2018-08-2025.pdf",
                "note": "Minimum, coupon, tax and repayment terms. Read on 1 January 2027."
            },
            {
                "label": "Capital Markets Authority: what you should know about unit trusts",
                "url": "https://cma.or.ke/wp-content/uploads/2023/03/WHAT-YOU-SHOULD-KNOW-ABOUT-UNIT-TRUSTS-last.pdf",
                "note": "Read on 1 January 2027."
            }
        ],
        "related": [
            {
                "label": "How safe is fixed income?",
                "href": "/guides/how-safe-are-fixed-income-investments-in-kenya"
            },
            {
                "label": "How to buy Treasury bills",
                "href": "/guides/how-to-buy-treasury-bills-in-kenya"
            },
            {
                "label": "How to buy Treasury bonds",
                "href": "/guides/how-to-buy-treasury-bonds-in-kenya"
            }
        ]
    },
    {
        "slug": "how-safe-are-fixed-income-investments-in-kenya",
        "title": "How safe are fixed income investments in Kenya?",
        "description": "The risks in Kenyan fixed income, from default and falling prices to inflation, what deposit insurance covers, and five checks before you invest.",
        "topic": "Investor safety",
        "published": "2027-01-01",
        "inShort": [
            "No fixed income investment is free of risk.",
            "Fixed describes the payment terms, not a guarantee that you cannot lose money or buying power.",
            "Be wary of anyone promising high returns with no risk."
        ],
        "sections": [
            {
                "id": "risks",
                "heading": "The main risks",
                "bullets": [
                    "The borrower cannot pay: interest or capital is late or lost. This applies to corporate debt, deposits and government debt.",
                    "Prices fall: you sell for less than you paid. Watch this on bonds sold before maturity.",
                    "Inflation: your money buys less. This applies to all of them.",
                    "You cannot get cash quickly: you wait or accept a lower price, as with bonds and fixed deposits.",
                    "Rates fall: you reinvest at a lower rate, mostly with short-term investments."
                ]
            },
            {
                "id": "protection",
                "heading": "What protection exists",
                "bullets": [
                    "Bank deposits: the Kenya Deposit Insurance Corporation covers up to KSh 500,000 per depositor per member institution.",
                    "Money market funds are not bank deposits, so do not assume that cover applies.",
                    "Government securities: repayment depends on the government's ability to pay."
                ]
            },
            {
                "id": "five-checks",
                "heading": "Five checks before you invest",
                "steps": [
                    "Who is borrowing my money?",
                    "When do I get it back?",
                    "What do I receive after tax and fees?",
                    "What happens if I need it early?",
                    "Is the provider licensed?"
                ]
            }
        ],
        "sources": [
            {
                "label": "Kenya Deposit Insurance Corporation: deposit insurance",
                "url": "https://kdic.go.ke/deposit-insurance",
                "note": "Read on 1 January 2027."
            },
            {
                "label": "Capital Markets Authority: what you should know about unit trusts",
                "url": "https://cma.or.ke/wp-content/uploads/2023/03/WHAT-YOU-SHOULD-KNOW-ABOUT-UNIT-TRUSTS-last.pdf",
                "note": "Read on 1 January 2027."
            }
        ],
        "related": [
            {
                "label": "Check a CMA licence",
                "href": "/guides/how-to-check-if-an-investment-firm-is-cma-licensed"
            },
            {
                "label": "Fixed income: a beginner's guide",
                "href": "/guides/fixed-income-investments-in-kenya"
            },
            {
                "label": "Real return calculator",
                "href": "/tools/real-return"
            }
        ]
    }
];
