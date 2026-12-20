/**
 * Public copy and structure for the /investments section.
 *
 * Public product information. The fund is authorised in Mauritius and open to eligible investors
 * (confirmed by the founder, 20 Dec 2026). Nothing in this file may state or imply: AUM, historical or
 * illustrative returns, investor numbers, holdings, approved allocations, a regulator or licence number
 * that has not been supplied, or minimum subscription or fee figures that have not been supplied. `__tests__/content.test.ts` scans this file for those claims.
 *
 * Pure data, no imports, so it is safe in server and client components.
 */

export const FUND = {
    name: "Savanna Strategic Opportunities Fund",
    shortName: "SSOF",
    status: "Open to eligible investors",
    description:
        "An actively managed, multi-asset, closed-ended pooled investment vehicle targeting selected African and global investment opportunities.",
    statusNote:
        "Authorised in Mauritius and open to eligible investors by application. Investment is made only under the fund's offering documents. Nothing here is an offer to the public.",
} as const;

/** Where a piece of information sits on the four-level data ladder. Phase 1 only ever shows the first. */
export const DATA_STATUS = {
    proposed: "Proposed product information",
    simulated: "Internal simulated or test data",
    verified: "Verified operational fund data",
    published: "Approved and published investor reporting",
} as const;

export const TBC = "To be confirmed in final documentation";
/** Terms that exist but whose figures are given to eligible investors, not published here. */
export const ON_ENQUIRY = "Provided to eligible investors on enquiry";

/** Key characteristics. Anything not yet decided is explicitly marked, never filled in. */
export const KEY_TERMS: { label: string; value: string; settled: boolean }[] = [
    { label: "Status", value: "Open to eligible investors", settled: true },
    { label: "Structure", value: "Pooled investment vehicle", settled: true },
    { label: "Liquidity", value: "Closed-ended: no ordinary on-demand redemption", settled: true },
    { label: "Management", value: "Actively managed", settled: true },
    { label: "Strategy", value: "Multi-asset", settled: true },
    { label: "Universe", value: "African and global", settled: true },
    { label: "Accounting", value: "Multi-currency, one functional currency per fund", settled: true },
    { label: "Target investors", value: "Eligible private and sophisticated investors, subject to the applicable legal framework", settled: true },
    { label: "Domicile", value: "Mauritius", settled: true },
    { label: "Regulatory authorisation", value: "Authorised in Mauritius by the Financial Services Commission (FSC)", settled: true },
    { label: "Minimum subscription", value: "Suggested minimums are set by tier. See the tiers below.", settled: true },
    { label: "Fees and expenses", value: "Management and performance fees are set by tier. See the tiers below.", settled: true },
    { label: "Term and exit arrangements", value: ON_ENQUIRY, settled: false },
    { label: "Fund size and performance", value: "Not published on this site", settled: false },
];

/**
 * Investment tiers, exactly as supplied by the founder (20 Dec 2026). Figures are suggested minimums and the
 * fees for each tier; the fund's offering documents take priority. Do not edit a figure without the founder.
 */
export const TIERS: { name: string; minimum: string; fee: string; performance: string; reporting: string; suitable: string }[] = [
    { name: "Savanna Emerging Investors", minimum: "KES 100,000", fee: "2.0% a year", performance: "None", reporting: "Quarterly", suitable: "Individuals building investment portfolios." },
    { name: "Savanna Private Wealth", minimum: "KES 1,000,000", fee: "1.5% a year", performance: "15% of eligible profits", reporting: "Monthly", suitable: "High-net-worth individuals and professionals." },
    { name: "Savanna Institutional", minimum: "KES 10,000,000", fee: "1.0% a year", performance: "Negotiable, typically 10% to 15%", reporting: "Monthly, with customised reporting", suitable: "Family offices, corporates and institutional investors." },
];

