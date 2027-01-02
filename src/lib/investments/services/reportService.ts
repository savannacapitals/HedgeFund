import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getInvestmentAccess } from "../permissions/server";
import { can } from "../permissions/investmentPermissions";

/**
 * SERVER ONLY. Read side for the Phase 5 admin pages. Every query runs as the signed-in person, so row-level security
 * (the permission table) decides what comes back. Money columns are selected with ::text so PostgREST never turns a
 * numeric into a JSON float: the pages print the database's own digits.
 */
export type Row = Record<string, any>;
export interface Loaded<T = Row[]> { data: T; error: boolean }

/** Tables whose rows are marked simulated or operational. */
const MODE_TABLES = new Set(["capital_calls", "capital_receipts", "fund_interests", "fund_nav_records", "investor_commitments", "investor_fee_runs", "journal_entries", "portfolio_holdings", "redemption_requests", "subscription_requests", "unit_register_entries", "valuation_batches"]);

/** Once a fund records real data, its lists show real records only. Rehearsal rows stay in the database, out of sight. */
const fundIsOperational = cache(async (fund: string): Promise<boolean> => {
    const supabase = await createClient();
    const { data } = await supabase.from("funds").select("recording_mode").eq("id", fund).maybeSingle();
    return data?.recording_mode === "operational";
});

async function read(table: string, cols: string, opts: { order?: [string, boolean]; limit?: number; eq?: Record<string, string> } = {}): Promise<Loaded> {
    const supabase = await createClient();
    let q: any = supabase.from(table).select(cols);
    for (const [k, v] of Object.entries(opts.eq || {})) q = q.eq(k, v);
    if (MODE_TABLES.has(table) && opts.eq?.fund_id && (await fundIsOperational(opts.eq.fund_id))) q = q.eq("data_status", "operational");
    if (opts.order) q = q.order(opts.order[0], { ascending: opts.order[1] });
    const { data, error } = await q.limit(opts.limit ?? 200);
    return { data: (data as Row[]) || [], error: !!error };
}

export const listFunds = () => read("funds", "id, name, slug, status, recording_mode, recording_started_on, activated_on, fx_max_age_days, price_max_age_days, created_at", { order: ["created_at", true] });
export const listFundSettings = () => read("fund_currency_settings", "fund_id, functional_currency, effective_from, effective_to", { order: ["effective_from", false] });
export const listCurrencies = () => read("currencies", "code, name, minor_unit, is_active", { order: ["code", true] });
export const listFxRates = () => read("fx_rates", "id, base_currency, quote_currency, rate::text, effective_date, source, rate_type, version, data_status, approval_status, created_by, approved_by", { order: ["effective_date", false] });
export const listPeriods = (fund: string) => read("accounting_periods", "id, name, start_date, end_date, status", { eq: { fund_id: fund }, order: ["start_date", false] });
export const listAccounts = (fund: string) => read("chart_of_accounts", "id, code, name, account_type, is_active, excluded_from_nav", { eq: { fund_id: fund }, order: ["code", true] });
export const listJournals = (fund: string) => read("journal_entries", "id, transaction_reference, posting_date, status, data_status, description, created_by, approved_by, reversal_of", { eq: { fund_id: fund }, order: ["posting_date", false], limit: 100 });
export const listCommitments = (fund: string) => read("investor_commitments", "id, investor_profile_id, currency, amount::text, status, data_status, created_by, created_at", { eq: { fund_id: fund }, order: ["created_at", false] });
export const listCalls = (fund: string) => read("capital_calls", "id, commitment_id, currency, amount::text, due_date, status, created_by", { eq: { fund_id: fund }, order: ["created_at", false] });
export const listReceipts = (fund: string) => read("capital_receipts", "id, investor_profile_id, capital_call_id, currency, amount::text, received_date, bank_reference, status, recorded_by, journal_entry_id, data_status", { eq: { fund_id: fund }, order: ["created_at", false] });
export const listSubscriptions = (fund: string) => read("subscription_requests", "id, investor_profile_id, receipt_id, currency, amount::text, proposed_unit_price::text, pricing_basis, status, created_by, approved_by", { eq: { fund_id: fund }, order: ["created_at", false] });
export const listRegister = (fund: string) => read("unit_register_entries", "id, investor_profile_id, units::text, unit_price::text, amount::text, currency, data_status, created_at", { eq: { fund_id: fund }, order: ["id", false] });
export const listInstruments = (fund: string) => read("portfolio_instruments", "id, name, instrument_type, currency, identifier, is_active", { eq: { fund_id: fund }, order: ["name", true] });
export const listHoldings = (fund: string) => read("portfolio_holdings", "id, instrument_id, as_of_date, quantity::text, status, data_status, note, created_by", { eq: { fund_id: fund }, order: ["as_of_date", false] });
export const listBatches = (fund: string) => read("valuation_batches", "id, valuation_date, method, status, data_status, created_by, reviewed_by, approved_by", { eq: { fund_id: fund }, order: ["valuation_date", false] });
export const listNav = (fund: string) => read("fund_nav_records", "id, valuation_date, valuation_batch_id, functional_currency, ledger_assets::text, excluded_assets::text, investments_value::text, total_liabilities::text, nav::text, units_outstanding::text, nav_per_unit::text, status, data_status, created_by, published_by", { eq: { fund_id: fund }, order: ["valuation_date", false] });

