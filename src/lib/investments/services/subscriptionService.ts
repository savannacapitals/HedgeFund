import { InvestmentContext, callRpc } from "../adminApi";

/**
 * SERVER ONLY. Thin typed wrappers over migration 00025. Nothing here moves money or issues units on its own:
 * units are issued only by an explicit issueUnits() call from a person who is neither the preparer nor the approver.
 * "Committed" is not "funded": only a confirmed receipt is money received.
 */
export const createCommitment = (ctx: InvestmentContext, a: { fundId: string; investorProfileId: string; currency: string; amount: string }) =>
    callRpc<string>(ctx, "create_investor_commitment", { p_fund: a.fundId, p_investor: a.investorProfileId, p_currency: a.currency, p_amount: a.amount, p_data_status: null });
export const decideCommitment = (ctx: InvestmentContext, a: { id: string; approve: boolean; note?: string | null }) =>
    callRpc<null>(ctx, "decide_investor_commitment", { p_id: a.id, p_approve: a.approve, p_note: a.note ?? null });

export const createCapitalCall = (ctx: InvestmentContext, a: { commitmentId: string; amount: string; dueDate: string }) =>
    callRpc<string>(ctx, "create_capital_call", { p_commitment: a.commitmentId, p_amount: a.amount, p_due: a.dueDate });
export const decideCapitalCall = (ctx: InvestmentContext, a: { id: string; approve: boolean }) =>
    callRpc<null>(ctx, "decide_capital_call", { p_id: a.id, p_approve: a.approve });

export const recordCapitalReceipt = (ctx: InvestmentContext, a: { fundId: string; investorProfileId: string; capitalCallId?: string | null; currency: string; amount: string; receivedDate: string; reference?: string | null }) =>
    callRpc<string>(ctx, "record_capital_receipt", { p_fund: a.fundId, p_investor: a.investorProfileId, p_call: a.capitalCallId ?? null, p_currency: a.currency, p_amount: a.amount, p_received: a.receivedDate, p_reference: a.reference ?? null, p_data_status: null });
export const confirmCapitalReceipt = (ctx: InvestmentContext, a: { id: string; journalEntryId?: string | null }) =>
    callRpc<null>(ctx, "confirm_capital_receipt", { p_id: a.id, p_journal: a.journalEntryId ?? null });

export const createSubscriptionRequest = (ctx: InvestmentContext, a: { receiptId: string; amount: string; unitPrice: string; pricingBasis: string }) =>
    callRpc<string>(ctx, "create_subscription_request", { p_receipt: a.receiptId, p_amount: a.amount, p_unit_price: a.unitPrice, p_pricing_basis: a.pricingBasis });
export const decideSubscriptionRequest = (ctx: InvestmentContext, a: { id: string; approve: boolean; note?: string | null }) =>
    callRpc<null>(ctx, "decide_subscription_request", { p_id: a.id, p_approve: a.approve, p_note: a.note ?? null });
export const issueUnits = (ctx: InvestmentContext, requestId: string) =>
    callRpc<number>(ctx, "issue_units", { p_request: requestId });
