import Link from "next/link";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionButton from "@/components/investments/admin/fa/ActionButton";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import FundPicker, { SimulatedNote } from "@/components/investments/admin/fa/FundPicker";
import Table from "@/components/investments/admin/fa/Table";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { listAccounts, listCurrencies, listFunds, listFxRates, listJournals, listPeriods, pageAccess, pickFund, todayUtc, trialBalance } from "@/lib/investments/services/reportService";
import { fmtDecimal, short } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

export default async function AccountingPage({ searchParams }: { searchParams: Promise<{ fund?: string }> }) {
    const p = await pageAccess("journals");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="the ledger" />;
    const sp = await searchParams;
    const funds = await listFunds();
    const fund = pickFund(funds.data, sp.fund);
    if (!fund) return <p className="text-xs text-terminal-muted">No fund exists yet. Create one under Funds &amp; FX.</p>;
    const [periods, accounts, journals, currencies, rates, tb] = await Promise.all([listPeriods(fund.id), listAccounts(fund.id), listJournals(fund.id), listCurrencies(), listFxRates(), trialBalance(fund.id, todayUtc())]);
    const openPeriods = periods.data.filter((x) => x.status === "open");
    return (
        <div className="space-y-6">
            <FundPicker funds={funds.data} current={fund.id} base="/admin/investments/accounting" />
            <SimulatedNote />
            <Section title="Accounting periods">
                <Table keyOf={(r) => r.id} rows={periods.data} empty="No periods."
                    cols={[{ h: "Name", render: (r) => r.name }, { h: "From", render: (r) => r.start_date }, { h: "To", render: (r) => r.end_date }, { h: "Status", render: (r) => <Pill tone={r.status === "open" ? "good" : "neutral"}>{r.status}</Pill> },
                        { h: "", render: (r) => r.status === "open" && can(p.access, "accounting_periods" as any, "manage") ? <ActionButton action="close_accounting_period" body={{ periodId: r.id }} label="Close" confirm="Close this period? Nothing more can be posted into it." /> : null }]} />
                {can(p.access, "accounting_periods" as any, "manage") && <div className="mt-4"><ActionForm action="create_accounting_period" hidden={{ fundId: fund.id }} /></div>}
            </Section>
            <Section title="Chart of accounts">
                <Table keyOf={(r) => r.id} rows={accounts.data} empty="No accounts."
                    cols={[{ h: "Code", render: (r) => r.code }, { h: "Name", render: (r) => r.name }, { h: "Type", render: (r) => r.account_type }, { h: "Active", render: (r) => (r.is_active ? "yes" : "no") }, { h: "Excluded from NAV", render: (r) => (r.excluded_from_nav ? "yes" : "no") },
                        { h: "", render: (r) => can(p.access, "chart_of_accounts" as any, "manage") ? <span className="flex gap-2"><ActionButton action="set_account_active" body={{ accountId: r.id, active: !r.is_active }} label={r.is_active ? "Deactivate" : "Activate"} />
                            <ActionButton action="set_account_nav_exclusion" body={{ accountId: r.id, excluded: !r.excluded_from_nav }} label={r.excluded_from_nav ? "Include in NAV" : "Exclude from NAV"} prompt={{ field: "reason", question: "Reason for the change:", required: true }} /></span> : null }]} />
                {can(p.access, "chart_of_accounts" as any, "manage") && <div className="mt-4"><ActionForm action="create_account" hidden={{ fundId: fund.id }} /></div>}
            </Section>
            <Section title="Journals">
                <Table keyOf={(r) => r.id} rows={journals.data} empty="No journals."
                    cols={[{ h: "Reference", render: (r) => <Link className="text-terminal-gold" href={`/admin/investments/accounting/journals/${r.id}`}>{r.transaction_reference}</Link> }, { h: "Date", render: (r) => r.posting_date }, { h: "Status", render: (r) => <Pill tone={r.status === "posted" ? "good" : "warn"}>{r.status}</Pill> }, { h: "Data", render: (r) => r.data_status }, { h: "Description", render: (r) => r.description || "—" }, { h: "By", render: (r) => short(r.created_by) }]} />
                {can(p.access, "journals" as any, "create") && openPeriods.length > 0 && (
                    <details className="mt-4"><summary className="cursor-pointer text-xs text-terminal-gold">New journal draft</summary>
                        <div className="mt-3"><ActionForm action="create_journal_draft" hidden={{ fundId: fund.id }} selects={{ periodId: openPeriods.map((x) => ({ value: x.id, label: x.name })) }}
                            context={{ accounts: accounts.data.filter((a) => a.is_active).map((a) => ({ value: a.id, label: `${a.code} ${a.name}` })), currencies: currencies.data.map((c) => c.code), fxRates: rates.data.filter((r) => r.approval_status === "approved").map((r) => ({ value: r.id, label: `${r.base_currency}/${r.quote_currency} ${fmtDecimal(r.rate)} @ ${r.effective_date}` })) }} /></div>
                    </details>)}
            </Section>
            <Section title={`Trial balance as of ${todayUtc()}`}>
                <Table keyOf={(r) => String(r.account_id)} rows={tb.data} empty={tb.error ? "Trial balance unavailable." : "No accounts."}
                    cols={[{ h: "Account", render: (r) => `${r.code} ${r.name}` }, { h: "Type", render: (r) => r.account_type }, { h: "Debit", align: "right", render: (r) => fmtDecimal(String(r.debit_total), 2) }, { h: "Credit", align: "right", render: (r) => fmtDecimal(String(r.credit_total), 2) }, { h: "Balance", align: "right", render: (r) => fmtDecimal(String(r.balance), 2) }]} />
                <p className="mt-2 text-[11px] text-terminal-muted">Includes both simulated and operational entries while the fund is proposed. Figures from this report are rounded for display.</p>
            </Section>
        </div>
    );
}
