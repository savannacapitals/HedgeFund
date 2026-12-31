/**
 * The ONLY actions the Phase 5 admin screens can perform. Each entry maps one form to exactly one database
 * function. The route validates input shape and maps names; it contains NO business rules: permission checks,
 * maker-checker, simulated-vs-operational, FX and rounding all happen inside the database function.
 *
 * Safety properties (all unit-tested, and checked against the migrations by a drift test):
 *  - Only declared fields are read from the request. Anything else is ignored.
 *  - `fixed` arguments are forced to null by the server, so a client can never choose `data_status` or a
 *    source reference.
 *  - Money, rates, prices and quantities stay STRINGS end to end. Numbers are rejected.
 *  - No action activates a fund. None exists.
 */
export type FieldKind = "uuid" | "text" | "date" | "amount" | "rate" | "bool" | "int" | "enum" | "journal_lines" | "valuation_lines" | "text_list";
export interface Field {
    name: string;            // key in the request body
    param: string;           // database function parameter
    kind: FieldKind;
    label: string;
    required?: boolean;
    max?: number;            // text length, or int maximum
    min?: number;            // int minimum
    options?: readonly string[];
    help?: string;
    multiline?: boolean;
}
export interface ActionSpec {
    rpc: string;
    permission: readonly [string, string];
    label: string;
    success: string;
    fields: readonly Field[];
    fixed?: Readonly<Record<string, null>>;
    /** The database function takes no correlation id (messages), so none is sent. */
    noCorrelation?: boolean;
}

const f = (name: string, param: string, kind: FieldKind, label: string, extra: Partial<Field> = {}): Field => ({ name, param, kind, label, required: true, ...extra });
const opt = (name: string, param: string, kind: FieldKind, label: string, extra: Partial<Field> = {}): Field => ({ name, param, kind, label, required: false, ...extra });

const CUR = { max: 3 };
const ACCOUNT_TYPES = ["asset", "liability", "equity", "income", "expense"] as const;
const INSTRUMENT_TYPES = ["equity", "fixed_income", "money_market", "fund_interest", "cash_equivalent", "other"] as const;
const RATE_TYPES = ["spot", "closing", "average", "budget"] as const;

