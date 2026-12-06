import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionButton from "@/components/investments/admin/fa/ActionButton";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import FundPicker, { SimulatedNote } from "@/components/investments/admin/fa/FundPicker";
import Table from "@/components/investments/admin/fa/Table";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { listFunds, listHoldings, listInstruments, pageAccess, pickFund } from "@/lib/investments/services/reportService";
import { fmtDecimal, short } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

export default async function PortfolioPage({ searchParams }: { searchParams: Promise<{ fund?: string }> }) {
    const p = await pageAccess("portfolio");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="the portfolio" />;
    const sp = await searchParams;
    const funds = await listFunds();
    const fund = pickFund(funds.data, sp.fund);
    if (!fund) return <p className="text-xs text-terminal-muted">No fund exists yet.</p>;
    const [instruments, holdings] = await Promise.all([listInstruments(fund.id), listHoldings(fund.id)]);
    const iname = (id: string) => instruments.data.find((i) => i.id === id)?.name || short(id);
    const c = (act: string) => can(p.access, "portfolio" as any, act);
    return (
        <div className="space-y-6">
            <FundPicker funds={funds.data} current={fund.id} base="/admin/investments/portfolio" />
            <SimulatedNote />
            <Section title="Instruments">
                <Table keyOf={(r) => r.id} rows={instruments.data} empty="No instruments."
                    cols={[{ h: "Name", render: (r) => r.name }, { h: "Type", render: (r) => r.instrument_type }, { h: "Currency", render: (r) => r.currency }, { h: "Identifier", render: (r) => r.identifier || "—" }, { h: "Active", render: (r) => (r.is_active ? "yes" : "no") },
                        { h: "", render: (r) => c("manage") ? <ActionButton action="set_portfolio_instrument_active" body={{ id: r.id, active: !r.is_active }} label={r.is_active ? "Deactivate" : "Activate"} /> : null }]} />
                {c("manage") && <div className="mt-4"><ActionForm action="create_portfolio_instrument" hidden={{ fundId: fund.id }} /></div>}
            </Section>
            <Section title="Holdings (quantities)">
                <Table keyOf={(r) => r.id} rows={holdings.data} empty="No holdings recorded."
                    cols={[{ h: "Instrument", render: (r) => iname(r.instrument_id) }, { h: "As of", render: (r) => r.as_of_date }, { h: "Quantity", align: "right", render: (r) => fmtDecimal(r.quantity, 6) }, { h: "Status", render: (r) => <Pill tone={r.status === "approved" ? "good" : r.status === "rejected" ? "bad" : "warn"}>{r.status}</Pill> }, { h: "Data", render: (r) => r.data_status }, { h: "Note", render: (r) => r.note || "—" }, { h: "By", render: (r) => short(r.created_by) },
                        { h: "", render: (r) => r.status === "pending_approval" && c("approve") && r.created_by !== p.userId ? <span className="flex gap-2"><ActionButton action="decide_portfolio_holding" body={{ id: r.id, approve: true }} label="Approve" tone="primary" /><ActionButton action="decide_portfolio_holding" body={{ id: r.id, approve: false }} label="Reject" tone="danger" prompt={{ field: "note", question: "Reason for rejecting:", required: true }} /></span> : null }]} />
                {c("record") && instruments.data.length > 0 && <div className="mt-4"><ActionForm action="record_portfolio_holding" selects={{ instrumentId: instruments.data.filter((i) => i.is_active).map((i) => ({ value: i.id, label: i.name })) }} /></div>}
                <p className="mt-2 text-[11px] text-terminal-muted">Holdings are quantities only. Values come from approved valuation batches.</p>
            </Section>
        </div>
    );
}
