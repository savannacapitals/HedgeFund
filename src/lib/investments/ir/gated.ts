/**
 * Bodies of the restricted documents. Imported ONLY by the development print route that renders PDFs. Never import this from a
 * public page: the investor presentation, business plan and projections are shared on request.
 */
import { TIERS } from "../content";
import type { Block } from "./types";

export const TARGET_AUM = 20_000_000;
export const ANNUAL_COST = 500_000;
const money = (n: number) => `US$${Math.round(n).toLocaleString("en-US")}`;
const rates = [
    { tier: "Emerging Investors", rate: 0.02 },
    { tier: "Private Wealth", rate: 0.015 },
    { tier: "Institutional", rate: 0.01 },
];

export const PROJECTIONS: Block[] = [
    { t: "p", text: "This document sets management's two targets against the fee schedule and shows what follows from them by arithmetic. It is not a forecast. Savanna has not given a timeline, a capital raise amount or audited figures, and none are shown." },
    { t: "h2", text: "Management targets" },
    { t: "table", head: ["Target", "Value"], rows: [
        ["Assets under management (AUM)", `${money(TARGET_AUM)}`],
        ["Yearly operating cost", `${money(ANNUAL_COST)}`],
        ["Timeline to reach the AUM target", "Not yet set"],
        ["Capital sought", "Not yet set"],
    ] },
    { t: "h2", text: "Management fee revenue at the target size" },
    { t: "p", text: "Management fee is a percentage of the value of units each year. Revenue below assumes the whole target AUM sits in a single tier, which brackets the range. A real mix will fall between the rows." },
    { t: "table", head: ["If all AUM is in", "Management fee", "Yearly revenue", "Less operating cost", "Result"], rows: rates.map((r) => {
        const rev = TARGET_AUM * r.rate;
        const net = rev - ANNUAL_COST;
        return [r.tier, `${(r.rate * 100).toFixed(1)}% a year`, money(rev), money(ANNUAL_COST), net < 0 ? `Shortfall of ${money(-net)}` : money(net)];
    }) },
    { t: "callout", text: `At ${money(TARGET_AUM)} of AUM, management fees alone cover between 40% and 80% of the ${money(ANNUAL_COST)} operating cost, depending on tier mix. Performance fees, other income or a larger fund are needed to close the gap.` },
    { t: "h2", text: "Break-even AUM on management fees alone" },
    { t: "table", head: ["Tier", "Management fee", "AUM needed to cover operating cost", "As a multiple of the target"], rows: rates.map((r) => {
        const be = ANNUAL_COST / r.rate;
        return [r.tier, `${(r.rate * 100).toFixed(1)}%`, money(be), `${(be / TARGET_AUM).toFixed(2)}x`];
    }) },
    { t: "h2", text: "Performance fee sensitivity" },
    { t: "p", text: "Performance fees apply only to profit above each investor's high-water mark, with no hurdle, calculated at every valuation date. A loss must be recovered before a new fee is due. The table shows the performance fee on the whole target AUM if every unit earned the stated profit above its high-water mark." },
    { t: "table", head: ["Profit above high-water mark", "Profit on target AUM", "Fee at 10%", "Fee at 15%"], rows: [0.05, 0.1, 0.15].map((g) => {
        const p = TARGET_AUM * g;
        return [`${g * 100}%`, money(p), money(p * 0.1), money(p * 0.15)];
    }), note: "Tiers: Private Wealth pays 15%. Institutional is negotiated, typically 10% to 15%. Emerging Investors pays no performance fee. A real mix would earn less than the 15% column." },
    { t: "h2", text: "Reading these figures" },
    { t: "ul", items: [
        `Fee percentages are those in the tier schedule: ${TIERS.map((t) => `${t.name.replace("Savanna ", "")} ${t.fee}`).join("; ")}.`,
        "Minimums are set in Kenya shillings and fees accrue on net asset value. Dollar figures here convert at the exchange rate of the day, so revenue in dollars moves with the shilling.",
        "Investment returns are uncertain and performance fees are not guaranteed. The sensitivity table is not a prediction.",
        "Operating cost is a single yearly figure supplied by management. A breakdown is not included.",
    ] },
    { t: "h2", text: "Still to be provided" },
    { t: "ul", items: [
        "Timeline for reaching the AUM target and the expected tier mix.",
        "Amount and use of any capital sought, and how the gap between fee income and operating cost is funded until break-even.",
        "A breakdown of the operating cost, and any one-off set-up costs.",
        "Fund-level costs charged to investors (administration, custody, audit, legal), if any.",
    ] },
];