export const ACTIONS = {
    // ---- funds, currencies, FX (00023)
    create_fund: { rpc: "create_fund", permission: ["funds", "create"], label: "Create fund", success: "Fund created (status: proposed).",
        fields: [f("name", "p_name", "text", "Fund name", { max: 120 }), f("slug", "p_slug", "text", "URL slug", { max: 60, help: "lower-case, hyphens" }), opt("description", "p_description", "text", "Description", { max: 1000, multiline: true }),
            opt("functionalCurrency", "p_functional_currency", "text", "Functional currency", { ...CUR, help: "default KES" }), opt("inceptionDate", "p_effective_from", "date", "Inception date")] },
    activate_fund: { rpc: "activate_fund", permission: ["funds", "activate"], label: "Activate fund", success: "Fund activated.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("effectiveDate", "p_effective_date", "date", "Effective date")] },
    start_operational_recording: { rpc: "start_operational_recording", permission: ["funds", "activate"], label: "Start operational recording", success: "Operational recording is on for this fund.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("effectiveDate", "p_effective_date", "date", "Effective date")] },
    set_fund_fx_max_age: { rpc: "set_fund_fx_max_age", permission: ["funds", "manage"], label: "Set FX rate max age", success: "Saved.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("days", "p_days", "int", "Maximum age (days)", { min: 0, max: 30 })] },
    set_fund_price_max_age: { rpc: "set_fund_price_max_age", permission: ["funds", "manage"], label: "Set price max age", success: "Saved.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("days", "p_days", "int", "Maximum age (days)", { min: 0, max: 90 })] },
    create_currency: { rpc: "create_currency", permission: ["currencies", "manage"], label: "Add currency", success: "Currency added.",
        fields: [f("code", "p_code", "text", "ISO code", CUR), f("name", "p_name", "text", "Name", { max: 80 }), f("minorUnit", "p_minor_unit", "int", "Decimal places", { min: 0, max: 4 })] },
    create_fx_rate: { rpc: "create_fx_rate", permission: ["fx_rates", "create"], label: "Enter FX rate", success: "Rate entered as a draft. A different person must approve it.",
        fields: [f("base", "p_base", "text", "Base currency", CUR), f("quote", "p_quote", "text", "Quote currency", CUR), f("rate", "p_rate", "rate", "Rate", { help: "1 base = this many quote" }),
            f("effectiveDate", "p_effective_date", "date", "Effective date"), f("source", "p_source", "text", "Source", { max: 120 }), f("rateType", "p_rate_type", "enum", "Type", { options: RATE_TYPES })],
        fixed: { p_data_status: null } },
    decide_fx_rate: { rpc: "decide_fx_rate", permission: ["fx_rates", "approve"], label: "Decide FX rate", success: "Decision recorded.",
        fields: [f("rateId", "p_rate_id", "uuid", "Rate"), f("approve", "p_approve", "bool", "Approve"), opt("note", "p_note", "text", "Note (required to reject)", { max: 500 })] },

    // ---- accounting (00024)
    create_accounting_period: { rpc: "create_accounting_period", permission: ["accounting_periods", "manage"], label: "Create period", success: "Period created.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("name", "p_name", "text", "Name", { max: 60 }), f("start", "p_start", "date", "Start"), f("end", "p_end", "date", "End")] },
    close_accounting_period: { rpc: "close_accounting_period", permission: ["accounting_periods", "manage"], label: "Close period", success: "Period closed.", fields: [f("periodId", "p_period", "uuid", "Period")] },
    create_account: { rpc: "create_account", permission: ["chart_of_accounts", "manage"], label: "Add account", success: "Account added.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("code", "p_code", "text", "Code", { max: 20 }), f("name", "p_name", "text", "Name", { max: 120 }), f("type", "p_type", "enum", "Type", { options: ACCOUNT_TYPES })] },
    set_account_active: { rpc: "set_account_active", permission: ["chart_of_accounts", "manage"], label: "Activate or deactivate account", success: "Saved.",
        fields: [f("accountId", "p_account", "uuid", "Account"), f("active", "p_active", "bool", "Active")] },
    set_account_nav_exclusion: { rpc: "set_account_nav_exclusion", permission: ["chart_of_accounts", "manage"], label: "Exclude account from NAV", success: "Saved.",
        fields: [f("accountId", "p_account", "uuid", "Account"), f("excluded", "p_excluded", "bool", "Exclude from NAV"), f("reason", "p_reason", "text", "Reason", { max: 500 })] },
    create_journal_draft: { rpc: "create_journal_draft", permission: ["journals", "create"], label: "Create journal draft", success: "Draft saved. A different person must post it.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("periodId", "p_period", "uuid", "Period"), f("reference", "p_reference", "text", "Reference", { max: 60 }), f("postingDate", "p_posting_date", "date", "Posting date"),
            opt("description", "p_description", "text", "Description", { max: 500 }), f("lines", "p_lines", "journal_lines", "Lines")],
        fixed: { p_source_type: null, p_source_id: null, p_data_status: null } },
    replace_journal_draft_lines: { rpc: "replace_journal_draft_lines", permission: ["journals", "create"], label: "Edit draft lines", success: "Draft updated.",
        fields: [f("entryId", "p_entry", "uuid", "Journal"), f("lines", "p_lines", "journal_lines", "Lines")] },
    discard_journal_draft: { rpc: "discard_journal_draft", permission: ["journals", "create"], label: "Discard draft", success: "Draft discarded.",
        fields: [f("entryId", "p_entry", "uuid", "Journal"), f("reason", "p_reason", "text", "Reason", { max: 500 })] },
    post_journal_entry: { rpc: "post_journal_entry", permission: ["journals", "post"], label: "Post journal", success: "Journal posted.", fields: [f("entryId", "p_entry", "uuid", "Journal")] },
    create_reversal_draft: { rpc: "create_reversal_draft", permission: ["journals", "create"], label: "Create reversal draft", success: "Reversal drafted. A different person must post it.",
        fields: [f("entryId", "p_entry", "uuid", "Journal"), f("postingDate", "p_posting_date", "date", "Reversal date"), f("reason", "p_reason", "text", "Reason", { max: 500 })] },

    // ---- commitments, receipts, subscriptions, units (00025)
    create_investor_commitment: { rpc: "create_investor_commitment", permission: ["commitments", "create"], label: "Record commitment", success: "Commitment recorded; awaiting approval. Committed is not funded.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("investorId", "p_investor", "uuid", "Investor"), f("currency", "p_currency", "text", "Currency", CUR), f("amount", "p_amount", "amount", "Amount")], fixed: { p_data_status: null } },
    decide_investor_commitment: { rpc: "decide_investor_commitment", permission: ["commitments", "approve"], label: "Decide commitment", success: "Decision recorded.",
        fields: [f("id", "p_id", "uuid", "Commitment"), f("approve", "p_approve", "bool", "Approve"), opt("note", "p_note", "text", "Note (required to reject)", { max: 500 })] },
    create_capital_call: { rpc: "create_capital_call", permission: ["capital_calls", "create"], label: "Record capital call", success: "Call recorded; awaiting approval. This does not request or move money.",
        fields: [f("commitmentId", "p_commitment", "uuid", "Commitment"), f("amount", "p_amount", "amount", "Amount"), f("dueDate", "p_due", "date", "Due date")] },
    decide_capital_call: { rpc: "decide_capital_call", permission: ["capital_calls", "approve"], label: "Decide capital call", success: "Decision recorded.",
        fields: [f("id", "p_id", "uuid", "Call"), f("approve", "p_approve", "bool", "Approve")] },
    record_capital_receipt: { rpc: "record_capital_receipt", permission: ["capital_receipts", "record"], label: "Record receipt", success: "Receipt recorded; a different person must confirm it.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("investorId", "p_investor", "uuid", "Investor"), opt("callId", "p_call", "uuid", "Capital call"), f("currency", "p_currency", "text", "Currency", CUR),
            f("amount", "p_amount", "amount", "Amount"), f("receivedDate", "p_received", "date", "Received date"), opt("reference", "p_reference", "text", "Matching reference", { max: 60, help: "never an account or card number" })],
        fixed: { p_data_status: null } },
    confirm_capital_receipt: { rpc: "confirm_capital_receipt", permission: ["capital_receipts", "confirm"], label: "Confirm receipt", success: "Receipt confirmed.",
        fields: [f("id", "p_id", "uuid", "Receipt"), opt("journalId", "p_journal", "uuid", "Posted journal (optional)")] },
    link_receipt_journal: { rpc: "link_receipt_journal", permission: ["journals", "post"], label: "Link journal to receipt", success: "Journal linked. The receipt is now in the books.",
        fields: [f("receiptId", "p_receipt", "uuid", "Confirmed receipt"), f("journalId", "p_journal", "uuid", "Posted journal")] },
    // ---- tier fees (00045)
    set_investor_fee_terms: { rpc: "set_investor_fee_terms", permission: ["funds", "manage"], label: "Set tier", success: "Fee terms saved.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("investorId", "p_investor", "uuid", "Investor"), f("tier", "p_tier", "enum", "Tier", { options: ["emerging", "private_wealth", "institutional"] }),
            opt("performanceRate", "p_performance_rate", "rate", "Performance fee rate (Institutional only)", { help: "The agreed rate, for example 0.12 for 12%. Leave blank for the other tiers." }),
            opt("effectiveFrom", "p_effective_from", "date", "Effective from", { help: "Blank means today" })] },
    calculate_investor_fees: { rpc: "calculate_investor_fees", permission: ["nav", "create"], label: "Calculate fees", success: "Fees calculated as a draft. A different person must publish them.",
        fields: [f("navId", "p_nav", "uuid", "Published NAV")] },
    publish_investor_fees: { rpc: "publish_investor_fees", permission: ["nav", "publish"], label: "Publish fees", success: "Fees published. Investors now see their updated value.", fields: [f("runId", "p_run", "uuid", "Fee run")] },
    discard_investor_fees: { rpc: "discard_investor_fees", permission: ["nav", "create"], label: "Discard draft", success: "Draft discarded.", fields: [f("runId", "p_run", "uuid", "Fee run")] },
    create_subscription_request: { rpc: "create_subscription_request", permission: ["subscriptions", "create"], label: "Prepare subscription", success: "Subscription prepared; awaiting approval.",
        fields: [f("receiptId", "p_receipt", "uuid", "Confirmed receipt"), f("amount", "p_amount", "amount", "Amount"), f("unitPrice", "p_unit_price", "amount", "Unit price"), f("pricingBasis", "p_pricing_basis", "text", "Pricing basis", { max: 500, multiline: true })] },
    decide_subscription_request: { rpc: "decide_subscription_request", permission: ["subscriptions", "approve"], label: "Decide subscription", success: "Decision recorded.",
        fields: [f("id", "p_id", "uuid", "Subscription"), f("approve", "p_approve", "bool", "Approve"), opt("note", "p_note", "text", "Note (required to reject)", { max: 500 })] },
    issue_units: { rpc: "issue_units", permission: ["subscriptions", "issue"], label: "Issue units", success: "Units issued.", fields: [f("requestId", "p_request", "uuid", "Approved subscription")] },

    // ---- scheduled redemptions (00048)
    set_redemption_terms: { rpc: "set_redemption_terms", permission: ["redemptions", "manage"], label: "Set redemption terms", success: "Terms saved.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("lockupMonths", "p_lockup_months", "int", "Holding period (months)", { min: 0, max: 120 }), f("noticeDays", "p_notice_days", "int", "Notice period (days)", { min: 0, max: 365 })] },
    schedule_dealing_date: { rpc: "schedule_dealing_date", permission: ["redemptions", "manage"], label: "Schedule dealing date", success: "Dealing date scheduled. Investors past the holding period can now ask to redeem before its notice deadline.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("date", "p_date", "date", "Dealing date")] },
    cancel_dealing_date: { rpc: "cancel_dealing_date", permission: ["redemptions", "manage"], label: "Cancel dealing date", success: "Dealing date cancelled.",
        fields: [f("id", "p_id", "uuid", "Dealing date"), f("note", "p_note", "text", "Reason", { max: 500 })] },
    review_redemption_request: { rpc: "review_redemption_request", permission: ["redemptions", "review"], label: "Review request", success: "Review recorded.",
        fields: [f("id", "p_id", "uuid", "Request"), f("decision", "p_action", "enum", "Recommendation", { options: ["recommend", "reject", "defer"] }),
            opt("units", "p_units", "amount", "Units to approve", { help: "Blank approves the units requested. Enter fewer to reduce, for example for liquidity." }), opt("note", "p_note", "text", "Reason (required to reject or defer)", { max: 500, help: "The investor sees this note." })] },
    decide_redemption_request: { rpc: "decide_redemption_request", permission: ["redemptions", "approve"], label: "Decide request", success: "Decision recorded.",
        fields: [f("id", "p_id", "uuid", "Reviewed request"), f("approve", "p_approve", "bool", "Approve"), opt("note", "p_note", "text", "Reason (required to reject)", { max: 500, help: "The investor sees this note." })] },
    record_redemption_payment: { rpc: "record_redemption_payment", permission: ["redemptions", "pay"], label: "Record payment", success: "Payment recorded.",
        fields: [f("id", "p_id", "uuid", "Approved request"), f("amount", "p_amount", "amount", "Amount paid", { help: "As worked out under the fund documents. This system does not calculate it." }), f("currency", "p_currency", "text", "Currency", CUR),
            f("paidOn", "p_paid_on", "date", "Paid on"), f("reference", "p_reference", "text", "Payment reference", { max: 120 })] },

    // ---- investor messages (00049). The database checks the office; the permission here only shows or hides the form.
    reply_to_thread: { rpc: "reply_to_thread", permission: ["messages_investor_relations", "reply"], label: "Send reply", success: "Reply sent.", noCorrelation: true,
        fields: [f("threadId", "p_thread", "uuid", "Conversation"), f("body", "p_body", "text", "Your reply", { max: 2000, multiline: true })] },
    set_thread_status: { rpc: "set_thread_status", permission: ["messages_investor_relations", "reply"], label: "Change status", success: "Saved.", noCorrelation: true,
        fields: [f("threadId", "p_thread", "uuid", "Conversation"), f("status", "p_status", "enum", "Status", { options: ["open", "closed"] as const })] },

    // ---- portfolio, valuation, NAV (00026)
    create_portfolio_instrument: { rpc: "create_portfolio_instrument", permission: ["portfolio", "manage"], label: "Add instrument", success: "Instrument added.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("name", "p_name", "text", "Name", { max: 120 }), f("type", "p_type", "enum", "Type", { options: INSTRUMENT_TYPES }), f("currency", "p_currency", "text", "Currency", CUR), opt("identifier", "p_identifier", "text", "Identifier", { max: 40 })] },
    set_portfolio_instrument_active: { rpc: "set_portfolio_instrument_active", permission: ["portfolio", "manage"], label: "Activate or deactivate instrument", success: "Saved.",
        fields: [f("id", "p_id", "uuid", "Instrument"), f("active", "p_active", "bool", "Active")] },
    record_portfolio_holding: { rpc: "record_portfolio_holding", permission: ["portfolio", "record"], label: "Record holding", success: "Holding recorded; a different person must approve it.",
        fields: [f("instrumentId", "p_instrument", "uuid", "Instrument"), f("asOf", "p_as_of", "date", "As of"), f("quantity", "p_quantity", "amount", "Quantity"), opt("note", "p_note", "text", "Note", { max: 500 })], fixed: { p_data_status: null } },
    decide_portfolio_holding: { rpc: "decide_portfolio_holding", permission: ["portfolio", "approve"], label: "Decide holding", success: "Decision recorded.",
        fields: [f("id", "p_id", "uuid", "Holding"), f("approve", "p_approve", "bool", "Approve"), opt("note", "p_note", "text", "Note (required to reject)", { max: 500 })] },
    create_valuation_batch: { rpc: "create_valuation_batch", permission: ["valuations", "create"], label: "Prepare valuation", success: "Valuation drafted. It needs a reviewer and an approver, both different from you.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("valuationDate", "p_date", "date", "Valuation date"), f("method", "p_method", "text", "Method", { max: 300 }), f("lines", "p_lines", "valuation_lines", "Priced holdings")], fixed: { p_data_status: null } },
    replace_valuation_lines: { rpc: "replace_valuation_lines", permission: ["valuations", "create"], label: "Edit valuation lines", success: "Draft updated.",
        fields: [f("batchId", "p_batch", "uuid", "Valuation"), f("lines", "p_lines", "valuation_lines", "Priced holdings")] },
    discard_valuation_batch: { rpc: "discard_valuation_batch", permission: ["valuations", "create"], label: "Discard valuation", success: "Valuation discarded.",
        fields: [f("batchId", "p_batch", "uuid", "Valuation"), f("reason", "p_reason", "text", "Reason", { max: 500 })] },
    review_valuation_batch: { rpc: "review_valuation_batch", permission: ["valuations", "review"], label: "Review valuation", success: "Valuation reviewed.",
        fields: [f("batchId", "p_batch", "uuid", "Valuation"), opt("note", "p_note", "text", "Note", { max: 500 })] },
    decide_valuation_batch: { rpc: "decide_valuation_batch", permission: ["valuations", "approve"], label: "Decide valuation", success: "Decision recorded.",
        fields: [f("batchId", "p_batch", "uuid", "Valuation"), f("approve", "p_approve", "bool", "Approve"), opt("note", "p_note", "text", "Note (required to reject)", { max: 500 })] },
    supersede_valuation_batch: { rpc: "supersede_valuation_batch", permission: ["valuations", "approve"], label: "Supersede valuation", success: "Valuation superseded.",
        fields: [f("batchId", "p_batch", "uuid", "Valuation"), f("reason", "p_reason", "text", "Reason", { max: 500 })] },
    compute_fund_nav: { rpc: "compute_fund_nav", permission: ["nav", "create"], label: "Compute NAV", success: "NAV computed as a draft. A different person must publish it.",
        fields: [f("fundId", "p_fund", "uuid", "Fund"), f("valuationDate", "p_date", "date", "Valuation date")], fixed: { p_data_status: null } },
    discard_nav_draft: { rpc: "discard_nav_draft", permission: ["nav", "create"], label: "Discard NAV draft", success: "NAV draft discarded.",
        fields: [f("navId", "p_nav", "uuid", "NAV"), f("reason", "p_reason", "text", "Reason", { max: 500 })] },
    publish_fund_nav: { rpc: "publish_fund_nav", permission: ["nav", "publish"], label: "Publish NAV", success: "NAV published.", fields: [f("navId", "p_nav", "uuid", "NAV")] },
    supersede_fund_nav: { rpc: "supersede_fund_nav", permission: ["nav", "publish"], label: "Supersede NAV", success: "NAV superseded.",
        fields: [f("navId", "p_nav", "uuid", "NAV"), f("reason", "p_reason", "text", "Reason", { max: 500 })] },
    // ---- strategies (00028)
    create_strategy: { rpc: "create_strategy", permission: ["strategies", "create"], label: "Draft strategy", success: "Strategy drafted. A different person must publish it.",
        fields: [f("slug", "p_slug", "text", "URL slug", { max: 60, help: "lower-case, hyphens" }), f("name", "p_name", "text", "Name", { max: 120 }), f("summary", "p_summary", "text", "One-line summary", { max: 300 }),
            f("description", "p_description", "text", "Description", { max: 4000, multiline: true }), f("thesis", "p_thesis", "text", "Thesis", { max: 4000, multiline: true }), f("scope", "p_scope", "text", "Geographic scope", { max: 500 }),
            f("assetClasses", "p_asset_classes", "text_list", "Asset classes", { multiline: true, help: "one per line" }), f("principalRisks", "p_principal_risks", "text_list", "Principal risks", { multiline: true, help: "one per line" })] },
    update_strategy: { rpc: "update_strategy", permission: ["strategies", "create"], label: "Save draft", success: "Draft saved.",
        fields: [f("id", "p_id", "uuid", "Strategy"), f("name", "p_name", "text", "Name", { max: 120 }), f("summary", "p_summary", "text", "One-line summary", { max: 300 }),
            f("description", "p_description", "text", "Description", { max: 4000, multiline: true }), f("thesis", "p_thesis", "text", "Thesis", { max: 4000, multiline: true }), f("scope", "p_scope", "text", "Geographic scope", { max: 500 }),
            f("assetClasses", "p_asset_classes", "text_list", "Asset classes", { multiline: true, help: "one per line" }), f("principalRisks", "p_principal_risks", "text_list", "Principal risks", { multiline: true, help: "one per line" })] },
    discard_strategy: { rpc: "discard_strategy", permission: ["strategies", "create"], label: "Discard draft", success: "Draft discarded.",
        fields: [f("id", "p_id", "uuid", "Strategy"), f("reason", "p_reason", "text", "Reason", { max: 500 })] },
    publish_strategy: { rpc: "publish_strategy", permission: ["strategies", "publish"], label: "Publish strategy", success: "Strategy published (internal registry).", fields: [f("id", "p_id", "uuid", "Strategy")] },
    archive_strategy: { rpc: "archive_strategy", permission: ["strategies", "publish"], label: "Archive strategy", success: "Strategy archived.",
        fields: [f("id", "p_id", "uuid", "Strategy"), f("reason", "p_reason", "text", "Reason", { max: 500 })] },
    // ---- compliance workflows (00031)
    create_compliance_item: { rpc: "create_compliance_item", permission: ["compliance", "manage"], label: "Add task", success: "Task added.",
        fields: [f("title", "p_title", "text", "Title", { max: 160 }), f("category", "p_category", "enum", "Category", { options: ["periodic_review", "regulatory_filing", "policy_review", "training", "record_keeping", "other"] }),
            opt("description", "p_description", "text", "What has to be done", { max: 2000, multiline: true }), opt("reference", "p_reference", "text", "Where the duty comes from", { max: 200, help: "optional; as you would cite it, e.g. a policy or rule name" }),
            f("owner", "p_owner", "uuid", "Owner"), f("dueOn", "p_due_on", "date", "Due date"),
            opt("recurrence", "p_recurrence", "enum", "Repeats", { options: ["none", "monthly", "quarterly", "annually"] })] },
    update_compliance_item: { rpc: "update_compliance_item", permission: ["compliance", "manage"], label: "Save task", success: "Task saved.",
        fields: [f("id", "p_id", "uuid", "Task"), f("title", "p_title", "text", "Title", { max: 160 }), opt("description", "p_description", "text", "What has to be done", { max: 2000, multiline: true }),
            opt("reference", "p_reference", "text", "Where the duty comes from", { max: 200 }), f("owner", "p_owner", "uuid", "Owner"), f("dueOn", "p_due_on", "date", "Due date")] },
    submit_compliance_item: { rpc: "submit_compliance_item", permission: ["compliance", "manage"], label: "Submit for sign-off", success: "Submitted. A different person must sign it off.",
        fields: [f("id", "p_id", "uuid", "Task"), f("evidenceNote", "p_evidence_note", "text", "Evidence", { max: 2000, multiline: true, help: "What was done, and where the record is kept." })] },
    return_compliance_item: { rpc: "return_compliance_item", permission: ["compliance", "sign_off"], label: "Return to owner", success: "Returned to the owner.",
        fields: [f("id", "p_id", "uuid", "Task"), f("note", "p_note", "text", "What needs to change", { max: 2000 })] },
    sign_off_compliance_item: { rpc: "sign_off_compliance_item", permission: ["compliance", "sign_off"], label: "Sign off", success: "Signed off.",
        fields: [f("id", "p_id", "uuid", "Task"), opt("note", "p_note", "text", "Note", { max: 2000 })] },
    waive_compliance_item: { rpc: "waive_compliance_item", permission: ["compliance", "sign_off"], label: "Waive", success: "Waived.",
        fields: [f("id", "p_id", "uuid", "Task"), f("reason", "p_reason", "text", "Reason", { max: 2000 })] },
    cancel_compliance_item: { rpc: "cancel_compliance_item", permission: ["compliance", "manage"], label: "Cancel task", success: "Task cancelled.",
        fields: [f("id", "p_id", "uuid", "Task"), f("reason", "p_reason", "text", "Reason", { max: 2000 })] },
    // ---- risk register (00032)
    create_risk: { rpc: "create_risk", permission: ["risk", "manage"], label: "Add risk", success: "Risk added.",
        fields: [f("title", "p_title", "text", "Title", { max: 160 }), f("category", "p_category", "enum", "Category", { options: ["market", "credit", "liquidity", "operational", "compliance", "counterparty", "technology", "reputational", "other"] }),
            opt("description", "p_description", "text", "Description", { max: 2000, multiline: true }), f("owner", "p_owner", "uuid", "Owner"),
            f("likelihood", "p_likelihood", "int", "Likelihood (1 to 5)", { min: 1, max: 5 }), f("impact", "p_impact", "int", "Impact (1 to 5)", { min: 1, max: 5 }), f("nextReview", "p_next_review", "date", "Next review")] },
    update_risk: { rpc: "update_risk", permission: ["risk", "manage"], label: "Save risk", success: "Risk saved.",
        fields: [f("id", "p_id", "uuid", "Risk"), f("title", "p_title", "text", "Title", { max: 160 }), opt("description", "p_description", "text", "Description", { max: 2000, multiline: true }),
            f("owner", "p_owner", "uuid", "Owner"), f("nextReview", "p_next_review", "date", "Next review")] },
    reassess_risk: { rpc: "reassess_risk", permission: ["risk", "manage"], label: "Re-rate", success: "Risk re-rated.",
        fields: [f("id", "p_id", "uuid", "Risk"), f("likelihood", "p_likelihood", "int", "Likelihood (1 to 5)", { min: 1, max: 5 }), f("impact", "p_impact", "int", "Impact (1 to 5)", { min: 1, max: 5 }),
            f("note", "p_note", "text", "Why", { max: 2000, multiline: true, help: "Re-rating an accepted risk withdraws the acceptance." }), f("nextReview", "p_next_review", "date", "Next review")] },
    record_risk_treatment: { rpc: "record_risk_treatment", permission: ["risk", "manage"], label: "Record mitigation plan", success: "Mitigation plan recorded.",
        fields: [f("id", "p_id", "uuid", "Risk"), f("mitigation", "p_mitigation", "text", "Mitigation plan", { max: 2000, multiline: true })] },
    accept_risk: { rpc: "accept_risk", permission: ["risk", "approve"], label: "Accept risk", success: "Risk accepted.",
        fields: [f("id", "p_id", "uuid", "Risk"), f("reason", "p_reason", "text", "Reason", { max: 2000 })] },
    close_risk: { rpc: "close_risk", permission: ["risk", "approve"], label: "Close risk", success: "Risk closed.",
        fields: [f("id", "p_id", "uuid", "Risk"), f("reason", "p_reason", "text", "Reason", { max: 2000 })] },
    // ---- onboarding pipeline (00029)
    set_enquiry_follow_up: { rpc: "set_enquiry_follow_up", permission: ["enquiries", "update"], label: "Save follow-up", success: "Follow-up saved.",
        fields: [f("id", "p_enquiry_id", "uuid", "Enquiry"), opt("owner", "p_owner", "uuid", "Owner"), opt("nextFollowUp", "p_next_follow_up", "date", "Next follow-up")] },
    log_enquiry_contact: { rpc: "log_enquiry_contact", permission: ["enquiries", "update"], label: "Log contact", success: "Contact logged.",
        fields: [f("id", "p_enquiry_id", "uuid", "Enquiry"), f("channel", "p_channel", "enum", "How", { options: ["phone", "email", "whatsapp", "meeting", "other"] }),
            f("summary", "p_summary", "text", "What was discussed", { max: 1500, multiline: true }), opt("nextFollowUp", "p_next_follow_up", "date", "Next follow-up", { help: "Leave blank to clear the current follow-up date." })] },
} as const satisfies Record<string, ActionSpec>;

export type ActionKey = keyof typeof ACTIONS;
export const isActionKey = (k: string): k is ActionKey => Object.prototype.hasOwnProperty.call(ACTIONS, k);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const AMOUNT = /^[0-9]{1,18}(\.[0-9]{1,8})?$/;
const RATE = /^[0-9]{1,10}(\.[0-9]{1,10})?$/;
/** Thrown for malformed input. The route turns it into an HTTP 422. Kept free of server-only imports so client forms can import the specs. */
export class ActionInputError extends Error { constructor(message: string) { super(message); this.name = "ActionInputError"; } }
const bad = (msg: string): never => { throw new ActionInputError(msg); };

function text(v: unknown, fld: Field): string | null {
    if (typeof v !== "string") { if (fld.required) bad(`${fld.label} is required.`); return null; }
    const t = v.trim();
    if (t === "") { if (fld.required) bad(`${fld.label} is required.`); return null; }
    if (fld.max && t.length > fld.max) bad(`${fld.label} is too long (maximum ${fld.max} characters).`);
    return t;
}

function journalLines(v: unknown): unknown[] {
    if (!Array.isArray(v) || v.length < 2 || v.length > 200) bad("A journal needs between 2 and 200 lines.");
    return (v as any[]).map((l, i) => {
        const n = i + 1;
        if (!l || typeof l !== "object") bad(`Line ${n}: invalid.`);
        if (typeof l.accountId !== "string" || !UUID.test(l.accountId)) bad(`Line ${n}: choose an account.`);
        if (l.side !== "debit" && l.side !== "credit") bad(`Line ${n}: choose debit or credit.`);
        if (typeof l.amount !== "string" || !/^[0-9]{1,18}(\.[0-9]{1,6})?$/.test(l.amount)) bad(`Line ${n}: enter the amount as a plain number.`);
        if (typeof l.currency !== "string" || !/^[A-Za-z]{3}$/.test(l.currency)) bad(`Line ${n}: choose a currency.`);
        if (l.fxRateId != null && l.fxRateId !== "" && (typeof l.fxRateId !== "string" || !UUID.test(l.fxRateId))) bad(`Line ${n}: invalid FX rate.`);
        return { account_id: l.accountId, side: l.side, original_amount: l.amount, original_currency: l.currency.toUpperCase(), ...(l.fxRateId ? { fx_rate_id: l.fxRateId } : {}) };
    });
}

function valuationLines(v: unknown): unknown[] {
    if (!Array.isArray(v) || v.length < 1 || v.length > 500) bad("A valuation needs between 1 and 500 priced lines.");
    return (v as any[]).map((l, i) => {
        const n = i + 1;
        if (!l || typeof l !== "object") bad(`Line ${n}: invalid.`);
        if (typeof l.instrumentId !== "string" || !UUID.test(l.instrumentId)) bad(`Line ${n}: choose an instrument.`);
        if (typeof l.unitPrice !== "string" || !/^[0-9]{1,16}(\.[0-9]{1,8})?$/.test(l.unitPrice)) bad(`Line ${n}: enter the price as a plain number (up to 8 decimals).`);
        if (typeof l.priceDate !== "string" || !DATE.test(l.priceDate)) bad(`Line ${n}: enter the price date.`);
        if (typeof l.priceSource !== "string" || l.priceSource.trim().length < 3 || l.priceSource.trim().length > 120) bad(`Line ${n}: state the price source.`);
        if (l.fxRateId != null && l.fxRateId !== "" && (typeof l.fxRateId !== "string" || !UUID.test(l.fxRateId))) bad(`Line ${n}: invalid FX rate.`);
        return { instrument_id: l.instrumentId, unit_price: l.unitPrice, price_date: l.priceDate, price_source: l.priceSource.trim(), ...(l.fxRateId ? { fx_rate_id: l.fxRateId } : {}) };
    });
}

/** Validates the body against the action's declared fields and returns the database function's named arguments. */
/** One item per line (or an array of strings). Shapes only: the database trims, limits and validates again. */
function textList(v: unknown, fld: Field): string[] {
    const items = typeof v === "string" ? v.split(/\r?\n/) : Array.isArray(v) ? v : null;
    if (!items || items.some((x) => typeof x !== "string")) throw new ActionInputError(`${fld.label} must be a list of text lines.`);
    const out = (items as string[]).map((x) => x.trim()).filter(Boolean);
    if (out.length < 1 || out.length > 20) throw new ActionInputError(`${fld.label} needs between 1 and 20 lines.`);
    if (out.some((x) => x.length > 300)) throw new ActionInputError(`Each line of ${fld.label.toLowerCase()} must be 300 characters or fewer.`);
    return out;
}

export function buildArgs(spec: ActionSpec, body: Record<string, unknown>): Record<string, unknown> {
    const args: Record<string, unknown> = {};
    for (const fld of spec.fields) {
        const v = body[fld.name];
        const missing = v === undefined || v === null || v === "";
        if (missing && fld.kind !== "bool") {
            if (fld.required) bad(`${fld.label} is required.`);
            args[fld.param] = null;
            continue;
        }
        switch (fld.kind) {
            case "uuid": if (typeof v !== "string" || !UUID.test(v)) bad(`Choose a valid ${fld.label.toLowerCase()}.`); args[fld.param] = v; break;
            case "text": args[fld.param] = text(v, fld); break;
            case "date": if (typeof v !== "string" || !DATE.test(v)) bad(`${fld.label} must be a date.`); args[fld.param] = v; break;
            case "amount": if (typeof v !== "string" || !AMOUNT.test(v)) bad(`${fld.label} must be a plain number such as 1234.50.`); args[fld.param] = v; break;
            case "rate": if (typeof v !== "string" || !RATE.test(v)) bad(`${fld.label} must be a plain number such as 130.25.`); args[fld.param] = v; break;
            case "bool": if (typeof v !== "boolean") bad(`${fld.label} must be yes or no.`); args[fld.param] = v; break;
            case "int": {
                const n = typeof v === "number" ? v : typeof v === "string" && /^-?\d{1,6}$/.test(v) ? Number(v) : NaN;
                if (!Number.isInteger(n) || (fld.min !== undefined && n < fld.min) || (fld.max !== undefined && n > fld.max)) bad(`${fld.label} must be a whole number between ${fld.min ?? 0} and ${fld.max}.`);
                args[fld.param] = n; break;
            }
            case "enum": if (typeof v !== "string" || !fld.options!.includes(v)) bad(`Choose a valid ${fld.label.toLowerCase()}.`); args[fld.param] = v; break;
            case "text_list": args[fld.param] = textList(v, fld); break;
            case "journal_lines": args[fld.param] = journalLines(v); break;
            case "valuation_lines": args[fld.param] = valuationLines(v); break;
        }
    }
    for (const k of Object.keys(spec.fixed || {})) args[k] = null;
    return args;
}