export const PHILOSOPHY = {
    eyebrow: "Investment philosophy",
    title: "Patient capital, disciplined process, local depth.",
    lead:
        "Savanna Capitals is an emerging African investment management institution. Our approach starts from the view that African and global markets reward careful, research-led decisions and punish unexamined ones.",
    pillars: [
        {
            title: "Research before conviction",
            body: "Positions are meant to follow evidence: primary data, stated assumptions and a written thesis that can be tested and revisited. Our research desk and investment function are intended to work from the same body of analysis.",
        },
        {
            title: "African depth, global context",
            body: "African opportunities are assessed on their own market structure, policy regime and currency mechanics, then set against global alternatives rather than in isolation.",
        },
        {
            title: "Risk is part of the decision",
            body: "Every idea is framed by what can go wrong, how much could be lost and how it would be recognised. Risk review is designed to sit inside the process, not after it.",
        },
        {
            title: "Transparency in the books",
            body: "Multi-currency accounting, independent valuation review and traceable approvals are core design requirements for the platform that will support the fund.",
        },
    ],
} as const;

export type StrategyStatus = "proposed" | "under_review" | "approved" | "active" | "suspended" | "closed";

export const STRATEGY_STATUS_LABEL: Record<StrategyStatus, string> = {
    proposed: "Proposed",
    under_review: "Under review",
    approved: "Approved",
    active: "Active",
    suspended: "Suspended",
    closed: "Closed",
};

export interface Strategy {
    slug: string;
    name: string;
    /** One line for cards. */
    summary: string;
    description: string;
    thesis: string;
    geographicScope: string;
    assetClasses: string[];
    /** Qualitative, generic to the asset class. Not a fund limit. */
    principalRisks: string[];
    status: StrategyStatus;
    /** Always false in Phase 1: a proposed strategy is never presented as approved. */
    approved: false;
}

const STRATEGY_NOTE =
    "This strategy is proposed. It has not been approved, no allocation to it has been set, and its scope may change in final documentation.";

export const STRATEGIES: Strategy[] = [
    {
        slug: "african-equities",
        name: "African equities",
        summary: "Selected listed companies across African markets, assessed bottom-up and against regional macro conditions.",
        description:
            "Exposure to listed African companies where research supports a view on earnings quality, balance-sheet strength and valuation. Market depth and liquidity differ widely across the continent, so security selection and position sizing would be central.",
        thesis:
            "Many African listed markets are under-researched relative to their economic importance. Where analysis is thorough and liquidity is understood, mispricing can exist, but it is accompanied by real liquidity, currency and governance risk.",
        geographicScope: "African listed markets. Specific markets are to be set in final documentation.",
        assetClasses: ["Listed equities", "Depositary receipts, where permitted"],
        principalRisks: ["Equity market volatility", "Thin trading and liquidity", "Currency depreciation", "Corporate governance and disclosure quality", "Political and regulatory change"],
        status: "proposed",
        approved: false,
    },
    {
        slug: "fixed-income",
        name: "Fixed income",
        summary: "Sovereign and corporate debt and money-market instruments, with attention to curves, credit and currency.",
        description:
            "Exposure to interest-bearing instruments where analysis of rates, inflation, fiscal position and credit quality supports a view. Instruments may be denominated in local or hard currencies.",
        thesis:
            "Yield curves and credit spreads in African and global markets can move on policy and fiscal developments that careful research can anticipate, though outcomes depend heavily on currency and refinancing conditions.",
        geographicScope: "African and global debt markets. Specific markets are to be set in final documentation.",
        assetClasses: ["Government securities", "Corporate debt", "Money-market instruments"],
        principalRisks: ["Interest-rate risk", "Credit and default risk", "Currency risk on foreign-denominated debt", "Refinancing and liquidity risk", "Sovereign and policy risk"],
        status: "proposed",
        approved: false,
    },
    {
        slug: "global-equities",
        name: "Global equities",
        summary: "Listed companies outside Africa, for diversification and access to global themes.",
        description:
            "Exposure to listed international companies to diversify beyond African markets and to access sectors and themes that are scarce locally.",
        thesis:
            "A closed-ended vehicle with African roots can still benefit from global diversification, provided it is run within a disciplined research and risk framework.",
        geographicScope: "Global listed markets. Specific markets are to be set in final documentation.",
        assetClasses: ["Listed equities", "Exchange-traded products, where permitted"],
        principalRisks: ["Equity market volatility", "Currency translation against the fund's functional currency", "Concentration in themes or sectors", "Valuation risk"],
        status: "proposed",
        approved: false,
    },
    {
        slug: "global-macro",
        name: "Global macro",
        summary: "Positions informed by growth, inflation, policy and capital-flow analysis across markets.",
        description:
            "Positions expressed across asset classes and regions, informed by views on the economic cycle, monetary and fiscal policy, and international capital flows.",
        thesis:
            "Macro conditions drive returns across many asset classes at once. A research-led macro view can inform allocation, although macro forecasting is inherently uncertain.",
        geographicScope: "Global. Instruments and limits are to be set in final documentation.",
        assetClasses: ["Rates and bonds", "Currencies", "Equity indices", "Derivatives, where permitted"],
        principalRisks: ["Incorrect macro forecasts", "Market volatility and sudden reversals", "Derivative and leverage risk, where permitted", "Liquidity risk in stress"],
        status: "proposed",
        approved: false,
    },
    {
        slug: "foreign-exchange",
        name: "Foreign exchange",
        summary: "Currency exposures managed deliberately, for return and for managing the fund's own currency risk.",
        description:
            "Currency positions taken as an investment view, and currency exposure management to address the fact that assets, investors and the fund's functional currency may differ.",
        thesis:
            "In a multi-currency vehicle, currency is both a source of risk and a source of opportunity. Treating it as an explicit, measured exposure is preferable to leaving it unmanaged.",
        geographicScope: "African and global currencies. Specific currencies and hedging policy are to be set in final documentation.",
        assetClasses: ["Spot and forward currency contracts, where permitted", "Currency-denominated instruments"],
        principalRisks: ["Currency volatility", "Convertibility and capital-control risk", "Counterparty risk", "Hedging cost and basis risk"],
        status: "proposed",
        approved: false,
    },
    {
        slug: "alternative-investments",
        name: "Alternative investments",
        summary: "Selected non-listed or non-traditional opportunities, subject to heightened diligence and valuation review.",
        description:
            "Opportunities outside conventional listed markets, such as private or less liquid holdings, considered only where diligence, valuation and exit routes can be established.",
        thesis:
            "A closed-ended structure can hold less liquid assets that open-ended vehicles cannot, but only where valuation is credible and the risk of being unable to exit is understood and sized.",
        geographicScope: "African and global. Specific opportunities and any limits are to be set in final documentation.",
        assetClasses: ["Private or unlisted holdings, where permitted", "Other non-traditional instruments, where permitted"],
        principalRisks: ["Illiquidity and exit risk", "Valuation uncertainty", "Concentration", "Limited information and governance rights", "Longer time to realise value"],
        status: "proposed",
        approved: false,
    },
];

