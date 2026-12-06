import { InvestmentContext, callRpc } from "../adminApi";

/**
 * SERVER ONLY. Thin typed wrappers over the ledger functions (migration 00024).
 * A journal line carries the ORIGINAL amount (a decimal string), its currency, and for a foreign currency the id
 * of an APPROVED fx rate. The database derives the functional amount; the client cannot supply one.
 */
export interface JournalLineInput {
    accountId: string;
    side: "debit" | "credit";
    amount: string;
    currency: string;
    fxRateId?: string | null;
}
const toDbLines = (lines: readonly JournalLineInput[]) =>
    lines.map((l) => ({ account_id: l.accountId, side: l.side, original_amount: l.amount, original_currency: l.currency, ...(l.fxRateId ? { fx_rate_id: l.fxRateId } : {}) }));

export const createAccountingPeriod = (ctx: InvestmentContext, a: { fundId: string; name: string; start: string; end: string }) =>
    callRpc<string>(ctx, "create_accounting_period", { p_fund: a.fundId, p_name: a.name, p_start: a.start, p_end: a.end });
export const closeAccountingPeriod = (ctx: InvestmentContext, periodId: string) =>
    callRpc<null>(ctx, "close_accounting_period", { p_period: periodId });
export const createAccount = (ctx: InvestmentContext, a: { fundId: string; code: string; name: string; type: "asset" | "liability" | "equity" | "income" | "expense" }) =>
    callRpc<string>(ctx, "create_account", { p_fund: a.fundId, p_code: a.code, p_name: a.name, p_type: a.type });
export const setAccountActive = (ctx: InvestmentContext, accountId: string, active: boolean) =>
    callRpc<null>(ctx, "set_account_active", { p_account: accountId, p_active: active });

export const createJournalDraft = (ctx: InvestmentContext, a: {
    fundId: string; periodId: string; reference: string; postingDate: string; description?: string | null;
    sourceType?: string | null; sourceId?: string | null; lines: readonly JournalLineInput[];
}) => callRpc<string>(ctx, "create_journal_draft", {
    p_fund: a.fundId, p_period: a.periodId, p_reference: a.reference, p_posting_date: a.postingDate, p_description: a.description ?? null,
    p_source_type: a.sourceType ?? null, p_source_id: a.sourceId ?? null, p_data_status: null, p_lines: toDbLines(a.lines),
});
export const replaceJournalDraftLines = (ctx: InvestmentContext, entryId: string, lines: readonly JournalLineInput[]) =>
    callRpc<null>(ctx, "replace_journal_draft_lines", { p_entry: entryId, p_lines: toDbLines(lines) });
export const discardJournalDraft = (ctx: InvestmentContext, entryId: string, reason: string) =>
    callRpc<null>(ctx, "discard_journal_draft", { p_entry: entryId, p_reason: reason });
export const postJournalEntry = (ctx: InvestmentContext, entryId: string) =>
    callRpc<null>(ctx, "post_journal_entry", { p_entry: entryId });
export const createReversalDraft = (ctx: InvestmentContext, a: { entryId: string; postingDate: string; reason: string }) =>
    callRpc<string>(ctx, "create_reversal_draft", { p_entry: a.entryId, p_posting_date: a.postingDate, p_reason: a.reason });
