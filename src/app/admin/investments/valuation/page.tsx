import Link from "next/link";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionButton from "@/components/investments/admin/fa/ActionButton";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import FundPicker, { SimulatedNote } from "@/components/investments/admin/fa/FundPicker";
import Table from "@/components/investments/admin/fa/Table";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { listFunds, listFxRates, listInstruments, listBatches, listNav, pageAccess, pickFund } from "@/lib/investments/services/reportService";
import { fmtDecimal, short } from "@/lib/investments/format";

export const dynamic = "force-dynamic";
const tone = (s: string) => (["approved", "published"].includes(s) ? "good" : ["rejected", "discarded", "superseded"].includes(s) ? "bad" : "warn") as "good" | "bad" | "warn";

export default async function ValuationPage({ searchParams }: { searchParams: Promise<{ fund?: string }> }) {
    const p = await pageAccess("valuations");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="valuations" />;
    const sp = await searchParams;
    const funds = await listFunds();
    const fund = pickFund(funds.data, sp.fund);
    if (!fund) return <p className="text-xs text-terminal-muted">No fund exists yet.</p>;
    const seeNav = can(p.access, "nav" as any, "read");
    const [batches, navs, instruments, rates] = await Promise.all([listBatches(fund.id), seeNav ? listNav(fund.id) : Promise.resolve({ data: [] as any[], error: false }), listInstruments(fund.id), listFxRates()]);
    const c = (res: string, act: string) => can(p.access, res as any, act);
    return (
        <div className="space-y-6">
            <FundPicker funds={funds.data} current={fund.id} base="/admin/investments/valuation" />
            <SimulatedNote />
            <Section title="Valuation batches">
                <p className="mb-3 text-[11px] text-terminal-muted">Three different people: one prepares, one reviews, one approves. The database enforces it.</p>
                <Table keyOf={(r) => r.id} rows={batches.data} empty="No valuation batches."
                    cols={[{ h: "Date", render: (r) => <Link className="text-terminal-gold" href={`/admin/investments/valuation/batches/${r.id}`}>{r.valuation_date}</Link> }, { h: "Method", render: (r) => r.method }, { h: "Status", render: (r) => <Pill tone={tone(r.status)}>{r.status}</Pill> }, { h: "Data", render: (r) => r.data_status }, { h: "Prepared", render: (r) => short(r.created_by) }, { h: "Reviewed", render: (r) => (r.reviewed_by ? short(r.reviewed_by) : "—") }, { h: "Approved", render: (r) => (r.approved_by ? short(r.approved_by) : "—") }]} />
                {c("valuations", "create") && instruments.data.length > 0 && (
                    <details className="mt-4"><summary className="cursor-pointer text-xs text-terminal-gold">New valuation batch</summary>
                        <div className="mt-3"><ActionForm action="create_valuation_batch" hidden={{ fundId: fund.id }}
                            context={{ instruments: instruments.data.filter((i) => i.is_active).map((i) => ({ value: i.id, label: i.name })), fxRates: rates.data.filter((r) => r.approval_status === "approved").map((r) => ({ value: r.id, label: `${r.base_currency}/${r.quote_currency} ${fmtDecimal(r.rate)} @ ${r.effective_date}` })) }} /></div>
                    </details>)}
            </Section>
            {seeNav && (
                <Section title="Net asset value">
                    <Table keyOf={(r) => r.id} rows={navs.data} empty="No NAV computed."
                        cols={[{ h: "Date", render: (r) => r.valuation_date }, { h: "Ledger assets", align: "right", render: (r) => fmtDecimal(r.ledger_assets, 2) }, { h: "Excluded", align: "right", render: (r) => fmtDecimal(r.excluded_assets, 2) }, { h: "Investments", align: "right", render: (r) => fmtDecimal(r.investments_value, 2) }, { h: "Liabilities", align: "right", render: (r) => fmtDecimal(r.total_liabilities, 2) }, { h: "NAV", align: "right", render: (r) => `${fmtDecimal(r.nav, 2)} ${r.functional_currency}` }, { h: "Units", align: "right", render: (r) => fmtDecimal(r.units_outstanding, 6) }, { h: "NAV / unit", align: "right", render: (r) => (r.nav_per_unit ? fmtDecimal(r.nav_per_unit, 6) : "—") }, { h: "Status", render: (r) => <Pill tone={tone(r.status)}>{r.status}</Pill> }, { h: "Data", render: (r) => r.data_status },
                            { h: "", render: (r) => r.status === "draft" ? (
                                <span className="flex flex-wrap gap-2">
                                    {c("nav", "publish") && r.created_by !== p.userId && <ActionButton action="publish_fund_nav" body={{ navId: r.id }} label="Publish" tone="primary" confirm="Publish this NAV? The record becomes frozen." />}
                                    {c("nav", "create") && <ActionButton action="discard_nav_draft" body={{ navId: r.id }} label="Discard" tone="danger" prompt={{ field: "reason", question: "Reason for discarding:", required: true }} />}
                                </span>) : r.status === "published" && c("nav", "publish") ? <ActionButton action="supersede_fund_nav" body={{ navId: r.id }} label="Supersede" prompt={{ field: "reason", question: "Reason for superseding:", required: true }} /> : null }]} />
                    {c("nav", "create") && <div className="mt-4"><ActionForm action="compute_fund_nav" hidden={{ fundId: fund.id }} submitLabel="Compute NAV draft" /></div>}
                    <p className="mt-2 text-[11px] text-terminal-muted">Computed by the database from the approved valuation and the posted ledger. Published NAV records are frozen; a correction is a new record that supersedes the old one. Investors only ever see operational NAV.</p>
                </Section>
            )}
        </div>
    );
}
