import Link from "next/link";
import { Icon } from "@/components/investments/admin/icons";
import StatCard from "@/components/investments/admin/StatCard";
import { Pill } from "@/components/investments/admin/ui";
import { ADMIN_MODULES, moduleVisible } from "@/lib/investments/adminModules";
import { attentionItems, chooseMode, sumByCurrency } from "@/lib/investments/dashboard";
import { dueState } from "@/lib/investments/compliance";
import { fmtDecimal } from "@/lib/investments/format";
import { can, ROLE_LABELS } from "@/lib/investments/permissions/investmentPermissions";
import { getInvestmentAccess } from "@/lib/investments/permissions/server";
import { followUpState } from "@/lib/investments/pipeline";
import { reviewState } from "@/lib/investments/risk";
import { listEnquiries, listProfiles, overviewCounts, pendingDocumentCounts } from "@/lib/investments/services/investorService";
import {
    listBatches, listCalls, listCommitments, listCompliance, listFunds, listJournals, listNav, listReceipts, listRisks, listSubscriptions, pickFund, todayUtc, type Loaded,
} from "@/lib/investments/services/reportService";

export const dynamic = "force-dynamic";
const empty: Loaded = { data: [], error: false };
const GROUP_TONE: Record<string, string> = { Money: "text-emerald-300 bg-emerald-500/15", Fund: "text-sky-300 bg-sky-500/15", Oversight: "text-violet-300 bg-violet-500/15" };

