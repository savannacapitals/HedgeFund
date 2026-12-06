import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionButton from "@/components/investments/admin/fa/ActionButton";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import FundPicker, { SimulatedNote } from "@/components/investments/admin/fa/FundPicker";
import Table from "@/components/investments/admin/fa/Table";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { investorNames, listCalls, listCommitments, listFunds, listReceipts, listRegister, listSubscriptions, pageAccess, pickFund } from "@/lib/investments/services/reportService";
import { fmtDecimal, short } from "@/lib/investments/format";

export const dynamic = "force-dynamic";
const tone = (s: string) => (["approved", "confirmed", "issued", "active"].includes(s) ? "good" : ["rejected", "cancelled", "void"].includes(s) ? "bad" : "warn") as "good" | "bad" | "warn";

export default async function CapitalPage({ searchParams }: { searchParams: Promise<{ fund?: string }> }) {
    const p = await pageAccess("commitments");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="capital records" />;
    const sp = await searchParams;
    const funds = await listFunds();
    const fund = pickFund(funds.data, sp.fund);
    if (!fund) return <p className="text-xs text-terminal-muted">No fund exists yet.</p>;
    const [commitments, calls, receipts, subs, register, names] = await Promise.all([listCommitments(fund.id), listCalls(fund.id), listReceipts(fund.id), listSubscriptions(fund.id), listRegister(fund.id), investorNames()]);
    const who = (id: string) => names[id] || short(id);
    const A = (r: any) => `${fmtDecimal(r.amount, 2)} ${r.currency}`;
    const investorOpts = Object.entries(names).map(([value, label]) => ({ value, label }));
    const c = (res: string, act: string) => can(p.access, res as any, act);
    const notSelf = (by: string) => by !== p.userId;
    const decide = (action: any, r: any, by: string, resource: string) => c(resource, "approve") && notSelf(by) && r.status === "pending_approval" ? (
        <span className="flex gap-2"><ActionButton action={action} body={{ id: r.id, approve: true }} label="Approve" tone="primary" />
            <ActionButton action={action} body={{ id: r.id, approve: false }} label="Reject" tone="danger" prompt={{ field: "note", question: "Reason for rejecting:", required: true }} /></span>) : null;
    return (
        <div className="space-y-6">
            <FundPicker funds={funds.data} current={fund.id} base="/admin/investments/capital" />
            <SimulatedNote />
            <Section title="Commitments">
                <Table keyOf={(r) => r.id} rows={commitments.data} empty="No commitments."
                    cols={[{ h: "Investor", render: (r) => who(r.investor_profile_id) }, { h: "Amount", align: "right", render: A }, { h: "Status", render: (r) => <Pill tone={tone(r.status)}>{r.status}</Pill> }, { h: "Data", render: (r) => r.data_status }, { h: "By", render: (r) => short(r.created_by) }, { h: "", render: (r) => decide("decide_investor_commitment", r, r.created_by, "commitments") }]} />
                {c("commitments", "create") && investorOpts.length > 0 && <div className="mt-4"><ActionForm action="create_investor_commitment" hidden={{ fundId: fund.id }} selects={{ investorId: investorOpts }} /></div>}
            </Section>
            <Section title="Capital calls">
                <Table keyOf={(r) => r.id} rows={calls.data} empty="No calls."
                    cols={[{ h: "Commitment", render: (r) => short(r.commitment_id) }, { h: "Amount", align: "right", render: A }, { h: "Due", render: (r) => r.due_date }, { h: "Status", render: (r) => <Pill tone={tone(r.status)}>{r.status}</Pill> }, { h: "", render: (r) => decide("decide_capital_call", r, r.created_by, "capital_calls") }]} />
                {c("capital_calls", "create") && commitments.data.some((x) => x.status === "approved") && <div className="mt-4"><ActionForm action="create_capital_call" selects={{ commitmentId: commitments.data.filter((x) => x.status === "approved").map((x) => ({ value: x.id, label: `${who(x.investor_profile_id)} · ${A(x)}` })) }} /></div>}
            </Section>
            <Section title="Receipts">
                <Table keyOf={(r) => r.id} rows={receipts.data} empty="No receipts."
                    cols={[{ h: "Investor", render: (r) => who(r.investor_profile_id) }, { h: "Amount", align: "right", render: A }, { h: "Received", render: (r) => r.received_date }, { h: "Reference", render: (r) => r.bank_reference || "—" }, { h: "Status", render: (r) => <Pill tone={tone(r.status)}>{r.status}</Pill> },
                        { h: "", render: (r) => c("capital_receipts", "confirm") && notSelf(r.recorded_by) && r.status === "recorded" ? <ActionButton action="confirm_capital_receipt" body={{ id: r.id }} label="Confirm receipt" tone="primary" confirm="Confirm that this money is in the bank?" /> : null }]} />
                {c("capital_receipts", "record") && investorOpts.length > 0 && <div className="mt-4"><ActionForm action="record_capital_receipt" hidden={{ fundId: fund.id }} selects={{ investorId: investorOpts, callId: calls.data.map((x) => ({ value: x.id, label: `${A(x)} due ${x.due_date}` })) }} /></div>}
            </Section>
            <Section title="Subscription requests">
                <Table keyOf={(r) => r.id} rows={subs.data} empty="No subscription requests."
                    cols={[{ h: "Investor", render: (r) => who(r.investor_profile_id) }, { h: "Amount", align: "right", render: A }, { h: "Unit price", align: "right", render: (r) => fmtDecimal(r.proposed_unit_price, 6) }, { h: "Basis", render: (r) => r.pricing_basis }, { h: "Status", render: (r) => <Pill tone={tone(r.status)}>{r.status}</Pill> },
                        { h: "", render: (r) => decide("decide_subscription_request", r, r.created_by, "subscriptions") || (r.status === "approved" && c("subscriptions", "issue") ? <ActionButton action="issue_units" body={{ requestId: r.id }} label="Issue units" tone="primary" confirm="Issue units? This writes to the append-only unit register." /> : null) }]} />
                {c("subscriptions", "create") && receipts.data.some((x) => x.status === "confirmed") && <div className="mt-4"><ActionForm action="create_subscription_request" selects={{ receiptId: receipts.data.filter((x) => x.status === "confirmed").map((x) => ({ value: x.id, label: `${who(x.investor_profile_id)} · ${A(x)}` })) }} /></div>}
                <p className="mt-2 text-[11px] text-terminal-muted">Units are calculated by the database from the amount and the approved unit price. The app never computes them.</p>
            </Section>
            <Section title="Unit register (append-only)">
                <Table keyOf={(r) => String(r.id)} rows={register.data} empty="No units issued."
                    cols={[{ h: "Investor", render: (r) => who(r.investor_profile_id) }, { h: "Units", align: "right", render: (r) => fmtDecimal(r.units, 6) }, { h: "Unit price", align: "right", render: (r) => fmtDecimal(r.unit_price, 6) }, { h: "Amount", align: "right", render: A }, { h: "Data", render: (r) => r.data_status }]} />
            </Section>
        </div>
    );
}
