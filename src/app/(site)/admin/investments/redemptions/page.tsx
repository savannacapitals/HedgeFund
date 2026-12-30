import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import FundPicker, { SimulatedNote } from "@/components/investments/admin/fa/FundPicker";
import Table from "@/components/investments/admin/fa/Table";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { investorNames, listDealingDates, listFunds, listRedemptionRequests, listRedemptionTerms, pageAccess, pickFund } from "@/lib/investments/services/reportService";
import { fmtDecimal, short } from "@/lib/investments/format";

export const dynamic = "force-dynamic";
const tone = (s: string) => (s === "paid" || s === "approved" || s === "scheduled" ? "good" : s === "rejected" || s === "cancelled" || s === "deferred" ? "bad" : "warn") as "good" | "bad" | "warn";
const LABEL: Record<string, string> = { pending_review: "Awaiting review", recommended: "Awaiting approval", approved: "Approved, awaiting payment", rejected: "Rejected", deferred: "Deferred", cancelled: "Cancelled", paid: "Paid", scheduled: "Open", };

export default async function RedemptionsPage({ searchParams }: { searchParams: Promise<{ fund?: string }> }) {
    const p = await pageAccess("redemptions");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="redemptions" />;
    const sp = await searchParams;
    const funds = await listFunds();
    const fund = pickFund(funds.data, sp.fund);
    if (!fund) return <p className="text-xs text-terminal-muted">No fund exists yet.</p>;
    const [terms, dates, reqs, names] = await Promise.all([listRedemptionTerms(fund.id), listDealingDates(fund.id), listRedemptionRequests(fund.id), investorNames()]);
    const t = terms.data[0] || null;
    const c = (res: string, act: string) => can(p.access, res as any, act);
    const who = (id: string) => names[id] || short(id);
    const dateOf = new Map<string, any>(dates.data.map((d) => [d.id, d]));
    const label = (r: any) => `${who(r.investor_profile_id)} · ${fmtDecimal(r.units_requested, 6)} units · ${dateOf.get(r.dealing_date_id)?.dealing_date ?? ""}`;
    const pick = (status: string, mine?: (r: any) => boolean) => reqs.data.filter((r) => r.status === status && (!mine || mine(r))).map((r) => ({ value: r.id, label: label(r) }));
    const toReview = c("redemptions", "review") ? pick("pending_review") : [];
    const toDecide = c("redemptions", "approve") ? pick("recommended", (r) => r.reviewed_by !== p.userId) : [];
    const toPay = c("redemptions", "pay") ? pick("approved", (r) => r.approved_by !== p.userId) : [];
    const openDates = dates.data.filter((d) => d.status === "scheduled").map((d) => ({ value: d.id, label: `${d.dealing_date} (notice by ${d.notice_deadline})` }));
    return (
        <div className="space-y-6">
            <FundPicker funds={funds.data} current={fund.id} base="/admin/investments/redemptions" />
            <SimulatedNote />
            <p className="text-xs text-terminal-muted">The fund is closed-ended. Investors can only ask to redeem units that have passed the holding period, for a dealing date you schedule, before its notice deadline. A request is not a right to be paid: one person reviews (and may reduce, defer or reject), a different person approves, and a third records the payment once the administrator has paid. Recording a payment does not move money, and does not yet reduce the investor&apos;s units: that comes with the fee basis for exits.</p>

            <Section title="Redemption terms">
                {t ? (
                    <p className="text-sm text-terminal-text">Holding period <strong>{t.lockup_months} months</strong> from each issue of units. Notice <strong>{t.notice_days} days</strong> before a dealing date.</p>
                ) : (
                    <p className="text-sm text-terminal-muted">No terms are set, so investors cannot request redemptions from this fund. Set them from the fund documents.</p>
                )}
                {c("redemptions", "manage") && <div className="mt-4"><ActionForm action="set_redemption_terms" hidden={{ fundId: fund.id }} defaults={t ? { lockupMonths: String(t.lockup_months), noticeDays: String(t.notice_days) } : {}} /></div>}
            </Section>

            <Section title="Dealing dates">
                <Table keyOf={(r) => r.id} rows={dates.data} empty="No dealing dates yet."
                    cols={[{ h: "Dealing date", render: (r) => r.dealing_date }, { h: "Requests close", render: (r) => r.notice_deadline }, { h: "Status", render: (r) => <Pill tone={tone(r.status)}>{LABEL[r.status] || r.status}</Pill> },
                        { h: "Requests", align: "right", render: (r) => reqs.data.filter((q) => q.dealing_date_id === r.id && ["pending_review", "recommended", "approved", "paid"].includes(q.status)).length }]} />
                {c("redemptions", "manage") && t && <div className="mt-4"><ActionForm action="schedule_dealing_date" hidden={{ fundId: fund.id }} /></div>}
                {c("redemptions", "manage") && openDates.length > 0 && <div className="mt-4"><ActionForm action="cancel_dealing_date" selects={{ id: openDates }} confirm="Cancel this dealing date?" /></div>}
            </Section>

            <Section title="Requests">
                <Table keyOf={(r) => r.id} rows={reqs.data} empty="No requests yet."
                    cols={[{ h: "Investor", render: (r) => who(r.investor_profile_id) }, { h: "Dealing date", render: (r) => dateOf.get(r.dealing_date_id)?.dealing_date ?? "" },
                        { h: "Units asked", align: "right", render: (r) => fmtDecimal(r.units_requested, 6) }, { h: "Units approved", align: "right", render: (r) => (r.units_approved ? fmtDecimal(r.units_approved, 6) : "") },
                        { h: "Status", render: (r) => <Pill tone={tone(r.status)}>{LABEL[r.status] || r.status}</Pill> },
                        { h: "Paid", render: (r) => (r.status === "paid" ? `${r.paid_currency} ${fmtDecimal(r.paid_amount, 2)} on ${r.paid_on} · ${r.payment_reference}` : "") },
                        { h: "Investor note", render: (r) => r.investor_note || "" }]} />
            </Section>

            {toReview.length > 0 && <Section title="Review a request"><ActionForm action="review_redemption_request" selects={{ id: toReview }} /></Section>}
            {toDecide.length > 0 && <Section title="Approve a reviewed request"><ActionForm action="decide_redemption_request" selects={{ id: toDecide }} /></Section>}
            {toPay.length > 0 && <Section title="Record a payment"><ActionForm action="record_redemption_payment" selects={{ id: toPay }} defaults={{ currency: "KES" }} /></Section>}
        </div>
    );
}
