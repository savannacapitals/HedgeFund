import { InvestmentContext, callRpc } from "../adminApi";

/**
 * SERVER ONLY. Thin typed wrappers over the Phase 3 database functions. They hold NO business rules:
 * validation, permission checks, maker-checker and audit all happen inside the database function.
 * There is deliberately no function here that activates a fund; "active" is not reachable from code in Phase 3.
 * Amounts are decimal STRINGS. See calculations/money.ts.
 */
export const createFund = (ctx: InvestmentContext, a: { name: string; slug: string; description?: string | null; functionalCurrency?: string; inceptionDate?: string | null }) =>
    callRpc<string>(ctx, "create_fund", { p_name: a.name, p_slug: a.slug, p_description: a.description ?? null, p_functional_currency: a.functionalCurrency ?? "KES", p_effective_from: a.inceptionDate ?? null });

export const setFundFxMaxAge = (ctx: InvestmentContext, fundId: string, days: number) =>
    callRpc<null>(ctx, "set_fund_fx_max_age", { p_fund: fundId, p_days: days });

export const setFundFunctionalCurrency = (ctx: InvestmentContext, a: { fundId: string; currency: string; effectiveFrom: string; reason: string }) =>
    callRpc<null>(ctx, "set_fund_functional_currency", { p_fund: a.fundId, p_currency: a.currency, p_effective_from: a.effectiveFrom, p_reason: a.reason });

export const createCurrency = (ctx: InvestmentContext, a: { code: string; name: string; minorUnit: number }) =>
    callRpc<string>(ctx, "create_currency", { p_code: a.code, p_name: a.name, p_minor_unit: a.minorUnit });

export const createFxRate = (ctx: InvestmentContext, a: { base: string; quote: string; rate: string; effectiveDate: string; source: string; rateType: "spot" | "closing" | "average" | "budget" }) =>
    callRpc<string>(ctx, "create_fx_rate", { p_base: a.base, p_quote: a.quote, p_rate: a.rate, p_effective_date: a.effectiveDate, p_source: a.source, p_rate_type: a.rateType });

export const decideFxRate = (ctx: InvestmentContext, a: { rateId: string; approve: boolean; note?: string | null }) =>
    callRpc<null>(ctx, "decide_fx_rate", { p_rate_id: a.rateId, p_approve: a.approve, p_note: a.note ?? null });