export const listStrategies = () => read("investment_strategies", "id, slug, name, summary, description, thesis, geographic_scope, asset_classes, principal_risks, publication_status, created_by, last_edited_by, published_by, published_at, closed_reason, created_at", { order: ["created_at", false] });

export const listCompliance = () => read("compliance_items", "id, title, category, description, reference, owner_id, due_on, recurrence, status, evidence_note, submitted_by, submitted_at, closed_by, closed_at, closed_note, previous_item_id, created_by, created_at", { order: ["due_on", true], limit: 500 });
export const listComplianceEvents = () => read("compliance_item_events", "id, item_id, action, actor_id, note, created_at", { order: ["id", true], limit: 1000 });

export const listRisks = () => read("risk_items", "id, title, category, description, owner_id, likelihood, impact, score, mitigation, next_review_on, status, decided_by, decided_at, decision_note, created_by, created_at", { order: ["score", false], limit: 500 });
export const listRiskEvents = () => read("risk_events", "id, risk_id, action, actor_id, note, likelihood, impact, created_at", { order: ["id", true], limit: 1000 });

export async function getJournal(id: string) {
    const supabase = await createClient();
    const [e, l] = await Promise.all([
        supabase.from("journal_entries").select("id, fund_id, period_id, transaction_reference, posting_date, status, data_status, description, functional_currency, created_by, last_edited_by, approved_by, posted_at, reversal_of").eq("id", id).maybeSingle(),
        supabase.from("journal_lines").select("line_no, account_id, debit::text, credit::text, original_currency, original_amount::text, fx_rate::text, functional_amount::text").eq("journal_entry_id", id).order("line_no"),
    ]);
    return { entry: (e.data as Row | null) || null, lines: ((l.data as Row[]) || []), error: !!(e.error || l.error) };
}

export async function getBatch(id: string) {
    const supabase = await createClient();
    const [b, l] = await Promise.all([
        supabase.from("valuation_batches").select("id, fund_id, valuation_date, method, status, data_status, functional_currency, created_by, last_edited_by, reviewed_by, approved_by, decision_note").eq("id", id).maybeSingle(),
        supabase.from("portfolio_valuations").select("instrument_id, quantity::text, unit_price::text, price_currency, price_source, price_date, fx_rate::text, value_original::text, value_functional::text").eq("batch_id", id),
    ]);
    return { batch: (b.data as Row | null) || null, lines: ((l.data as Row[]) || []), error: !!(b.error || l.error) };
}

