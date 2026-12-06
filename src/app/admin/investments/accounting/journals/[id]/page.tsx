import Link from "next/link";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionButton from "@/components/investments/admin/fa/ActionButton";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import Table from "@/components/investments/admin/fa/Table";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { getJournal, listAccounts, listCurrencies, listFxRates, pageAccess, todayUtc } from "@/lib/investments/services/reportService";
import { fmtDateTime, fmtDecimal, short } from "@/lib/investments/format";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function JournalPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const p = await pageAccess("journals");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="journals" />;
    if (!UUID.test(id)) return notFound();
    const { entry, lines } = await getJournal(id);
    if (!entry) return notFound();
    const [accounts, currencies, rates] = await Promise.all([listAccounts(entry.fund_id), listCurrencies(), listFxRates()]);
    const name = (aid: string) => { const a = accounts.data.find((x) => x.id === aid); return a ? `${a.code} ${a.name}` : short(aid); };
    const draft = entry.status === "draft";
    const sameMaker = entry.created_by === p.userId || entry.last_edited_by === p.userId;
    return (
        <div className="space-y-6">
            <Link href={`/admin/investments/accounting?fund=${entry.fund_id}`} className="text-xs text-terminal-gold">← Accounting</Link>
            <Section title={`Journal ${entry.transaction_reference}`}>
                <dl className="grid gap-1 text-xs sm:grid-cols-2">
                    <div>Status: <Pill tone={entry.status === "posted" ? "good" : "warn"}>{entry.status}</Pill></div><div>Data: {entry.data_status}</div>
                    <div>Posting date: {entry.posting_date}</div><div>Currency: {entry.functional_currency}</div>
                    <div>Created by: {short(entry.created_by)}</div><div>Posted by: {entry.approved_by ? short(entry.approved_by) : "—"}</div>
                    <div className="sm:col-span-2">Description: {entry.description || "—"}</div>
                    {entry.posted_at && <div>Posted: {fmtDateTime(entry.posted_at)}</div>}
                </dl>
                <div className="mt-4">
                    <Table keyOf={(r) => String(r.line_no)} rows={lines} cols={[{ h: "#", render: (r) => r.line_no }, { h: "Account", render: (r) => name(r.account_id) }, { h: "Original", render: (r) => `${fmtDecimal(r.original_amount, 2)} ${r.original_currency}` }, { h: "FX", render: (r) => (r.fx_rate ? fmtDecimal(r.fx_rate, 8) : "—") }, { h: "Debit", align: "right", render: (r) => fmtDecimal(r.debit, 2) }, { h: "Credit", align: "right", render: (r) => fmtDecimal(r.credit, 2) }]} />
                </div>
                <div className="mt-4 flex flex-wrap gap-3">
                    {draft && can(p.access, "journals" as any, "post") && (sameMaker
                        ? <span className="text-[11px] text-terminal-muted">Posting needs a different person from the one who prepared it.</span>
                        : <ActionButton action="post_journal_entry" body={{ entryId: entry.id }} label="Post journal" tone="primary" confirm="Post this journal? Posted journals cannot be edited." />)}
                    {draft && can(p.access, "journals" as any, "create") && <ActionButton action="discard_journal_draft" body={{ entryId: entry.id }} label="Discard draft" tone="danger" prompt={{ field: "reason", question: "Reason for discarding:", required: true }} />}
                    {entry.status === "posted" && !entry.reversal_of && can(p.access, "journals" as any, "create") && <ActionButton action="create_reversal_draft" body={{ entryId: entry.id, postingDate: todayUtc() }} label="Create reversal draft" prompt={{ field: "reason", question: "Reason for reversal:", required: true }} />}
                </div>
            </Section>
            {draft && can(p.access, "journals" as any, "create") && (
                <Section title="Replace draft lines">
                    <ActionForm action="replace_journal_draft_lines" hidden={{ entryId: entry.id }}
                        context={{ accounts: accounts.data.filter((a) => a.is_active).map((a) => ({ value: a.id, label: `${a.code} ${a.name}` })), currencies: currencies.data.map((c) => c.code), fxRates: rates.data.filter((r) => r.approval_status === "approved").map((r) => ({ value: r.id, label: `${r.base_currency}/${r.quote_currency} ${fmtDecimal(r.rate)} @ ${r.effective_date}` })) }} />
                </Section>
            )}
        </div>
    );
}