export const STRATEGY_NOTE_TEXT = STRATEGY_NOTE;

export function getStrategy(slug: string): Strategy | undefined {
    return STRATEGIES.find((s) => s.slug === slug);
}

export const PROCESS_STEPS = [
    { title: "Research and idea generation", body: "Ideas originate in research: macro, market and company analysis, documented with assumptions and evidence." },
    { title: "Thesis and sizing", body: "Each idea is written up as a thesis with expected drivers, risks, liquidity and a proposed position size within the mandate." },
    { title: "Risk and compliance review", body: "Proposals are reviewed against mandate, concentration, currency and liquidity considerations before any commitment." },
    { title: "Approval and execution", body: "Investment orders require authorised approval. Execution is recorded and reconciled to the fund's books." },
    { title: "Valuation and accounting", body: "Holdings are valued using approved prices and methods, translated through recorded FX rates and posted to a double-entry ledger." },
    { title: "Review and reporting", body: "Net asset value is prepared, reviewed and approved before publication. Investor reporting is released only after approval." },
] as const;

export const RISK_FRAMEWORK = [
    { title: "Mandate and limits", body: "Limits on exposure, concentration and instruments are to be defined in the fund's governing documents and monitored against actual positions." },
    { title: "Currency management", body: "Currency exposure is recorded and reported separately from asset performance, with one functional currency per fund." },
    { title: "Liquidity awareness", body: "Because the structure is closed-ended, liquidity of the portfolio is assessed against the fund's obligations and term." },
    { title: "Valuation discipline", body: "Valuation methods and price sources are documented, and valuations are reviewed before they feed any published NAV." },
    { title: "Operational controls", body: "Financial approvals are designed to require a second person (maker-checker), and material actions are recorded in an append-only audit trail." },
] as const;

