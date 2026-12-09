import Link from "next/link";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill } from "@/components/investments/admin/ui";
import Kpi from "@/components/investments/admin/dashboard/Kpi";
import LineChart from "@/components/investments/admin/dashboard/LineChart";
import { CountBars, StackedBar } from "@/components/investments/admin/dashboard/Breakdown";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import {
    getBatch, listBatches, listCalls, listCommitments, listCompliance, listFunds, listInstruments, listJournals, listNav, listReceipts, listRegister,
    listRisks, listSubscriptions, pageAccess, pickFund, todayUtc, type Loaded,
} from "@/lib/investments/services/reportService";
import { listEnquiries, listProfiles, pendingDocumentCounts } from "@/lib/investments/services/investorService";
import {
    allocationByType, attentionItems, truncateDecimal, chooseMode, holdersCount, navPoints, percentChange, sharePercent, sumByCurrency, toScaled,
} from "@/lib/investments/dashboard";
import { followUpState } from "@/lib/investments/pipeline";
import { dueState } from "@/lib/investments/compliance";
import { reviewState } from "@/lib/investments/risk";
import { ENQUIRY_STATUSES, ENQUIRY_STATUS_LABEL, VERIFICATION_LABEL, VERIFICATION_STATUSES } from "@/lib/investments/workflow";
import { fmtDecimal } from "@/lib/investments/format";

export const dynamic = "force-dynamic";
const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) || "";
const empty: Loaded = { data: [], error: false };
const TYPE_LABEL: Record<string, string> = { equity: "Equity", fixed_income: "Fixed income", money_market: "Money market", fund_interest: "Fund interests", cash_equivalent: "Cash equivalents", other: "Other" };

