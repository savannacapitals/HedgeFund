import type { Guide } from "./content";

// Added December 2026. Same rules as content.ts: sourced facts, and point readers to the official page for anything that changes.
export const MORE_GUIDES: Guide[] = [
    {
        "slug": "how-to-open-a-cds-account-in-kenya",
        "title": "How to open a CDS account in Kenya",
        "description": "Open a CDS account in Kenya to buy shares on the Nairobi Securities Exchange: who can open it for you, what to bring, and what to check first.",
        "topic": "Getting started",
        "published": "2026-12-26",
        "inShort": [
            "A CDS account holds your shares and other listed securities electronically.",
            "You open it through a Central Depository Agent, such as a stockbroker, investment bank or custodian bank.",
            "Government securities bought directly from the Central Bank use a separate DhowCSD account."
        ],
        "sections": [
            {
                "id": "what-it-is",
                "heading": "What a CDS account is",
                "paragraphs": [
                    "CDS stands for Central Depository System. Your account records what you own, so you do not keep paper share certificates."
                ]
            },
            {
                "id": "steps",
                "heading": "How to open one",
                "steps": [
                    "Choose a Central Depository Agent and confirm it is licensed by the Capital Markets Authority.",
                    "Complete and sign the securities account opening form.",
                    "Provide a copy of your national ID and two recent passport photos.",
                    "Ask the agent what else it needs, and what it charges, before you send money.",
                    "Keep your account number and check your statements after every trade."
                ]
            },
            {
                "id": "after",
                "heading": "After the account is open",
                "paragraphs": [
                    "You place buy and sell orders through your broker. Compare statements with your own record so that you can spot a trade you did not ask for."
                ]
            }
        ],
        "sources": [
            {
                "label": "Capital Markets Authority: beginner's guide",
                "url": "https://cma.or.ke/wp-content/uploads/2023/03/CMA-Beginners-guide.pdf",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "Capital Markets Authority: list of licensees",
                "url": "https://licensees.cma.or.ke/licenses/9"
            }
        ],
        "related": [
            {
                "label": "How to buy shares on the NSE",
                "href": "/guides/how-to-buy-shares-on-the-nse"
            },
            {
                "label": "How to check a CMA licence",
                "href": "/guides/how-to-check-if-an-investment-firm-is-cma-licensed"
            },
            {
                "label": "Savanna Academy courses",
                "href": "/academy"
            }
        ]
    },
    {
        "slug": "infrastructure-bonds-in-kenya",
        "title": "Infrastructure bonds in Kenya: how they work and how to buy",
        "description": "How Kenyan infrastructure bonds work: the tax treatment, a worked example, early repayment terms, the risks, and how to bid through DhowCSD.",
        "topic": "Government securities",
        "published": "2026-12-26",
        "inShort": [
            "An infrastructure bond is a government bond that raises money for infrastructure projects.",
            "The Central Bank states that interest and discount on infrastructure bonds are not taxed.",
            "Tax-free does not mean risk-free: the price can fall if you sell before maturity."
        ],
        "sections": [
            {
                "id": "how-they-work",
                "heading": "How they work",
                "paragraphs": [
                    "You lend money to the government for a set number of years and receive interest, usually twice a year, with your money returned as set out in the prospectus. Some infrastructure bonds repay part of the principal before final maturity."
                ]
            },
            {
                "id": "tax",
                "heading": "How the tax differs",
                "paragraphs": [
                    "The Central Bank says earnings from infrastructure bonds do not attract tax. Other government bonds have withholding tax of 15% for shorter terms and 10% for terms of 10 years or more.",
                    "Compare bonds on what you keep after tax, and check the prospectus for the terms of the issue you are considering."
                ]
            },
            {
                "id": "example",
                "heading": "A worked example",
                "paragraphs": [
                    "Say you hold KSh 100,000 of a bond with a 12.5% coupon, the rate on IFB1/2018/015, which was reopened in August 2025. It pays KSh 12,500 a year, or KSh 6,250 every six months, with nothing withheld.",
                    "That bond also shows why the terms matter. Under the August 2025 prospectus, holdings of up to KSh 1 million per account are repaid in full at the first repayment date, in January 2028. A small investor would stop earning that coupon then, not at final maturity in 2033."
                ]
            },
            {
                "id": "risks",
                "heading": "Risks to weigh",
                "bullets": [
                    "Interest rates: if market rates rise, the price of your bond usually falls.",
                    "Selling early: you may not find a buyer at the price you want.",
                    "Inflation: a fixed payment buys less if prices rise."
                ]
            },
            {
                "id": "apply",
                "heading": "How to buy",
                "paragraphs": [
                    "Minimums differ between issues. In the August 2025 reopening, the minimum non-competitive bid was KSh 50,000. Check the current prospectus for the minimum, closing date and repayment schedule."
                ],
                "steps": [
                    "Open a CDS account on the Central Bank of Kenya's DhowCSD app or portal.",
                    "Read the prospectus for the bond on offer.",
                    "Submit your bid before the closing date.",
                    "Pay the exact amount shown by the settlement date."
                ]
            }
        ],
        "sources": [
            {
                "label": "Central Bank of Kenya: questions on government securities",
                "url": "https://www.centralbank.go.ke/images/FAQs/Frequently%20Asked%20Questions%20on%20GoK%20Securities.pdf",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "Central Bank of Kenya: Treasury bonds",
                "url": "https://www.centralbank.go.ke/bills-bonds/treasury-bonds/"
            },
            {
                "label": "Central Bank of Kenya: prospectus for reopened infrastructure bonds, August 2025",
                "url": "https://www.centralbank.go.ke/uploads/treasury_bonds_prospectuses/654434758_AUGUST%202025%20IFB1-2018-15%20AND%20IFB1-2022-019%20DATED%20%2018-08-2025.pdf",
                "note": "Minimum, coupon, tax and repayment terms. Read on 1 January 2027."
            }
        ],
        "related": [
            {
                "label": "Infrastructure bonds vs Treasury bonds",
                "href": "/guides/infrastructure-bonds-vs-treasury-bonds"
            },
            {
                "label": "How to buy Treasury bonds",
                "href": "/guides/how-to-buy-treasury-bonds-in-kenya"
            },
            {
                "label": "Real return calculator",
                "href": "/tools/real-return"
            },
            {
                "label": "Kenya rates and markets",
                "href": "/markets"
            }
        ],
        "updated": "2027-01-01"
    },
    {
        "slug": "tax-on-investment-income-in-kenya",
        "title": "Tax on investment income in Kenya",
        "description": "Withholding tax on dividends, bank interest, Treasury bills and bonds for Kenyan residents, with sources and the date each was checked.",
        "topic": "Tax",
        "published": "2026-12-26",
        "inShort": [
            "Tax on many investment earnings is withheld before the money reaches you.",
            "For residents, dividends are generally taxed at 5% and Treasury bill earnings at 15%.",
            "Government bonds of 10 years or more are taxed at 10%, and infrastructure bonds are not taxed."
        ],
        "sections": [
            {
                "id": "rates",
                "heading": "Common rates for resident individuals",
                "bullets": [
                    "Dividends: 5% for holders with less than 12.5% of the voting power.",
                    "Bank interest: 15%.",
                    "Treasury bills: 15% of the discount earned.",
                    "Treasury bonds: 15% for shorter terms, 10% for 10 years or more.",
                    "Infrastructure bonds: not taxed."
                ]
            },
            {
                "id": "example",
                "heading": "An example",
                "paragraphs": [
                    "If a company pays you a dividend of Kshs 10,000 and 5% is withheld, you receive Kshs 9,500."
                ]
            },
            {
                "id": "check",
                "heading": "Check before you rely on it",
                "paragraphs": [
                    "Tax law changes often, usually with the annual Finance Act, and your own position may differ, for example if you hold an exemption or are not resident. Confirm current rates with KRA or a tax adviser."
                ]
            }
        ],
        "sources": [
            {
                "label": "PwC: Kenya withholding tax rates",
                "url": "https://taxsummaries.pwc.com/kenya/corporate/withholding-taxes",
                "note": "Last reviewed by PwC on 17 July 2026. Read on 26 December 2026."
            },
            {
                "label": "Central Bank of Kenya: questions on government securities",
                "url": "https://www.centralbank.go.ke/images/FAQs/Frequently%20Asked%20Questions%20on%20GoK%20Securities.pdf",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "KRA: withholding tax questions",
                "url": "https://www.kra.go.ke/helping-tax-payers/faqs/more-about-withholding-tax"
            }
        ],
        "related": [
            {
                "label": "Real return calculator",
                "href": "/tools/real-return"
            },
            {
                "label": "Real return explained",
                "href": "/guides/real-return-explained"
            },
            {
                "label": "Infrastructure bonds",
                "href": "/guides/infrastructure-bonds-in-kenya"
            }
        ]
    },
    {
        "slug": "how-to-check-if-an-investment-firm-is-cma-licensed",
        "title": "How to check if an investment firm is CMA licensed",
        "description": "Before you send money, check a Kenyan investment firm against the Capital Markets Authority list and watch for common warning signs.",
        "topic": "Investor safety",
        "published": "2026-12-26",
        "inShort": [
            "Firms that advise on or manage investments in Kenya's capital markets need a licence from the Capital Markets Authority.",
            "Check the name on the Authority's own list, not on the firm's website or a social media post.",
            "A licence does not guarantee you will not lose money."
        ],
        "sections": [
            {
                "id": "steps",
                "heading": "How to check",
                "steps": [
                    "Write down the firm's full registered name, not only its brand name.",
                    "Search the Capital Markets Authority's list of licensees.",
                    "Confirm the licence type covers the service being offered.",
                    "Contact the firm using the details on the official list.",
                    "If anything does not match, ask the Authority before you pay."
                ]
            },
            {
                "id": "warning-signs",
                "heading": "Warning signs",
                "bullets": [
                    "Guaranteed or unusually high returns.",
                    "Pressure to decide today.",
                    "Payment requested to a personal account or phone number.",
                    "Earnings that depend on recruiting other people.",
                    "No written terms or risk disclosure."
                ]
            },
            {
                "id": "other-regulators",
                "heading": "Other regulators",
                "paragraphs": [
                    "Banks are supervised by the Central Bank of Kenya, deposit-taking SACCOs by SASRA, and pension schemes by the Retirement Benefits Authority. Check the regulator that matches the product."
                ]
            }
        ],
        "sources": [
            {
                "label": "Capital Markets Authority: list of licensees",
                "url": "https://licensees.cma.or.ke/licenses/9"
            },
            {
                "label": "Capital Markets Authority: beginner's guide",
                "url": "https://cma.or.ke/wp-content/uploads/2023/03/CMA-Beginners-guide.pdf",
                "note": "Read on 26 December 2026."
            }
        ],
        "related": [
            {
                "label": "Money market funds and unit trusts",
                "href": "/guides/money-market-funds-explained"
            },
            {
                "label": "How to start investing in Kenya",
                "href": "/guides/how-to-start-investing-in-kenya"
            },
            {
                "label": "About Savanna Capitals",
                "href": "/about"
            }
        ]
    },
    {
        "slug": "sacco-vs-money-market-fund-vs-treasury-bills",
        "title": "SACCO vs money market fund vs Treasury bills",
        "description": "Compare SACCOs, money market funds and Treasury bills in Kenya on access to your money, who regulates them, risk and what to ask.",
        "topic": "Saving",
        "published": "2026-12-26",
        "inShort": [
            "The three suit different needs, so compare access and risk as well as the rate.",
            "A SACCO may lend to you; a money market fund and a Treasury bill do not.",
            "Compare returns after tax, fees and inflation."
        ],
        "sections": [
            {
                "id": "compare",
                "heading": "How they differ",
                "bullets": [
                    "SACCO: a member-owned society. Deposit-taking SACCOs are regulated by SASRA. Your deposits can support borrowing, but many SACCOs restrict withdrawing them while you remain a member.",
                    "Money market fund: a pooled fund of short-term instruments, regulated by the Capital Markets Authority. The rate moves, and fees apply.",
                    "Treasury bill: a loan to the government for 91, 182 or 364 days, with the return set when you buy."
                ]
            },
            {
                "id": "questions",
                "heading": "Questions to ask first",
                "bullets": [
                    "When can I get my money back, and what does it cost?",
                    "Is the quoted rate before or after fees and tax?",
                    "Who regulates this, and can I find it on their list?",
                    "What happens to my money if the institution fails?"
                ]
            },
            {
                "id": "match",
                "heading": "Match it to the goal",
                "paragraphs": [
                    "Money you may need at short notice calls for easy access. Money for a known date can suit a bill that matures then. A SACCO can suit long-term saving where you also expect to borrow."
                ]
            }
        ],
        "sources": [
            {
                "label": "SASRA: the SACCO regulator",
                "url": "https://www.sasra.go.ke/"
            },
            {
                "label": "Capital Markets Authority: list of licensees",
                "url": "https://licensees.cma.or.ke/licenses/9"
            },
            {
                "label": "Central Bank of Kenya: questions on government securities",
                "url": "https://www.centralbank.go.ke/images/FAQs/Frequently%20Asked%20Questions%20on%20GoK%20Securities.pdf",
                "note": "Read on 26 December 2026."
            }
        ],
        "related": [
            {
                "label": "Money market funds and unit trusts",
                "href": "/guides/money-market-funds-explained"
            },
            {
                "label": "How to buy Treasury bills",
                "href": "/guides/how-to-buy-treasury-bills-in-kenya"
            },
            {
                "label": "Group training for SACCOs",
                "href": "/training"
            }
        ]
    },
    {
        "slug": "reits-in-kenya",
        "title": "REITs in Kenya: how real estate investment trusts work",
        "description": "What REITs in Kenya are, the difference between income and development REITs, minimum investment rules and the main risks.",
        "topic": "Property",
        "published": "2026-12-26",
        "inShort": [
            "A REIT pools investors' money to own or develop property.",
            "An income REIT must pay out at least 80% of its taxable income.",
            "Minimums depend on the type of REIT, and some require Kshs 5 million."
        ],
        "sections": [
            {
                "id": "types",
                "heading": "The two main types",
                "bullets": [
                    "Income REIT (I-REIT): owns property that earns rent.",
                    "Development REIT (D-REIT): develops property, and can later convert to an income REIT."
                ]
            },
            {
                "id": "minimums",
                "heading": "Minimum investment",
                "paragraphs": [
                    "The Capital Markets Authority says unrestricted income REITs have no regulatory minimum. Development REITs and restricted income REITs are for professional investors, with a minimum of Kshs 5 million. A lower minimum has been proposed, so check what applies on the day you invest. An individual offer may also set its own minimum."
                ]
            },
            {
                "id": "risks",
                "heading": "Main risks",
                "bullets": [
                    "Property values can fall.",
                    "Empty units and unpaid rent reduce income.",
                    "Borrowing costs can reduce payouts.",
                    "Units can be hard to sell, especially in closed-ended REITs."
                ]
            }
        ],
        "sources": [
            {
                "label": "Capital Markets Authority: real estate investment trusts",
                "url": "https://cma.or.ke/download/15/brochures/5497/real-estate-investment-trusts.pdf",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "Capital Markets Authority: list of licensees",
                "url": "https://licensees.cma.or.ke/licenses/9"
            }
        ],
        "related": [
            {
                "label": "How to open a CDS account",
                "href": "/guides/how-to-open-a-cds-account-in-kenya"
            },
            {
                "label": "Tax on investment income",
                "href": "/guides/tax-on-investment-income-in-kenya"
            },
            {
                "label": "Kenya rates and markets",
                "href": "/markets"
            }
        ]
    },
    {
        "slug": "forex-trading-in-kenya",
        "title": "Is forex trading legal in Kenya? Licensing and risks",
        "description": "Forex trading in Kenya is regulated by the Capital Markets Authority. How to check a broker, how leverage works and why many traders lose money.",
        "topic": "Trading",
        "published": "2026-12-26",
        "inShort": [
            "Online forex trading is legal in Kenya through brokers licensed by the Capital Markets Authority.",
            "There are dealing and non-dealing broker licences.",
            "Leverage can lose your money quickly."
        ],
        "sections": [
            {
                "id": "check",
                "heading": "Check the broker first",
                "steps": [
                    "Find the legal name of the company you would be contracting with.",
                    "Search for it on the Capital Markets Authority's list of licensees.",
                    "Confirm the website and payment details match the licensed company.",
                    "Read how client money is held and how withdrawals work."
                ]
            },
            {
                "id": "leverage",
                "heading": "How leverage cuts both ways",
                "paragraphs": [
                    "Leverage lets a small deposit control a larger position. With 100 to 1 leverage, a move of 1% against a fully used position is enough to wipe out the deposit behind it. Brokers may close trades before then."
                ]
            },
            {
                "id": "habits",
                "heading": "Before risking money",
                "bullets": [
                    "Practise on a demo account.",
                    "Decide the most you will lose on each trade before you enter.",
                    "Never trade with borrowed money or money you need.",
                    "Be wary of signal sellers and account managers who promise returns."
                ]
            }
        ],
        "sources": [
            {
                "label": "The Capital Markets (Online Foreign Exchange Trading) Regulations",
                "url": "https://new.kenyalaw.org/akn/ke/act/ln/2017/226/eng@2023-10-06"
            },
            {
                "label": "Capital Markets Authority: online forex broker checklist",
                "url": "https://cma.or.ke/download/67/licensing-checklists/4946/online-forex-brokers-checklist.pdf",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "Capital Markets Authority: list of licensees",
                "url": "https://licensees.cma.or.ke/licenses/9"
            }
        ],
        "related": [
            {
                "label": "Position size calculator",
                "href": "/tools/position-size"
            },
            {
                "label": "How to learn trading",
                "href": "/guides/how-to-learn-trading-for-beginners"
            },
            {
                "label": "Savanna Academy courses",
                "href": "/academy"
            }
        ]
    },
    {
        "slug": "how-to-start-investing-in-kenya",
        "title": "How to start investing in Kenya: a beginner's guide",
        "description": "A step-by-step way to start investing in Kenya: set a goal, build an emergency fund, understand risk and check who you are dealing with.",
        "topic": "Getting started",
        "published": "2026-12-26",
        "inShort": [
            "Start with the goal and the date you need the money, not with a product.",
            "Keep emergency money where you can reach it.",
            "Never invest through a firm you have not checked."
        ],
        "sections": [
            {
                "id": "steps",
                "heading": "Six steps",
                "steps": [
                    "List your debts and deal with expensive ones.",
                    "Set aside money for emergencies.",
                    "Write down each goal, the amount and the date.",
                    "Decide how much of a fall in value you could live with.",
                    "Choose a product that fits the date and the risk.",
                    "Check the licence, fees and withdrawal terms before you pay."
                ]
            },
            {
                "id": "options",
                "heading": "Common options",
                "bullets": [
                    "Money market funds.",
                    "Treasury bills and bonds.",
                    "Shares listed on the Nairobi Securities Exchange.",
                    "REITs.",
                    "SACCO savings."
                ]
            },
            {
                "id": "mistakes",
                "heading": "Mistakes to avoid",
                "bullets": [
                    "Chasing the highest advertised rate.",
                    "Putting everything in one place.",
                    "Ignoring tax, fees and inflation."
                ]
            }
        ],
        "sources": [
            {
                "label": "Capital Markets Authority: beginner's guide",
                "url": "https://cma.or.ke/wp-content/uploads/2023/03/CMA-Beginners-guide.pdf",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "Capital Markets Authority: list of licensees",
                "url": "https://licensees.cma.or.ke/licenses/9"
            }
        ],
        "related": [
            {
                "label": "SACCO vs money market fund vs Treasury bills",
                "href": "/guides/sacco-vs-money-market-fund-vs-treasury-bills"
            },
            {
                "label": "Real return calculator",
                "href": "/tools/real-return"
            },
            {
                "label": "Savanna Academy courses",
                "href": "/academy"
            }
        ]
    },
    {
        "slug": "nse-dividends-explained",
        "title": "NSE dividends: book closure, ex-dividend and payment dates",
        "description": "How dividends on the Nairobi Securities Exchange work: declaration, ex-dividend, book closure and payment dates, and the tax withheld.",
        "topic": "Shares",
        "published": "2026-12-26",
        "inShort": [
            "A dividend is a share of profit a company pays to its shareholders.",
            "The dates decide who receives it.",
            "Residents generally have 5% withholding tax deducted."
        ],
        "sections": [
            {
                "id": "dates",
                "heading": "The four dates",
                "bullets": [
                    "Declaration: the board announces the dividend.",
                    "Ex-dividend: buyers from this day do not receive it.",
                    "Book closure: the company takes its list of shareholders.",
                    "Payment: the money is sent."
                ]
            },
            {
                "id": "timing",
                "heading": "Why timing matters",
                "paragraphs": [
                    "A trade takes time to settle, so buying on the book closure date is too late. Ask your broker for the ex-dividend date and the current settlement cycle before you trade."
                ]
            },
            {
                "id": "price",
                "heading": "Price and yield",
                "paragraphs": [
                    "A share price often falls around the ex-dividend date, so buying just before it is not free money. Dividend yield is the dividend per share divided by the share price. Past dividends can be cut or skipped."
                ]
            }
        ],
        "sources": [
            {
                "label": "Kenyan Wall Street: important dividend dates",
                "url": "https://kenyanwallstreet.com/important-dividend-dates",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "PwC: Kenya withholding tax rates",
                "url": "https://taxsummaries.pwc.com/kenya/corporate/withholding-taxes",
                "note": "Last reviewed by PwC on 17 July 2026. Read on 26 December 2026."
            }
        ],
        "related": [
            {
                "label": "How to buy shares on the NSE",
                "href": "/guides/how-to-buy-shares-on-the-nse"
            },
            {
                "label": "How to open a CDS account",
                "href": "/guides/how-to-open-a-cds-account-in-kenya"
            },
            {
                "label": "Tax on investment income",
                "href": "/guides/tax-on-investment-income-in-kenya"
            }
        ]
    },
    {
        "slug": "how-to-calculate-treasury-bill-returns",
        "title": "How to calculate Treasury bill returns in Kenya",
        "description": "Work out what a Kenyan Treasury bill costs, what you earn after 15% withholding tax and how to compare maturities, with a worked example.",
        "topic": "Government securities",
        "published": "2026-12-26",
        "inShort": [
            "You buy a Treasury bill below its face value and receive the face value at maturity.",
            "Price per Kshs 100 is 100 divided by (1 + rate × days ÷ 365).",
            "Withholding tax of 15% applies to the difference."
        ],
        "sections": [
            {
                "id": "formula",
                "heading": "The formula",
                "paragraphs": [
                    "Price per Kshs 100 of face value = 100 ÷ (1 + r × d ÷ 365), where r is the annual rate as a decimal and d is the number of days."
                ]
            },
            {
                "id": "example",
                "heading": "A worked example",
                "paragraphs": [
                    "Take a face value of Kshs 100,000, 91 days and an example rate of 7.65%. This is not today's rate.",
                    "The price is about Kshs 98,128.44, so the discount is Kshs 1,871.56. Tax at 15% is about Kshs 280.73, which leaves about Kshs 1,590.83."
                ]
            },
            {
                "id": "compare",
                "heading": "Comparing maturities",
                "paragraphs": [
                    "The quoted rate is annual, so a 91-day bill does not earn the whole rate. Money reinvested after 91 days may get a higher or lower rate next time. Then allow for inflation."
                ]
            }
        ],
        "sources": [
            {
                "label": "Central Bank of Kenya: questions on government securities",
                "url": "https://www.centralbank.go.ke/images/FAQs/Frequently%20Asked%20Questions%20on%20GoK%20Securities.pdf",
                "note": "Read on 26 December 2026."
            },
            {
                "label": "Central Bank of Kenya: Treasury bill rates",
                "url": "https://www.centralbank.go.ke/rates/treasury-bills/"
            }
        ],
        "related": [
            {
                "label": "How to buy Treasury bills",
                "href": "/guides/how-to-buy-treasury-bills-in-kenya"
            },
            {
                "label": "Real return calculator",
                "href": "/tools/real-return"
            },
            {
                "label": "Kenya rates and markets",
                "href": "/markets"
            }
        ]
    }
];