export const PRINCIPAL_RISKS = [
    { title: "Loss of capital", body: "The value of an investment can fall as well as rise, and an investor may lose some or all of the capital invested." },
    { title: "Closed-ended liquidity", body: "Investors would not have an ordinary right to withdraw. Exits, transfers and distributions would be governed by the fund's documents, and a market for interests may not exist." },
    { title: "Market and concentration risk", body: "Holdings may be volatile and concentrated in particular markets, sectors or themes." },
    { title: "Currency risk", body: "Assets, investor contributions and the fund's functional currency may differ, so exchange-rate movements can reduce returns." },
    { title: "Emerging and frontier market risk", body: "African markets can have lower liquidity, less disclosure, weaker investor protections and greater political and regulatory uncertainty." },
    { title: "Valuation risk", body: "Some holdings may be hard to value, and valuations may differ from the price at which an asset can be sold." },
    { title: "Credit and counterparty risk", body: "Issuers and counterparties may fail to meet their obligations." },
    { title: "Regulatory and legal risk", body: "The fund is authorised in Mauritius, but laws and regulation, in Mauritius and in your own country, can change. The fund's structure, availability or terms may change as a result." },
    { title: "Operational risk", body: "Failures in people, systems or processes, including those of service providers, can cause loss." },
    { title: "Past performance", body: "No performance record exists for this fund. Past performance of any market or manager is not a reliable indicator of future results." },
] as const;

export const GOVERNANCE = [
    { title: "Separation of duties", body: "The operating model separates people who propose, approve, record and report, so that no single user can silently approve and alter their own financial transactions." },
    { title: "Role-based access", body: "Access to investment systems is intended to be granted by specific role and by fund, with investors limited to their own records." },
    { title: "Auditability", body: "Material actions, including verification, approvals, valuations and publication, are designed to leave a permanent record that ordinary users cannot delete." },
    { title: "Immutable financial records", body: "Posted accounting entries and published NAV records are designed to be corrected only by reversal and replacement, never by silent edit." },
    { title: "Independent oversight", body: "The extent of independent administration, custody, audit and committee oversight is to be set in the fund's final documentation." },
] as const;

export const INVESTOR_CATEGORIES = [
    "Individual investor",
    "Family office",
    "Institutional investor",
    "Adviser or intermediary",
    "Other",
] as const;

export const INTEREST_OPTIONS = [
    ...STRATEGIES.map((s) => ({ value: s.slug, label: s.name })),
    { value: "flagship-fund", label: "Savanna Strategic Opportunities Fund" },
] as const;

export const ENQUIRY_NOT_REQUESTED = [
    "Bank account or card details",
    "Passwords, PINs or one-time codes",
    "Identity documents or financial statements",
    "Any payment or deposit",
] as const;

export const ENQUIRY_NEXT_STEPS = [
    "We acknowledge and review your enquiry.",
    "If appropriate, we may contact you to discuss your interest and whether you are likely to be eligible.",
    "If you are likely to be eligible, we will explain the next steps. Any application or due diligence is requested separately, through a secure process, never through this form.",
] as const;

export const DISCLOSURES = [
    "The Savanna Strategic Opportunities Fund is authorised in Mauritius and open to eligible investors by application.",
    "Nothing on these pages is an offer, invitation or solicitation to buy or subscribe for any fund interest or other financial product, in any jurisdiction where that would be unlawful. Investment is made only under the fund's offering documents and agreements, and only by eligible investors.",
    "Strategies, terms, fees, minimums and eligibility are set out in the fund's offering documents, which take priority over anything on these pages. Suggested minimums and fees may change.",
    "No investment performance, assets under management, holdings or investor numbers are presented on these pages.",
    "Investing involves risk, including the loss of all capital. A closed-ended fund does not provide ordinary on-demand redemption. Past performance is not a reliable indicator of future results.",
    "This material is general information. It is not investment, legal, tax or accounting advice and does not consider your circumstances. Seek independent professional advice.",
    "The enquiry form is for expressions of interest only. It does not accept investments, deposits or commitments, and sending an enquiry creates no obligation for you or for us.",
] as const;

export const SHORT_DISCLOSURE =
    "Information only. Not an offer to the public. Open to eligible investors only. Capital is at risk.";