function Panel({ title, aside, children, className = "" }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
    return (
        <section className={`rounded-xl border border-terminal-border bg-gradient-to-br from-terminal-surface to-terminal-bg p-5 ${className}`}>
            <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-[11px] font-mono uppercase tracking-[.16em] text-terminal-muted">{title}</h2>{aside}</div>
            {children}
        </section>
    );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ fund?: string | string[]; mode?: string | string[] }> }) {
    const p = await pageAccess("funds");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="the fund dashboard" />;
    const sp = await searchParams;
    const has = (r: string, a = "read") => can(p.access, r as any, a);
    const today = todayUtc();

    const funds = await listFunds();
    const fund = pickFund(funds.data, sp.fund);
    if (!fund) return <Panel title="Fund dashboard"><p className="text-xs text-terminal-muted">No fund has been created yet. Create one under Funds &amp; FX.</p></Panel>;

    const maybe = <T,>(ok: boolean, f: () => Promise<T>, fallback: T) => (ok ? f() : Promise.resolve(fallback));
    const [navs, regs, commits, calls, receipts, subs, journals, batches, instruments] = await Promise.all([
        maybe(has("nav"), () => listNav(fund.id), empty), maybe(has("unit_register"), () => listRegister(fund.id), empty),
        maybe(has("commitments"), () => listCommitments(fund.id), empty), maybe(has("capital_calls"), () => listCalls(fund.id), empty),
        maybe(has("capital_receipts"), () => listReceipts(fund.id), empty), maybe(has("subscriptions"), () => listSubscriptions(fund.id), empty),
        maybe(has("journals"), () => listJournals(fund.id), empty), maybe(has("valuations"), () => listBatches(fund.id), empty), maybe(has("portfolio"), () => listInstruments(fund.id), empty),
    ]);
    const [enquiries, profiles, docCounts, compliance, risks] = await Promise.all([
        maybe(has("enquiries"), () => listEnquiries(), { data: [] as any[], error: false }), maybe(has("investor_profiles"), () => listProfiles(), { data: [] as any[], error: false }),
        maybe(has("investor_documents"), () => pendingDocumentCounts(), {} as Record<string, number>),
        maybe(has("compliance"), () => listCompliance(), empty), maybe(has("risk"), () => listRisks(), empty),
    ]);

    const publishedOperational = navs.data.filter((n) => n.status === "published" && n.data_status === "operational").length;
    const mode = chooseMode(first(sp.mode), publishedOperational);
    const inMode = (r: any) => r.data_status === mode;
    const published = navs.data.filter((n) => n.status === "published" && inMode(n));
    const pts = navPoints(published);
    const latest = pts[pts.length - 1], prev = pts[pts.length - 2];
    const latestRec = latest ? published.find((n) => n.valuation_date === latest.date) : null;
    const cur = latestRec?.functional_currency || "";
    const delta = latest && prev ? percentChange(prev.navPerUnit, latest.navPerUnit) : null;
    const navDelta = latest && prev ? percentChange(prev.nav, latest.nav) : null;
    const pct = (v: string | null) => (v === null ? null : { text: `${toScaled(v, 2)! > 0n ? "+" : ""}${v}%`, positive: toScaled(v, 2)! === 0n ? null : toScaled(v, 2)! > 0n });

    const holders = holdersCount(regs.data.filter(inMode));
    const confirmed = receipts.data.filter((r) => inMode(r) && r.status === "confirmed");
    const received = sumByCurrency(confirmed);
    const committed = sumByCurrency(commits.data.filter((c) => inMode(c) && c.status === "approved"));
    const issued = subs.data.filter((s) => inMode(s) && s.status === "issued");

    // allocation from the latest approved valuation batch in this mode
    const latestBatch = batches.data.filter((b) => inMode(b) && b.status === "approved").sort((a, b) => (a.valuation_date < b.valuation_date ? 1 : -1))[0];
    const batch = latestBatch ? await getBatch(latestBatch.id) : null;
    const types = Object.fromEntries(instruments.data.map((i) => [i.id, i.instrument_type]));
    const alloc = batch && !batch.error ? allocationByType(batch.lines as any, types) : [];

    const enqCounts = Object.fromEntries(ENQUIRY_STATUSES.map((s) => [s, enquiries.data.filter((e: any) => e.status === s).length]));
    const verCounts = Object.fromEntries(VERIFICATION_STATUSES.map((s) => [s, profiles.data.filter((x: any) => x.verification_status === s).length]));
    const docsWaiting = Object.values(docCounts).reduce((a, b) => a + b, 0);
    const followUps = enquiries.data.filter((e: any) => ["overdue", "today"].includes(followUpState(e.next_follow_up_on, today, e.status))).length;

    const count = (ok: boolean, n: number) => (ok ? n : null);
    const attention = attentionItems({
        commitments: count(has("commitments"), commits.data.filter((c) => inMode(c) && c.status === "pending_approval").length),
        calls: count(has("capital_calls"), calls.data.filter((c) => inMode(c) && c.status === "pending_approval").length),
        receipts: count(has("capital_receipts"), receipts.data.filter((r) => inMode(r) && r.status === "recorded").length),
        subscriptions: count(has("subscriptions"), subs.data.filter((s) => inMode(s) && ["pending_approval", "approved"].includes(s.status)).length),
        journals: count(has("journals"), journals.data.filter((j) => inMode(j) && j.status === "draft").length),
        batches: count(has("valuations"), batches.data.filter((b) => inMode(b) && ["draft", "reviewed"].includes(b.status)).length),
        navDrafts: count(has("nav"), navs.data.filter((n) => inMode(n) && n.status === "draft").length),
        verifications: count(has("investor_profiles"), verCounts.in_review ?? 0),
        documents: count(has("investor_documents"), docsWaiting),
        followUps: count(has("enquiries"), followUps),
        complianceOverdue: count(has("compliance"), compliance.data.filter((i) => dueState(i, today) === "overdue").length),
        complianceSignOff: count(has("compliance"), compliance.data.filter((i) => i.status === "submitted").length),
        riskOverdue: count(has("risk"), risks.data.filter((r) => reviewState(r, today) === "overdue").length),
    });
    const topRisks = risks.data.filter((r) => r.status !== "closed").slice(0, 5);
    const nextCompliance = compliance.data.filter((i) => i.status === "open" || i.status === "submitted").sort((a, b) => (a.due_on < b.due_on ? -1 : 1)).slice(0, 5);
    const modeLink = (m: string) => `/admin/investments/dashboard?fund=${fund.id}&mode=${m}`;
    const noData = pts.length === 0;

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-terminal-border bg-gradient-to-r from-terminal-surface to-terminal-bg px-5 py-4">
                <div>
                    <h1 className="text-lg font-bold text-terminal-text">{fund.name}</h1>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-terminal-muted">
                        <Pill tone={fund.status === "active" ? "good" : "warn"}>{fund.status}</Pill>
                        <span>{latest ? `Latest published NAV: ${latest.date}` : "No published NAV in this view"}</span>
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    {funds.data.length > 1 && funds.data.map((f) => <Link key={f.id} href={`/admin/investments/dashboard?fund=${f.id}&mode=${mode}`} className={`rounded-full border px-3 py-1 ${f.id === fund.id ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted"}`}>{f.name}</Link>)}
                    <span className="inline-flex overflow-hidden rounded-full border border-terminal-border">
                        <Link href={modeLink("simulated")} className={`px-3 py-1 ${mode === "simulated" ? "bg-terminal-gold/15 text-terminal-gold" : "text-terminal-muted"}`}>Simulated</Link>
                        <Link href={modeLink("operational")} className={`px-3 py-1 ${mode === "operational" ? "bg-terminal-gold/15 text-terminal-gold" : "text-terminal-muted"}`}>Operational</Link>
                    </span>
                </div>
            </div>

            {mode === "simulated"
                ? <p className="rounded border border-terminal-gold/40 bg-terminal-gold/5 px-3 py-2 text-[11px] text-terminal-muted"><span className="font-mono uppercase tracking-wider text-terminal-gold">Simulated · </span>This view shows rehearsal data entered by staff. It is not real performance and is never shown to investors.</p>
                : <p className="rounded border border-terminal-border px-3 py-2 text-[11px] text-terminal-muted"><span className="font-mono uppercase tracking-wider text-terminal-text">Operational · </span>Real records only.{publishedOperational === 0 ? " None have been published yet, so figures below are empty. Nothing is estimated." : ""}</p>}

            {attention.length > 0 && (
                <Panel title="Needs attention" aside={<span className="font-mono text-[11px] text-terminal-muted">{attention.reduce((a, b) => a + b.count, 0)} items</span>}>
                    <ul className="flex flex-wrap gap-2">
                        {attention.map((a) => (
                            <li key={a.key}><Link href={a.href} className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs hover:border-terminal-gold/60 ${a.tone === "bad" ? "border-red-400/40 text-red-400" : "border-terminal-border text-terminal-text"}`}>
                                <span className="font-mono font-bold">{a.count}</span>{a.label}</Link></li>
                        ))}
                    </ul>
                </Panel>
            )}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Kpi label="Net asset value" value={latest ? truncateDecimal(latest.nav, 2) : "—"} unit={cur || undefined} sub={noData ? "No published NAV" : `as of ${latest.date}`} delta={pct(navDelta)} spark={pts.map((x) => x.nav)} href="/admin/investments/valuation" />
                <Kpi label="NAV per unit" value={latest?.navPerUnit ? truncateDecimal(latest.navPerUnit, 4) : "—"} unit={cur || undefined} sub={prev ? `previous ${truncateDecimal(prev.navPerUnit, 4)}` : "needs two published NAVs for a change"} delta={pct(delta)} spark={pts.map((x) => x.navPerUnit)} accent="emerald" href="/admin/investments/valuation" />
                <Kpi label="Units outstanding" value={latest ? truncateDecimal(latest.units, 2) : "—"} sub={`${holders} investor${holders === 1 ? "" : "s"} holding units`} accent="sky" href="/admin/investments/capital" />
                <Kpi label="Investments value" value={latestRec ? truncateDecimal(latestRec.investments_value, 2) : "—"} unit={cur || undefined} sub={latestRec ? `${sharePercent(latestRec.investments_value, latestRec.nav) ?? "—"}% of NAV` : undefined} accent="violet" href="/admin/investments/portfolio" />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                <Panel title="NAV per unit over time" className="lg:col-span-2">
                    <LineChart title="NAV per unit" unit={cur || undefined} points={pts.map((x) => ({ date: x.date, value: x.navPerUnit, label: x.navPerUnit ? fmtDecimal(x.navPerUnit) : "—", sub: `NAV ${fmtDecimal(x.nav, 2)}` }))} />
                </Panel>
                <Panel title="Portfolio by instrument type" aside={latestBatch ? <span className="font-mono text-[10px] text-terminal-muted">valued {latestBatch.valuation_date}</span> : undefined}>
                    <StackedBar empty={has("valuations") ? "No approved valuation in this view." : "Your role cannot see valuations."}
                        slices={alloc.map((s) => ({ name: TYPE_LABEL[s.type] || s.type, weight: Number(s.value), value: `${fmtDecimal(s.value, 2)}${cur ? " " + cur : ""}`, percent: s.percent, note: `(${s.count})` }))} />
                </Panel>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                <Panel title="Capital">
                    {has("commitments") || has("capital_receipts") ? (
                        <dl className="space-y-3 text-xs">
                            {[["Commitments approved", committed], ["Receipts confirmed", received]].map(([label, rows]: any) => (
                                <div key={label}><dt className="text-terminal-muted">{label}</dt>
                                    <dd className="mt-1 space-y-0.5 font-mono tabular-nums text-terminal-text">{rows.length === 0 ? <span className="text-terminal-muted">none</span> : rows.map((r: any) => <div key={r.currency}>{fmtDecimal(r.total, 2)} {r.currency} <span className="text-terminal-muted">· {r.count}</span></div>)}</dd></div>
                            ))}
                            <div><dt className="text-terminal-muted">Subscriptions issued</dt><dd className="mt-1 font-mono tabular-nums text-terminal-text">{issued.length}</dd></div>
                            <p className="text-[10px] text-terminal-muted">Amounts in different currencies are never added together.</p>
                        </dl>
                    ) : <p className="text-xs text-terminal-muted">Your role cannot see capital records.</p>}
                </Panel>
                <Panel title="Investor pipeline" aside={has("enquiries") ? <Link href="/admin/investments/investors?view=enquiries" className="text-[11px] text-terminal-gold">Open</Link> : undefined}>
                    <CountBars empty={has("enquiries") ? "No enquiries yet." : "Your role cannot see enquiries."}
                        rows={ENQUIRY_STATUSES.map((s) => ({ label: ENQUIRY_STATUS_LABEL[s], count: enqCounts[s] || 0, tone: s === "not_proceeding" || s === "closed" ? "slate" : "gold" as const, href: `/admin/investments/investors?view=enquiries&status=${s}` }))} />
                </Panel>
                <Panel title="Verification status" aside={has("investor_profiles") ? <Link href="/admin/investments/investors?view=profiles" className="text-[11px] text-terminal-gold">Open</Link> : undefined}>
                    <CountBars empty={has("investor_profiles") ? "No investor profiles yet." : "Your role cannot see profiles."}
                        rows={VERIFICATION_STATUSES.map((s) => ({ label: VERIFICATION_LABEL[s], count: verCounts[s] || 0, tone: s === "verified" ? "emerald" : s === "rejected" || s === "suspended" ? "red" : "gold" as const, href: `/admin/investments/investors?view=profiles&status=${s}` }))} />
                </Panel>
            </div>

            {(has("risk") || has("compliance")) && (
                <div className="grid gap-4 lg:grid-cols-2">
                    {has("risk") && (
                        <Panel title="Highest open risks" aside={<Link href="/admin/investments/risk" className="text-[11px] text-terminal-gold">Open register</Link>}>
                            {topRisks.length === 0 ? <p className="text-xs text-terminal-muted">No open risks recorded.</p> : (
                                <ul className="divide-y divide-terminal-border">
                                    {topRisks.map((r) => (
                                        <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                                            <span className="min-w-0 truncate text-terminal-text">{r.title}</span>
                                            <span className="flex shrink-0 items-center gap-2 font-mono"><Pill tone={r.status === "accepted" ? "good" : "warn"}>{r.status}</Pill><span className="text-terminal-muted">L{r.likelihood}×I{r.impact}=</span><span className="text-terminal-text">{r.score}</span></span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Panel>
                    )}
                    {has("compliance") && (
                        <Panel title="Next compliance tasks" aside={<Link href="/admin/investments/compliance" className="text-[11px] text-terminal-gold">Open register</Link>}>
                            {nextCompliance.length === 0 ? <p className="text-xs text-terminal-muted">No open compliance tasks.</p> : (
                                <ul className="divide-y divide-terminal-border">
                                    {nextCompliance.map((c) => {
                                        const d = dueState(c, today);
                                        return (
                                            <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                                                <span className="min-w-0 truncate text-terminal-text">{c.title}</span>
                                                <span className={`shrink-0 font-mono ${d === "overdue" ? "text-red-400" : d === "today" || d === "soon" ? "text-terminal-gold" : "text-terminal-muted"}`}>{c.due_on}{d === "overdue" ? " · overdue" : ""}</span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </Panel>
                    )}
                </div>
            )}

            <p className="text-[10px] leading-5 text-terminal-muted">
                Figures come straight from published NAV records, the unit register, approved valuations and the workflow registers; nothing is estimated or interpolated. Percentage changes are between the two latest published NAVs and are not time-weighted or annualised. Investor and capital counts follow your role&apos;s permissions. This dashboard does not activate the fund or change any record.
            </p>
        </div>
    );
}
