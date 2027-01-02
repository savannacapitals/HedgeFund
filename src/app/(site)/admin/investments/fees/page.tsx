import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionButton from "@/components/investments/admin/fa/ActionButton";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import FundPicker, { SimulatedNote } from "@/components/investments/admin/fa/FundPicker";
import Table from "@/components/investments/admin/fa/Table";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { investorNames, listFeeAutoAttempts, listFeeCharges, listFeeRuns, listFeeTerms, listFunds, listNav, pageAccess, pickFund } from "@/lib/investments/services/reportService";
import { TIER_LABELS } from "@/lib/investments/investor/accountView";
import { fmtDecimal, short } from "@/lib/investments/format";

export const dynamic = "force-dynamic";
const tone = (s: string) => (s === "published" ? "good" : s === "discarded" ? "bad" : "warn") as "good" | "bad" | "warn";
const pct = (r: string) => `${(Number(r) * 100).toFixed(2).replace(/\.?0+$/, "")}%`;

export default async function FeesPage({ searchParams }: { searchParams: Promise<{ fund?: string }> }) {
    const p = await pageAccess("nav");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="fees" />;
    const sp = await searchParams;
    const funds = await listFunds();
    const fund = pickFund(funds.data, sp.fund);
    if (!fund) return <p className="text-xs text-terminal-muted">No fund exists yet.</p>;
    const [terms, runs, navs, names, attempts] = await Promise.all([listFeeTerms(fund.id), listFeeRuns(fund.id), listNav(fund.id), investorNames(), listFeeAutoAttempts()]);
    const draft = runs.data.find((r) => r.status === "draft") || null;
    const charges = draft ? await listFeeCharges(draft.id) : { data: [] as any[], error: false };
    const c = (res: string, act: string) => can(p.access, res as any, act);
    const who = (id: string) => names[id] || short(id);
    const notSelf = (by: string) => by !== p.userId;
    const live = new Set(runs.data.filter((r) => r.status !== "discarded").map((r) => r.nav_record_id));
    const calcOpts = navs.data.filter((n) => n.status === "published" && n.nav_per_unit != null && !live.has(n.id)).map((n) => ({ value: n.id, label: `${n.valuation_date} · NAV per unit ${fmtDecimal(String(n.nav_per_unit), 6)}` }));
    // A NAV whose automatic draft could not be prepared, and still has no fee run, with the reason.
    const stuck = attempts.data.filter((a: any) => !live.has(a.nav_record_id)).map((a: any) => ({ ...a, date: navs.data.find((n: any) => n.id === a.nav_record_id)?.valuation_date })).filter((a) => a.date);
    const investorOpts = Object.entries(names).map(([value, label]) => ({ value, label }));
    const latestTerms = new Map<string, any>();
    for (const t of terms.data) if (!latestTerms.has(t.investor_profile_id)) latestTerms.set(t.investor_profile_id, t);
    return (
        <div className="space-y-6">
            <FundPicker funds={funds.data} current={fund.id} base="/admin/investments/fees" />
            <SimulatedNote />
            {stuck.length > 0 && (
                <div role="status" className="rounded border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-terminal-text">
                    <p className="font-medium">A fee draft could not be prepared automatically</p>
                    <ul className="mt-1 list-disc pl-4 text-terminal-muted">{stuck.map((a: any) => <li key={a.nav_record_id}>{a.date}: {a.message}</li>)}</ul>
                    <p className="mt-1 text-terminal-muted">Fix the reason (usually an investor with no tier yet), then calculate the fees below.</p>
                </div>
            )}
            <p className="text-xs text-terminal-muted">Each investor has a tier. After a NAV is published, a draft fee run is prepared automatically (or calculate it below): (management fee by days held, performance fee above her high-water mark, no hurdle), then a different person publishes. Investors then see their value after fees. Fees are the amount owed to the manager: the accountant books them as fee income by journal.</p>

            <Section title="Fee terms by investor">
                <Table keyOf={(r) => r.id} rows={[...latestTerms.values()]} empty="No investor has a tier yet. Every investor with units needs one before fees can be calculated."
                    cols={[{ h: "Investor", render: (r) => who(r.investor_profile_id) }, { h: "Tier", render: (r) => TIER_LABELS[r.tier] || r.tier },
                        { h: "Management fee a year", align: "right", render: (r) => pct(r.management_rate) }, { h: "Performance fee", align: "right", render: (r) => pct(r.performance_rate) }, { h: "From", render: (r) => r.effective_from }]} />
                {c("funds", "manage") && investorOpts.length > 0 && <div className="mt-4"><ActionForm action="set_investor_fee_terms" hidden={{ fundId: fund.id }} selects={{ investorId: investorOpts }} /></div>}
            </Section>

            <Section title="Fee runs">
                <Table keyOf={(r) => r.id} rows={runs.data} empty="No fee runs yet."
                    cols={[{ h: "Valuation date", render: (r) => r.valuation_date }, { h: "Status", render: (r) => <Pill tone={tone(r.status)}>{r.status}</Pill> }, { h: "Data", render: (r) => r.data_status }, { h: "Calculated by", render: (r) => short(r.calculated_by) },
                        { h: "", render: (r) => r.status === "draft" ? (
                            <span className="flex gap-2">
                                {c("nav", "publish") && notSelf(r.calculated_by) && <ActionButton action="publish_investor_fees" body={{ runId: r.id }} label="Publish fees" tone="primary" confirm="Publish these fees? Investors will see their value after fees." />}
                                {c("nav", "create") && <ActionButton action="discard_investor_fees" body={{ runId: r.id }} label="Discard" confirm="Discard this draft?" />}
                            </span>) : null }]} />
                {c("nav", "create") && calcOpts.length > 0 && <div className="mt-4"><ActionForm action="calculate_investor_fees" selects={{ navId: calcOpts }} /></div>}
                {c("nav", "create") && calcOpts.length === 0 && <p className="mt-3 text-xs text-terminal-muted">No published NAV is waiting for fees. Publish a NAV first (Valuation &amp; NAV).</p>}
            </Section>

            {draft && (
                <Section title={`Draft for ${draft.valuation_date}: check before publishing`}>
                    <Table keyOf={(r) => r.id} rows={charges.data} empty="No charges."
                        cols={[{ h: "Investor", render: (r) => who(r.investor_profile_id) }, { h: "Tier", render: (r) => TIER_LABELS[r.tier] || r.tier }, { h: "Units", align: "right", render: (r) => fmtDecimal(r.units, 6) },
                            { h: "Days", align: "right", render: (r) => r.days }, { h: "NAV / unit", align: "right", render: (r) => fmtDecimal(r.gross_nav_per_unit, 6) }, { h: "Peak before", align: "right", render: (r) => fmtDecimal(r.hwm_before, 6) },
                            { h: "Management fee", align: "right", render: (r) => fmtDecimal(r.management_fee, 2) }, { h: "Performance fee", align: "right", render: (r) => fmtDecimal(r.performance_fee, 2) }, { h: "Net / unit after", align: "right", render: (r) => fmtDecimal(r.net_per_unit_after, 6) }]} />
                </Section>
            )}
        </div>
    );
}