export const BUSINESS_PLAN: Block[] = [
    { t: "p", text: "This plan describes how Savanna Capitals intends to build its fund business. It uses only what the firm has stated. Areas where decisions or facts are still open are listed at the end rather than filled with assumptions." },
    { t: "h2", text: "1. Position" },
    { t: "p", text: "Savanna Capitals is an emerging investment and financial research firm in Nairobi focused on advancing Africa's investment landscape. Its flagship vehicle, the Savanna Strategic Opportunities Fund, is an actively managed, multi-asset, closed-ended pooled fund authorised in Mauritius by the Financial Services Commission, targeting selected African and global opportunities. The founder's long-term ambition is a globally competitive African investment institution." },
    { t: "h2", text: "2. Offer" },
    { t: "p", text: "One fund, three tiers, so that investors of different sizes can take part on transparent terms." },
    { t: "table", head: ["Tier", "Minimum", "Management fee", "Performance fee", "Reporting"], rows: TIERS.map((t) => [t.name, t.minimum, t.fee, t.performance, t.reporting]) },
    { t: "h2", text: "3. How Savanna earns revenue" },
    { t: "ul", items: [
        "Management fee, a percentage of each investor's units at net asset value, charged each valuation date.",
        "Performance fee, a percentage of profit above each investor's high-water mark with no hurdle, for the Private Wealth and Institutional tiers.",
        "No fee is charged to investors outside the schedule in the fund's documents.",
    ] },
    { t: "h2", text: "4. Operating model" },
    { t: "p", text: "Savanna runs its own investor platform. It covers investor verification, subscription, the unit register, multi-currency accounting, valuation, net asset value, fee calculation and investor reporting, with each financial step requiring a different person to approve it than prepared it, and a permanent audit log. Investors see their own approved figures: value before fees, fees to date and net value." },
    { t: "h2", text: "5. Investor journey" },
    { t: "ol", items: [
        "Enquiry through the investor relations page, with the option to request restricted documents.",
        "Conversation to confirm eligibility, then due diligence on request.",
        "Verification of the investor by two different people.",
        "Subscription through a four-step controlled process, ending in units being issued on the register.",
        "Ongoing reporting by tier: monthly or quarterly.",
    ] },
    { t: "h2", text: "6. Growth levers" },
    { t: "ul", items: [
        "Research and education: Savanna's research and Savanna Academy build a following among people who will later become investors.",
        "Institutional credibility: governance, controls and an auditable platform are designed for international investors who will diligence the firm before meeting it.",
        "Tier ladder: Emerging Investors can grow into Private Wealth as their capital grows.",
        "Scale: management's target is US$20 million of AUM against US$500,000 of yearly operating cost. See the financial projections for the arithmetic.",
    ] },
    { t: "h2", text: "7. Dependencies and risks to the plan" },
    { t: "ul", items: [
        "Raising assets: fee income depends entirely on AUM. At the target, management fees alone do not cover the stated operating cost.",
        "People: the platform's controls require several independent people, and the firm currently has one listed principal.",
        "Performance: performance fees need profit above the high-water mark, which no one can promise.",
        "Regulation and eligibility rules in each investor's home country.",
        "African market risks: liquidity, currency, valuation and political and regulatory uncertainty.",
    ] },
    { t: "h2", text: "8. To be confirmed before circulation" },
    { t: "ul", items: [
        "Timeline and milestones for AUM growth.",
        "Legal entities, directors and the fund's service providers.",
        "Hiring plan for the control roles (approver, accountant, compliance).",
        "Target investor regions and distribution approach.",
        "Fund licence and authorisation references.",
    ] },
];
