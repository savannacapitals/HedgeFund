import { TEAM, TEAM_NOTE } from "../../team";
import { DISCLOSURES, FUND, GOVERNANCE, PRINCIPAL_RISKS, PROCESS_STEPS, RISK_FRAMEWORK, TIERS } from "../content";
import type { Block, IrDoc } from "./types";

export const IR_VERSION = "Version 1.0 · December 2026";

const founder = TEAM[0];

const tierRows = TIERS.map((t) => [t.name, t.minimum, t.fee, t.performance, t.reporting]);

/**
 * Investor relations library. Everything here is either already stated on the Savanna sites or is a plain description of how the
 * investor platform behaves. Facts the firm has not supplied (entity names, service providers, audited figures, licence numbers) are
 * NOT written here: the documents say they are provided on request.
 */
export const IR_DOCS: IrDoc[] = [
    {
        slug: "corporate-profile",
        title: "Corporate profile",
        purpose: "Who Savanna is",
        access: "public",
        summary: "Who Savanna Capitals is, what it does and how the Savanna Strategic Opportunities Fund fits.",
        blocks: [
            { t: "p", text: "Savanna Capitals is an emerging investment and financial research firm focused on advancing Africa's investment landscape. It exists to connect capital, financial intelligence and investment opportunities across African markets, and to build a more sophisticated, data-driven investment ecosystem on the continent." },
            { t: "table", head: ["", ""], rows: [
                ["Firm", "Savanna Capitals"],
                ["Office", "Nairobi, Kenya"],
                ["Founder and Chief Investment Officer", founder.name],
                ["Flagship fund", FUND.name],
                ["Fund structure", "Actively managed, multi-asset, closed-ended pooled investment vehicle"],
                ["Fund domicile", "Mauritius"],
                ["Fund authorisation", "Authorised in Mauritius by the Financial Services Commission (FSC)"],
                ["Who can invest", "Eligible investors, by application"],
                ["Investor tiers", "Emerging Investors, Private Wealth, Institutional"],
                ["Legal entity details", "Provided to eligible investors on request"],
            ] },
            { t: "h2", text: "What we do" },
            { t: "ul", items: [
                "Manage the Savanna Strategic Opportunities Fund, targeting selected African and global investment opportunities.",
                "Produce [research](/research) on African markets, macroeconomics and portfolio strategy that informs the investment process.",
                "Operate an investor platform where eligible investors see their own holdings, value and fees, built on controls that separate who proposes, approves, records and reports (see the [governance framework](/investments/investor-relations/governance-framework)).",
                "Run [Savanna Academy](/academy), an educational trading simulation programme.",
            ] },
            { t: "h2", text: "How we think about investing" },
            { t: "ul", items: [
                "Research before conviction: positions follow written, testable theses.",
                "African depth, global context: African opportunities are judged on their own market structure and currency mechanics, then set against global alternatives.",
                "Risk is part of the decision: every idea is framed by what can go wrong and how it would be recognised ([risk management policy](/investments/investor-relations/risk-management-policy)).",
                "Transparency in the books: multi-currency accounting, independent valuation review and traceable approvals.",
            ] },
            { t: "h2", text: "The fund and its tiers" },
            { t: "p", text: "The fund offers three tiers. Fees and minimums are set by tier. See what fees do to growth with the [fee calculator](/investments/fee-calculator), and read about the [proposed strategies](/investments/strategies). The fund's offering documents take priority over this summary." },
            { t: "table", head: ["Tier", "Minimum investment", "Management fee", "Performance fee", "Reporting"], rows: tierRows },
            { t: "callout", text: "No investment performance, assets under management, holdings or investor numbers are presented in this document. The fund has no performance record yet." },
        ],
    },
    {
        slug: "investor-presentation",
        title: "Investor presentation",
        purpose: "Business model and opportunity",
        access: "request",
        summary: "A 14-slide presentation of the business model, the opportunity, the fund, governance and the path to scale.",
        contents: ["Who Savanna is and the problem it addresses", "The opportunity in African markets", "The fund, its tiers and how it makes money", "Investment process and risk controls", "Governance and the investor platform", "Financial outlook and the path to scale", "Management and next steps"],
    },
    {
        slug: "investment-thesis",
        title: "Investment thesis",
        purpose: "Why African markets",
        access: "public",
        summary: "Why we believe African markets reward careful, research-led investors, and what could prove that wrong.",
        blocks: [
            { t: "p", text: "Our thesis is simple to state and hard to execute: Africa combines the world's youngest large population, a continental market being built by trade integration and sustained growth with markets that remain shallow, under-researched and often mispriced. Those same features create the risks. A disciplined, research-led process is how we aim to be paid for taking them." },
            { t: "stats", items: [
                { value: "19%", label: "of the world's people live in Africa today (UN, 2024 revision)" },
                { value: "~19", label: "median age in Africa today, rising to about 35 by 2100 (UN)" },
                { value: "1.3bn", label: "people in the African Continental Free Trade Area, with about US$3.4 trillion combined GDP" },
                { value: "4.5%", label: "projected sub-Saharan Africa growth in both 2026 and 2027 (IMF, October 2026)" },
            ] },
            { t: "h2", text: "1. Demographics" },
            { t: "p", text: "According to the United Nations' 2024 revision of World Population Prospects, Africa holds about 19% of the world's people and its median age is about 19 years. Under the UN medium projection the population reaches 3.8 billion by 2100. A young, growing and urbanising population drives demand for financial services, housing, consumer goods, energy and infrastructure over decades, not quarters." },
            { t: "h2", text: "2. A continental market taking shape" },
            { t: "p", text: "The African Continental Free Trade Area (AfCFTA) covers the 55 African Union countries, with trading under way since 1 January 2021. Its secretariat describes a single continental market of about 1.3 billion people and roughly US$3.4 trillion of combined GDP. Lower trade barriers, if implemented, favour regional champions and the financial and logistics firms that serve them." },
            { t: "h2", text: "3. Growth that is resilient but uneven" },
            { t: "p", text: "The IMF's October 2026 Regional Economic Outlook projects sub-Saharan Africa growing 4.5% in both 2026 and 2027. The same report says risks remain tilted to the downside, naming debt-service burdens that limit fiscal room, thin reserves and falling aid, and a widening gap between resource-rich and resource-poor economies. Averages hide large differences between countries. Country selection matters more than the continental headline." },
            { t: "h2", text: "4. Shallow, under-researched markets" },
            { t: "p", text: "Many African markets have fewer listed companies, lower liquidity and less analyst coverage than developed markets. That can leave prices inefficient and rewards primary research. It also means positions can be hard to exit, disclosure can be uneven and valuations can move sharply, which is why the fund is closed-ended and why liquidity is assessed against its obligations before any commitment." },
            { t: "h2", text: "5. Currency is a separate risk" },
            { t: "p", text: "African currencies can move sharply against the dollar. We record currency exposure separately from asset performance, so an investor can see whether a result came from the asset or from the exchange rate." },
            { t: "h2", text: "What would prove us wrong" },
            { t: "ul", items: [
                "Trade integration stalls or is not implemented, leaving national markets fragmented.",
                "Sovereign debt stress spreads, forcing restructurings that hit local markets and currencies.",
                "Liquidity does not improve, so good ideas cannot be sized or exited efficiently.",
                "Currency depreciation consistently outruns asset returns.",
            ] },
            { t: "h2", text: "What this means for how we invest" },
            { t: "ul", items: [
                "We write down a thesis, its drivers and its risks before a position is sized. See our [approach](/investments/approach) and [proposed strategies](/investments/strategies).",
                "We assess African opportunities against global alternatives rather than in isolation.",
                "We treat liquidity, currency and valuation as first-order risks, not footnotes. Our controls are set out in the [risk management policy](/investments/investor-relations/risk-management-policy).",
            ] },
            { t: "callout", text: "This is research-based opinion, not a forecast or a promise of return. Capital is at risk. See the [risk management policy](/investments/investor-relations/risk-management-policy) and our [market research](/research)." },
            { t: "sources", items: [
                { title: "Pew Research Center, 5 facts about Africa's population growth (UN World Population Prospects 2024 revision), May 2026", url: "https://www.pewresearch.org/short-reads/2026/05/19/5-facts-about-africas-population-growth/" },
                { title: "AfCFTA Secretariat, About the AfCFTA", url: "https://au-afcfta.org/about/" },
                { title: "IMF, Regional Economic Outlook for Sub-Saharan Africa, October 2026", url: "https://www.imf.org/en/publications/reo/ssa/issues/2026/10/15/regional-economic-outlook-for-sub-saharan-africa-october-2026" },
            ] },
        ],
    },
    {
        slug: "business-plan",
        title: "Business plan",
        purpose: "How the company will grow",
        access: "request",
        summary: "How Savanna intends to build its investor base and operations, its revenue model and the dependencies that matter.",
        contents: ["Positioning and offer", "Revenue model by tier", "Cost base and operating model", "Investor journey from enquiry to subscription", "Growth levers and dependencies", "Milestones and what remains to be confirmed"],
    },
    {
        slug: "financial-projections",
        title: "Financial projections",
        purpose: "Revenue, costs and capital requirements",
        access: "request",
        summary: "Revenue, cost and break-even analysis against management's target of US$20 million under management and US$500,000 of yearly operating cost.",
        contents: ["Management targets and assumptions", "Management fee revenue by tier at the target size", "Break-even assets under management", "Performance fee sensitivity", "What is not yet included (timeline, capital sought)"],
    },
    {
        slug: "governance-framework",
        title: "Governance framework",
        purpose: "Accountability and oversight",
        access: "public",
        summary: "Who may do what, which actions need a second person, and what is permanently recorded.",
        blocks: [
            { t: "p", text: "Governance at Savanna is built into how the investment platform works, not left to policy documents alone. The controls below are enforced by the platform's database, so a user cannot bypass them from the screen." },
            { t: "h2", text: "Principles" },
            { t: "ul", items: GOVERNANCE.map((g) => `${g.title}: ${g.body}`) },
            { t: "h2", text: "Controls in operation" },
            { t: "table", head: ["Area", "Control"], rows: [
                ["Investor subscriptions", "The person who prepares a subscription, the person who approves it, the person who confirms the money and the person who issues the units must be different people."],
                ["Books and receipts", "A valuation cannot be turned into a net asset value while confirmed receipts are missing from the accounting records."],
                ["Valuation", "A valuation is prepared, reviewed and approved by three different people before it can feed a net asset value."],
                ["Net asset value", "The person who publishes a net asset value must be different from the person who computed it and the person who approved the valuation."],
                ["Fees", "Investor fees are calculated by one person and published by another. Published charges cannot be edited or deleted."],
                ["Fund status", "A fund is activated by an administrator with a recorded effective date. Operational recording of real records is a separate, one-way step."],
                ["Unit register", "Units are issued only through the controlled subscription process. The register is append-only and has an integrity check."],
                ["Investor verification", "Investors are verified by two different people before they can subscribe."],
                ["Access", "Access is by role and by fund. Investors see only their own records, and only approved, published figures."],
                ["Audit trail", "Material actions are written to a permanent audit log that ordinary users cannot change or delete."],
                ["Corrections", "Posted accounting entries and published records are corrected only by reversal and replacement."],
            ] },
            { t: "h2", text: "Roles" },
            { t: "p", text: "Platform access is granted by role, and each role is limited to the actions it needs. The management and oversight structure of the fund, including any board, committees, administrator, custodian and auditor, is set out in the fund's offering documents." },
            { t: "h2", text: "Current limits" },
            { t: "p", text: "The separation-of-duties controls above need several different people to operate. Savanna is an emerging firm and is adding people to the roles. Until a role is filled by an independent person, the related control cannot complete, and the platform will refuse to proceed rather than allow one person to do both steps." },
        ],
    },
    {
        slug: "risk-management-policy",
        title: "Risk management policy",
        purpose: "How risks are controlled",
        access: "public",
        summary: "The risks of the fund, the framework used to manage them and the controls built into the platform.",
        blocks: [
            { t: "p", text: "Risk is part of every investment decision at Savanna. This policy sets out the principal risks of the fund, the framework for managing them and the operational controls that support that framework. It is general information. The fund's offering documents govern. Broader context is on the [risk page](/investments/risk) and in the [investment thesis](/investments/investor-relations/investment-thesis)." },
            { t: "h2", text: "Investment process" },
            { t: "ol", items: PROCESS_STEPS.map((s) => `${s.title}: ${s.body}`) },
            { t: "h2", text: "Risk framework" },
            { t: "table", head: ["Area", "Approach"], rows: RISK_FRAMEWORK.map((r) => [r.title, r.body]) },
            { t: "h2", text: "Principal risks" },
            { t: "table", head: ["Risk", "What it means"], rows: PRINCIPAL_RISKS.map((r) => [r.title, r.body]) },
            { t: "h2", text: "Operational controls" },
            { t: "ul", items: [
                "Maker-checker approvals on subscriptions, valuations, net asset value and fees, enforced by the database.",
                "A check that the accounting records contain the money received before a net asset value can be produced.",
                "Role-based access, with investors limited to their own approved records.",
                "An append-only audit trail and immutable financial records.",
                "Currency exposure recorded separately from asset performance, using recorded exchange rates.",
            ] },
            { t: "callout", text: "Investing involves risk, including the loss of all capital. A closed-ended fund does not provide ordinary on-demand redemption. Past performance is not a reliable indicator of future results, and the fund has no performance record yet." },
        ],
    },
    {
        slug: "management-biographies",
        title: "Management biographies",
        purpose: "Who is responsible",
        access: "public",
        summary: "The people responsible for Savanna Capitals and the fund.",
        blocks: [
            { t: "h2", text: `${founder.name}, ${founder.role}` },
            ...(founder.bio || []).map((text): Block => ({ t: "p", text })),
            { t: "h2", text: "Other roles" },
            { t: "p", text: `${TEAM_NOTE} Other appointments, including any board, committee, administrator, custodian and auditor, are described in the fund's offering documents. See also the [corporate profile](/investments/investor-relations/corporate-profile) and [governance framework](/investments/investor-relations/governance-framework). More about Savanna is on the [about page](/about#founder).` },
        ],
    },
    {
        slug: "regulatory-disclosures",
        title: "Regulatory disclosures",
        purpose: "Legal status and permissions",
        access: "public",
        summary: "The fund's regulatory status, who can invest and the limits of what is published.",
        blocks: [
            { t: "h2", text: "Status" },
            { t: "p", text: `The ${FUND.name} is authorised in Mauritius by the Financial Services Commission (FSC) and is open to eligible investors by application. Authorisation details are provided to eligible investors on request. See also the [corporate profile](/investments/investor-relations/corporate-profile) and the [due diligence checklist](/investments/investor-relations/due-diligence-checklist).` },
            { t: "p", text: "This page describes the fund's status in Mauritius. It does not describe the regulatory status of any other entity or in any other country. Investors should take their own advice on the rules that apply to them where they live." },
            { t: "h2", text: "Who can invest" },
            { t: "p", text: "Participation is limited to eligible investors under the applicable legal framework, and only under the fund's offering documents and agreements. Investors are verified before they can subscribe, which includes identity and eligibility checks." },
            { t: "h2", text: "Disclosures" },
            { t: "ol", items: [...DISCLOSURES] },
        ],
    },
    {
        slug: "due-diligence-checklist",
        title: "Due diligence checklist",
        purpose: "Documents available for review",
        access: "public",
        summary: "What an investor can ask to review, and whether it is on this website or provided on request.",
        blocks: [
            { t: "p", text: "Items marked On request are provided to eligible investors under confidentiality. Where an item has not yet been produced or an appointment has not yet been made, we say so plainly rather than provide a substitute. If you need something that is not listed, ask." },
            { t: "table", head: ["Area", "Item", "How to obtain"], rows: [
                ["Corporate", "[Corporate profile](/investments/investor-relations/corporate-profile)", "On this website"],
                ["Corporate", "Certificates of incorporation, ownership and group structure, directors and officers", "On request"],
                ["Regulatory", "[Regulatory disclosures](/investments/investor-relations/regulatory-disclosures)", "On this website"],
                ["Regulatory", "Authorisation of the fund by the Financial Services Commission, Mauritius", "On request"],
                ["Fund", "Fund tiers, minimums and fee schedule (summary)", "On this website ([fee calculator](/investments/fee-calculator))"],
                ["Fund", "Offering documents and subscription agreement", "On request"],
                ["Service providers", "Administrator, custodian, auditor and legal counsel, as appointed", "On request"],
                ["Management", "[Founder biography](/investments/investor-relations/management-biographies)", "On this website"],
                ["Management", "Biographies of other appointees", "On request, as appointed"],
                ["Governance", "[Governance framework](/investments/investor-relations/governance-framework)", "On this website"],
                ["Risk", "[Risk management policy](/investments/investor-relations/risk-management-policy)", "On this website"],
                ["Risk", "Investor verification procedures", "On request"],
                ["Strategy", "[Investment thesis](/investments/investor-relations/investment-thesis)", "On this website"],
                ["Strategy", "Investor presentation and business plan", "[On request](/investments/investor-relations?request=business-plan#enquiry)"],
                ["Financial", "Financial projections and capital requirements", "[On request](/investments/investor-relations?request=financial-projections#enquiry)"],
                ["Financial", "Financial statements, when available", "On request"],
                ["Operations", "Description of the investor platform and its controls", "On this website ([governance framework](/investments/investor-relations/governance-framework))"],
                ["Operations", "Security and access-control summary, and a walkthrough of the platform", "On request"],
            ] },
        ],
    },
];

