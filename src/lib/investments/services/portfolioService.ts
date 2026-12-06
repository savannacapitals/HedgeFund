import { InvestmentContext, callRpc } from "../adminApi";

/**
 * SERVER ONLY. Thin typed wrappers over migrations 00026/00027. No business rules live here: the database
 * enforces permissions, the three-person valuation flow, NAV immutability and the simulated-until-active rule.
 * Quantities, prices and amounts are decimal STRINGS. Nothing here lets a caller supply a quantity for a valuation
 * line or a functional value: the database derives both.
 */
export interface ValuationLineInput {
    instrumentId: string;
    unitPrice: string;
    priceDate: string;
    priceSource: string;
    fxRateId?: string | null;
}
const toDbLines = (lines: readonly ValuationLineInput[]) =>
    lines.map((l) => ({ instrument_id: l.instrumentId, unit_price: l.unitPrice, price_date: l.priceDate, price_source: l.priceSource, ...(l.fxRateId ? { fx_rate_id: l.fxRateId } : {}) }));

export const setFundPriceMaxAge = (ctx: InvestmentContext, fundId: string, days: number) => callRpc<null>(ctx, "set_fund_price_max_age", { p_fund: fundId, p_days: days });
export const setAccountNavExclusion = (ctx: InvestmentContext, a: { accountId: string; excluded: boolean; reason: string }) =>
    callRpc<null>(ctx, "set_account_nav_exclusion", { p_account: a.accountId, p_excluded: a.excluded, p_reason: a.reason });

export const createInstrument = (ctx: InvestmentContext, a: { fundId: string; name: string; type: "equity" | "fixed_income" | "money_market" | "fund_interest" | "cash_equivalent" | "other"; currency: string; identifier?: string | null }) =>
    callRpc<string>(ctx, "create_portfolio_instrument", { p_fund: a.fundId, p_name: a.name, p_type: a.type, p_currency: a.currency, p_identifier: a.identifier ?? null });
export const setInstrumentActive = (ctx: InvestmentContext, id: string, active: boolean) => callRpc<null>(ctx, "set_portfolio_instrument_active", { p_id: id, p_active: active });
export const recordHolding = (ctx: InvestmentContext, a: { instrumentId: string; asOf: string; quantity: string; note?: string | null }) =>
    callRpc<string>(ctx, "record_portfolio_holding", { p_instrument: a.instrumentId, p_as_of: a.asOf, p_quantity: a.quantity, p_note: a.note ?? null, p_data_status: null });
export const decideHolding = (ctx: InvestmentContext, a: { id: string; approve: boolean; note?: string | null }) =>
    callRpc<null>(ctx, "decide_portfolio_holding", { p_id: a.id, p_approve: a.approve, p_note: a.note ?? null });
