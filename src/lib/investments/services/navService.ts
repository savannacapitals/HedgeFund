import { InvestmentContext, callRpc } from "../adminApi";

/**
 * SERVER ONLY. NAV and reporting wrappers (migrations 00026/00027). A NAV is computed by the database from the
 * approved valuation and the ledger; it cannot be typed in. A published NAV is immutable.
 * The reporting functions run with the caller's rights: staff see what their role allows; an investor can only
 * read their own, verified, OPERATIONAL data (simulated data is never visible to investors).
 */
export const computeFundNav = (ctx: InvestmentContext, a: { fundId: string; valuationDate: string }) =>
    callRpc<string>(ctx, "compute_fund_nav", { p_fund: a.fundId, p_date: a.valuationDate, p_data_status: null });
export const discardNavDraft = (ctx: InvestmentContext, navId: string, reason: string) => callRpc<null>(ctx, "discard_nav_draft", { p_nav: navId, p_reason: reason });
export const publishFundNav = (ctx: InvestmentContext, navId: string) => callRpc<null>(ctx, "publish_fund_nav", { p_nav: navId });
export const supersedeFundNav = (ctx: InvestmentContext, navId: string, reason: string) => callRpc<null>(ctx, "supersede_fund_nav", { p_nav: navId, p_reason: reason });

export interface NavSeriesPoint { valuation_date: string; nav: string; units_outstanding: string; nav_per_unit: string | null; functional_currency: string }
export const fundNavSeries = (ctx: InvestmentContext, a: { fundId: string; from: string; to: string; dataStatus?: "simulated" | "operational" }) =>
    callRpc<NavSeriesPoint[]>(ctx, "fund_nav_series", { p_fund: a.fundId, p_from: a.from, p_to: a.to, p_data_status: a.dataStatus ?? "simulated" });

export interface PeriodReturn { start_date: string; end_date: string; start_nav_per_unit: string; end_nav_per_unit: string; period_return: string }
export const fundPeriodReturn = (ctx: InvestmentContext, a: { fundId: string; from: string; to: string; dataStatus?: "simulated" | "operational" }) =>
    callRpc<PeriodReturn[]>(ctx, "fund_period_return", { p_fund: a.fundId, p_from: a.from, p_to: a.to, p_data_status: a.dataStatus ?? "simulated" });

export interface InvestorHoldingValuation { units: string; nav_date: string | null; nav_per_unit: string | null; currency: string | null; holding_value: string | null; invested: string | null; simple_gain: string | null; data_status: string }
export const investorHoldingValuation = (ctx: InvestmentContext, a: { investorProfileId: string; fundId: string; asOf: string; dataStatus?: "simulated" | "operational" }) =>
    callRpc<InvestorHoldingValuation[]>(ctx, "investor_holding_valuation", { p_investor: a.investorProfileId, p_fund: a.fundId, p_as_of: a.asOf, p_data_status: a.dataStatus ?? "operational" });