/** Documents worth reading next, by slug. Shown at the foot of each document page. */
export const IR_RELATED: Record<string, string[]> = {
    "corporate-profile": ["investment-thesis", "governance-framework", "regulatory-disclosures"],
    "investor-presentation": ["corporate-profile", "business-plan", "financial-projections"],
    "investment-thesis": ["risk-management-policy", "corporate-profile", "investor-presentation"],
    "business-plan": ["financial-projections", "investor-presentation", "governance-framework"],
    "financial-projections": ["business-plan", "investor-presentation", "risk-management-policy"],
    "governance-framework": ["risk-management-policy", "regulatory-disclosures", "due-diligence-checklist"],
    "risk-management-policy": ["governance-framework", "investment-thesis", "regulatory-disclosures"],
    "management-biographies": ["corporate-profile", "governance-framework", "due-diligence-checklist"],
    "regulatory-disclosures": ["governance-framework", "risk-management-policy", "due-diligence-checklist"],
    "due-diligence-checklist": ["regulatory-disclosures", "governance-framework", "management-biographies"],
};

export const getIrDoc = (slug: string) => IR_DOCS.find((d) => d.slug === slug);
export const IR_PUBLIC = IR_DOCS.filter((d) => d.access === "public");
export const IR_REQUEST = IR_DOCS.filter((d) => d.access === "request");
export const irPdfPath = (slug: string) => `/ir/savanna-${slug}.pdf`;
