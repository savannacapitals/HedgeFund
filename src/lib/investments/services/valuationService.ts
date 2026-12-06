import { InvestmentContext, callRpc } from "../adminApi";
import type { ValuationLineInput } from "./portfolioService";

/** SERVER ONLY. Valuation batch lifecycle: prepare -> review -> approve, by three different people (enforced by the database). */
const toDbLines = (lines: readonly ValuationLineInput[]) =>
    lines.map((l) => ({ instrument_id: l.instrumentId, unit_price: l.unitPrice, price_date: l.priceDate, price_source: l.priceSource, ...(l.fxRateId ? { fx_rate_id: l.fxRateId } : {}) }));

export const createValuationBatch = (ctx: InvestmentContext, a: { fundId: string; valuationDate: string; method: string; lines: readonly ValuationLineInput[] }) =>
    callRpc<string>(ctx, "create_valuation_batch", { p_fund: a.fundId, p_date: a.valuationDate, p_method: a.method, p_lines: toDbLines(a.lines), p_data_status: null });
export const replaceValuationLines = (ctx: InvestmentContext, batchId: string, lines: readonly ValuationLineInput[]) =>
    callRpc<null>(ctx, "replace_valuation_lines", { p_batch: batchId, p_lines: toDbLines(lines) });
export const discardValuationBatch = (ctx: InvestmentContext, batchId: string, reason: string) => callRpc<null>(ctx, "discard_valuation_batch", { p_batch: batchId, p_reason: reason });
export const reviewValuationBatch = (ctx: InvestmentContext, batchId: string, note?: string | null) => callRpc<null>(ctx, "review_valuation_batch", { p_batch: batchId, p_note: note ?? null });
export const decideValuationBatch = (ctx: InvestmentContext, a: { batchId: string; approve: boolean; note?: string | null }) =>
    callRpc<null>(ctx, "decide_valuation_batch", { p_batch: a.batchId, p_approve: a.approve, p_note: a.note ?? null });
export const supersedeValuationBatch = (ctx: InvestmentContext, batchId: string, reason: string) => callRpc<null>(ctx, "supersede_valuation_batch", { p_batch: batchId, p_reason: reason });
