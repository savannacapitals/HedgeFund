import Link from "next/link";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionButton from "@/components/investments/admin/fa/ActionButton";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import Table from "@/components/investments/admin/fa/Table";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { getBatch, listFxRates, listInstruments, pageAccess } from "@/lib/investments/services/reportService";
import { fmtDecimal, short } from "@/lib/investments/format";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const p = await pageAccess("valuations");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="valuations" />;
    if (!UUID.test(id)) return notFound();
    const { batch, lines } = await getBatch(id);
    if (!batch) return notFound();
    const [instruments, rates] = await Promise.all([listInstruments(batch.fund_id), listFxRates()]);
    const iname = (i: string) => instruments.data.find((x) => x.id === i)?.name || short(i);
    const involved = [batch.created_by, batch.last_edited_by].includes(p.userId);
    const c = (act: string) => can(p.access, "valuations" as any, act);
    return (
        <div className="space-y-6">
            <Link href={`/admin/investments/valuation?fund=${batch.fund_id}`} className="text-xs text-terminal-gold">← Valuation &amp; NAV</Link>
            <Section title={`Valuation ${batch.valuation_date}`}>
                <dl className="grid gap-1 text-xs sm:grid-cols-2">
                    <div>Status: <Pill tone={batch.status === "approved" ? "good" : "warn"}>{batch.status}</Pill></div><div>Data: {batch.data_status}</div>
                    <div>Prepared by: {short(batch.created_by)}</div><div>Reviewed by: {batch.reviewed_by ? short(batch.reviewed_by) : "—"}</div>
                    <div>Approved by: {batch.approved_by ? short(batch.approved_by) : "—"}</div><div>Currency: {batch.functional_currency}</div>
                    <div className="sm:col-span-2">Method: {batch.method}</div>
                    {batch.decision_note && <div className="sm:col-span-2">Decision note: {batch.decision_note}</div>}
                </dl>
                <div className="mt-4"><Table keyOf={(r) => r.instrument_id} rows={lines} empty="No lines."
                    cols={[{ h: "Instrument", render: (r) => iname(r.instrument_id) }, { h: "Quantity", align: "right", render: (r) => fmtDecimal(r.quantity, 6) }, { h: "Unit price", align: "right", render: (r) => `${fmtDecimal(r.unit_price, 6)} ${r.price_currency}` }, { h: "Price date", render: (r) => r.price_date }, { h: "Source", render: (r) => r.price_source }, { h: "FX", render: (r) => (r.fx_rate ? fmtDecimal(r.fx_rate, 8) : "—") }, { h: "Value", align: "right", render: (r) => fmtDecimal(r.value_functional, 2) }]} /></div>
                <div className="mt-4 flex flex-wrap gap-3">
                    {batch.status === "draft" && c("review") && (involved ? <span className="text-[11px] text-terminal-muted">Review needs someone who did not prepare or edit this batch.</span> : <ActionButton action="review_valuation_batch" body={{ batchId: batch.id }} label="Mark reviewed" tone="primary" />)}
                    {batch.status === "reviewed" && c("approve") && (involved || batch.reviewed_by === p.userId ? <span className="text-[11px] text-terminal-muted">Approval needs a third person.</span> : <>
                        <ActionButton action="decide_valuation_batch" body={{ batchId: batch.id, approve: true }} label="Approve" tone="primary" />
                        <ActionButton action="decide_valuation_batch" body={{ batchId: batch.id, approve: false }} label="Reject" tone="danger" prompt={{ field: "note", question: "Reason for rejecting:", required: true }} /></>)}
                    {batch.status === "draft" && c("create") && <ActionButton action="discard_valuation_batch" body={{ batchId: batch.id }} label="Discard" tone="danger" prompt={{ field: "reason", question: "Reason for discarding:", required: true }} />}
                    {batch.status === "approved" && c("approve") && <ActionButton action="supersede_valuation_batch" body={{ batchId: batch.id }} label="Supersede" prompt={{ field: "reason", question: "Reason for superseding:", required: true }} />}
                </div>
            </Section>
            {batch.status === "draft" && c("create") && (
                <Section title="Replace draft lines">
                    <ActionForm action="replace_valuation_lines" hidden={{ batchId: batch.id }} context={{ instruments: instruments.data.filter((i) => i.is_active).map((i) => ({ value: i.id, label: i.name })), fxRates: rates.data.filter((r) => r.approval_status === "approved").map((r) => ({ value: r.id, label: `${r.base_currency}/${r.quote_currency} ${fmtDecimal(r.rate)} @ ${r.effective_date}` })) }} />
                </Section>
            )}
        </div>
    );
}