export default async function InvestmentsOverview({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
    const a = await getInvestmentAccess();
    if (a.status !== "ok") return null; // layout has already handled these cases
    const sp = await searchParams;
    const has = (r: string) => can(a.access, r as any, "read");
    const today = todayUtc();
    const maybe = <T,>(ok: boolean, f: () => Promise<T>, fallback: T) => (ok ? f() : Promise.resolve(fallback));

    const funds = has("funds") ? await listFunds() : empty;
    const fund = pickFund(funds.data, undefined);
    const fid = fund?.id;
    const [navs, commits, calls, receipts, subs, journals, batches, enquiries, profiles, docCounts, compliance, risks, counts] = await Promise.all([
        maybe(!!fid && has("nav"), () => listNav(fid!), empty), maybe(!!fid && has("commitments"), () => listCommitments(fid!), empty),
        maybe(!!fid && has("capital_calls"), () => listCalls(fid!), empty), maybe(!!fid && has("capital_receipts"), () => listReceipts(fid!), empty),
        maybe(!!fid && has("subscriptions"), () => listSubscriptions(fid!), empty), maybe(!!fid && has("journals"), () => listJournals(fid!), empty),
        maybe(!!fid && has("valuations"), () => listBatches(fid!), empty),
        maybe(has("enquiries"), () => listEnquiries(), { data: [] as any[], error: false }), maybe(has("investor_profiles"), () => listProfiles(), { data: [] as any[], error: false }),
        maybe(has("investor_documents"), () => pendingDocumentCounts(), {} as Record<string, number>),
        maybe(has("compliance"), () => listCompliance(), empty), maybe(has("risk"), () => listRisks(), empty),
        maybe(has("enquiries"), () => overviewCounts(), null),
    ]);

    const publishedOperational = navs.data.filter((n: any) => n.status === "published" && n.data_status === "operational").length;
    const mode = chooseMode(sp.mode, publishedOperational);
    const inMode = (r: any) => r.data_status === mode;
    const money = (rows: any[]) => sumByCurrency(rows).map((t) => `${fmtDecimal(t.total, 2)} ${t.currency}`);
    const n = (rows: any[], f: (r: any) => boolean) => rows.filter((r) => inMode(r) && f(r)).length;
    const receivedRows = receipts.data.filter((r: any) => inMode(r) && r.status === "confirmed");
    const waitingRows = receipts.data.filter((r: any) => inMode(r) && r.status === "recorded");
    const committedRows = commits.data.filter((c: any) => inMode(c) && c.status === "approved");
    const calledRows = calls.data.filter((c: any) => inMode(c) && c.status === "approved");
    const showMoney = !!fid && (has("capital_receipts") || has("commitments"));

    const verIn = profiles.data.filter((x: any) => x.verification_status === "in_review").length;
    const docsWaiting = Object.values(docCounts).reduce((x, y) => x + y, 0);
    const followUps = enquiries.data.filter((e: any) => ["overdue", "today"].includes(followUpState(e.next_follow_up_on, today, e.status))).length;
    const c = (ok: boolean, v: number) => (ok ? v : null);
    const attention = attentionItems({
        commitments: c(has("commitments"), n(commits.data, (x) => x.status === "pending_approval")),
        calls: c(has("capital_calls"), n(calls.data, (x) => x.status === "pending_approval")),
        receipts: c(has("capital_receipts"), waitingRows.length),
        subscriptions: c(has("subscriptions"), n(subs.data, (x) => ["pending_approval", "approved"].includes(x.status))),
        journals: c(has("journals"), n(journals.data, (x) => x.status === "draft")),
        batches: c(has("valuations"), n(batches.data, (x) => ["draft", "reviewed"].includes(x.status))),
        navDrafts: c(has("nav"), n(navs.data, (x) => x.status === "draft")),
        verifications: c(has("investor_profiles"), verIn),
        documents: c(has("investor_documents"), docsWaiting),
        followUps: c(has("enquiries"), followUps),
        complianceOverdue: c(has("compliance"), compliance.data.filter((i: any) => dueState(i, today) === "overdue").length),
        complianceSignOff: c(has("compliance"), compliance.data.filter((i: any) => i.status === "submitted").length),
        riskOverdue: c(has("risk"), risks.data.filter((r: any) => reviewState(r, today) === "overdue").length),
    });
    const total = attention.reduce((x, y) => x + y.count, 0);
    const mods = ADMIN_MODULES.filter((m) => moduleVisible(m, has));
    const modeLink = (m: string) => `/admin/investments?mode=${m}`;

    return (
        <div className="space-y-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-terminal-muted">
                    <span>Your roles</span>
                    {a.access.roles.map((r) => <Pill key={r} tone="warn">{ROLE_LABELS[r]}</Pill>)}
                </div>
                {fid && (
                    <span className="inline-flex overflow-hidden rounded-full border border-terminal-border text-xs font-medium">
                        <Link href={modeLink("simulated")} className={`px-3.5 py-1.5 ${mode === "simulated" ? "bg-terminal-gold/15 text-terminal-gold" : "text-terminal-muted hover:text-terminal-text"}`}>Simulated</Link>
                        <Link href={modeLink("operational")} className={`px-3.5 py-1.5 ${mode === "operational" ? "bg-terminal-gold/15 text-terminal-gold" : "text-terminal-muted hover:text-terminal-text"}`}>Operational</Link>
                    </span>
                )}
            </div>

            {showMoney && (
                <section aria-label="Money">
                    <h2 className="mb-3 text-sm font-semibold text-terminal-text">Money{fund ? <span className="font-normal text-terminal-muted"> · {fund.name}, {mode} records</span> : null}</h2>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <StatCard size="lg" tone="emerald" icon="cash" label="Money received" lines={money(receivedRows)} sub={`${receivedRows.length} confirmed ${receivedRows.length === 1 ? "receipt" : "receipts"}`} href="/admin/investments/capital" />
                        <StatCard size="lg" tone="amber" icon="clock" label="Awaiting confirmation" lines={money(waitingRows)} sub={`${waitingRows.length} ${waitingRows.length === 1 ? "receipt" : "receipts"} recorded, not yet confirmed`} href="/admin/investments/capital" />
                        <StatCard size="lg" tone="sky" icon="coins" label="Committed" lines={money(committedRows)} sub={`${committedRows.length} approved ${committedRows.length === 1 ? "commitment" : "commitments"}`} href="/admin/investments/capital" />
                        <StatCard size="lg" tone="violet" icon="inbox" label="Called" lines={money(calledRows)} sub={`${calledRows.length} approved ${calledRows.length === 1 ? "call" : "calls"}`} href="/admin/investments/capital" />
                    </div>
                    <p className="mt-2 text-xs text-terminal-muted">Amounts in different currencies are never added together.{mode === "simulated" ? " Simulated records are rehearsal data and are never shown to investors." : ""}</p>
                </section>
            )}

            {counts && (
                <section aria-label="Investors">
                    <h2 className="mb-3 text-sm font-semibold text-terminal-text">Investors</h2>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <StatCard tone="sky" icon="inbox" label="New enquiries" lines={[String(counts.received)]} href="/admin/investments/investors?view=enquiries&status=received" />
                        <StatCard tone="violet" icon="users" label="Enquiries under review" lines={[String(counts.underReview)]} href="/admin/investments/investors?view=enquiries&status=under_review" />
                        <StatCard tone="amber" icon="shield" label="Verifications in review" lines={[String(counts.pendingVerification)]} href="/admin/investments/investors?view=profiles&status=in_review" />
                        <StatCard tone="slate" icon="log" label="Documents awaiting review" lines={[String(counts.pendingDocs)]} href="/admin/investments/investors?view=profiles" />
                    </div>
                </section>
            )}

            <section aria-label="Needs attention" className="rounded-2xl border border-terminal-border bg-terminal-surface p-5">
                <div className="flex items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-terminal-text"><Icon name="flag" className="h-4 w-4 text-terminal-gold" />Needs attention</h2>
                    <span className="text-xs text-terminal-muted">{total === 0 ? "Nothing waiting" : `${total} ${total === 1 ? "item" : "items"}`}</span>
                </div>
                {attention.length === 0 ? (
                    <p className="mt-3 flex items-center gap-2 text-sm text-terminal-muted"><Icon name="check" className="h-4 w-4 text-terminal-emerald" />You are all caught up.</p>
                ) : (
                    <ul className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {attention.map((i) => (
                            <li key={i.key}>
                                <Link href={i.href} className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition hover:-translate-y-0.5 ${i.tone === "bad" ? "border-red-400/35 bg-red-500/10" : "border-terminal-border bg-terminal-bg/40 hover:border-terminal-gold/50"}`}>
                                    <span className="text-terminal-text">{i.label}</span>
                                    <span className={`tabular-nums rounded-full px-2.5 py-0.5 text-xs font-semibold ${i.tone === "bad" ? "bg-red-500/20 text-red-300" : "bg-terminal-gold/15 text-terminal-gold"}`}>{i.count}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section aria-label="Modules">
                <h2 className="mb-3 text-sm font-semibold text-terminal-text">Go to</h2>
                <div className="grid gap-5 lg:grid-cols-3">
                    {(["Money", "Fund", "Oversight"] as const).map((g) => {
                        const list = mods.filter((m) => m.group === g);
                        if (list.length === 0) return null;
                        return (
                            <div key={g} className="rounded-2xl border border-terminal-border bg-terminal-surface p-3">
                                <p className="px-2 pb-2 pt-1 text-xs font-medium text-terminal-muted">{g}</p>
                                <ul>
                                    {list.map((m) => (
                                        <li key={m.path}>
                                            <Link href={`/admin/investments/${m.path}`} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-terminal-bg/60">
                                                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${GROUP_TONE[g]}`}><Icon name={m.icon} className="h-[18px] w-[18px]" /></span>
                                                <span className="min-w-0">
                                                    <span className="block text-sm font-medium text-terminal-text">{m.label}</span>
                                                    <span className="block truncate text-xs text-terminal-muted">{m.hint}</span>
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        );
                    })}
                </div>
            </section>
        </div>
    );
}