/** Trial balance for display. The function returns numerics as JSON numbers, so very large values are for display only. */
export async function trialBalance(fund: string, asOf: string): Promise<Loaded> {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fund_trial_balance", { p_fund: fund, p_as_of: asOf });
    return { data: (data as Row[]) || [], error: !!error };
}
export async function navSeries(fund: string, from: string, to: string, status: "simulated" | "operational"): Promise<Loaded> {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fund_nav_series", { p_fund: fund, p_from: from, p_to: to, p_data_status: status });
    return { data: (data as Row[]) || [], error: !!error };
}

/** id -> full name, for people the signed-in staff member is allowed to see (empty otherwise). */
export async function investorNames(): Promise<Record<string, string>> {
    const supabase = await createClient();
    const { data } = await supabase.from("investor_profiles").select("id, full_name").limit(500);
    return Object.fromEntries(((data as Row[]) || []).map((r) => [r.id, r.full_name]));
}

/** Shared page preamble: who is this, and may they see this resource? The layout has already handled anonymous users. */
export async function pageAccess(resource: string, action = "read") {
    const a = await getInvestmentAccess();
    if (a.status !== "ok") return null;
    return { access: a.access, userId: a.userId, allowed: can(a.access, resource as any, action) };
}

export function pickFund(funds: Row[], requested?: string | string[]): Row | null {
    const id = Array.isArray(requested) ? requested[0] : requested;
    return funds.find((f) => f.id === id) || funds[0] || null;
}
export const listFeeTerms = (fund: string) => read("investor_fee_terms", "id, investor_profile_id, tier, management_rate::text, performance_rate::text, effective_from, created_by", { eq: { fund_id: fund }, order: ["effective_from", false] });
export const listFeeRuns = (fund: string) => read("investor_fee_runs", "id, nav_record_id, valuation_date, data_status, status, calculated_by, published_by, published_at", { eq: { fund_id: fund }, order: ["valuation_date", false], limit: 50 });
export const listFeeCharges = (run: string) => read("investor_fee_charges", "id, investor_profile_id, register_entry_id, tier, units::text, currency, gross_nav_per_unit::text, days, hwm_before::text, management_fee::text, performance_fee::text, net_per_unit_after::text", { eq: { run_id: run }, order: ["investor_profile_id", true], limit: 500 });
export const todayUtc = () => new Date().toISOString().slice(0, 10);
export const listRedemptionTerms = (fund: string) => read("fund_redemption_terms", "fund_id, lockup_months, notice_days, updated_at", { eq: { fund_id: fund }, limit: 1 });
export const listDealingDates = (fund: string) => read("dealing_dates", "id, dealing_date, notice_deadline, status, created_at", { eq: { fund_id: fund }, order: ["dealing_date", false], limit: 40 });
export const listRedemptionRequests = (fund: string) => read("redemption_requests", "id, investor_profile_id, dealing_date_id, units_requested::text, units_approved::text, all_units, investor_note, status, decision_note, reviewed_by, approved_by, paid_amount::text, paid_currency, paid_on, payment_reference, paid_by, created_at", { eq: { fund_id: fund }, order: ["created_at", false], limit: 200 });

// Investor messages (00049). Row-level security limits the rows to the offices this person covers.
export const listMessageThreads = () => read("message_threads", "id, investor_profile_id, office, subject, status, last_sender, last_message_at, created_at", { order: ["last_message_at", false], limit: 100 });
export const listThreadMessages = (thread: string) => read("thread_messages", "id, sender_kind, body, created_at", { eq: { thread_id: thread }, order: ["id", true], limit: 300 });
export async function threadInvestorNames(): Promise<Record<string, string>> {
    const supabase = await createClient();
    const { data } = await supabase.rpc("message_thread_investors");
    return Object.fromEntries(((data as Row[]) || []).map((r) => [r.investor_profile_id, r.full_name]));
}
export const listFeeAutoAttempts = () => read("investor_fee_auto_attempts", "nav_record_id, status, message, created_at", { eq: { status: "skipped" }, order: ["created_at", false], limit: 20 });
