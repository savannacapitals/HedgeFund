import Link from "next/link";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionButton from "@/components/investments/admin/fa/ActionButton";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { listRiskEvents, listRisks, pageAccess, todayUtc } from "@/lib/investments/services/reportService";
import { listStaffOwners, resolveActors } from "@/lib/investments/services/investorService";
import { RISK_CATEGORY_LABEL, availableSteps, filterRisks, matrixCounts, reviewState, type RiskFilter } from "@/lib/investments/risk";
import { fmtDateTime } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

const FILTERS: [RiskFilter, string][] = [["attention", "Needs attention"], ["mine", "Mine"], ["accepted", "Accepted"], ["all", "All"], ["closed", "Closed"]];
const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) || "";
const tone = (s: string) => (s === "closed" ? "neutral" : s === "accepted" ? "good" : s === "mitigating" ? "warn" : "neutral") as "good" | "warn" | "neutral";

export default async function RiskPage({ searchParams }: { searchParams: Promise<{ f?: string | string[] }> }) {
    const p = await pageAccess("risk");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="the risk register" />;
    const sp = await searchParams;
    const requested = first(sp.f);
    const filter = (FILTERS.map(([k]) => k) as string[]).includes(requested) ? (requested as RiskFilter) : "attention";
    const [{ data: all, error }, { data: events }, owners] = await Promise.all([listRisks(), listRiskEvents(), listStaffOwners()]);
    const today = todayUtc();
    const canManage = can(p.access, "risk" as any, "manage");
    const canApprove = can(p.access, "risk" as any, "approve");
    const rows = filterRisks(all as any[], filter, p.userId, today);
    const names = await resolveActors([...all.flatMap((r: any) => [r.owner_id, r.decided_by]), ...events.map((e: any) => e.actor_id)]);
    const who = (id?: string | null) => (id ? names[id] || id.slice(0, 8) : "—");
    const ownerOpts = owners.map((o) => ({ value: o.id, label: o.email }));
    const eventsBy = new Map<string, any[]>();
    for (const e of events as any[]) eventsBy.set(e.risk_id, [...(eventsBy.get(e.risk_id) || []), e]);
    const matrix = matrixCounts(all as any[]);

    return (
        <div className="space-y-6">
            <p className="rounded border border-terminal-gold/40 bg-terminal-gold/5 px-3 py-2 text-[11px] text-terminal-muted">
                <span className="font-mono uppercase tracking-wider text-terminal-gold">Internal register · </span>
                A register of risks identified by staff. Likelihood and impact are 1 to 5 judgements and the score is only their product. This is not a risk model: it calculates no exposure, VaR or limit, and sets no thresholds.
            </p>
            {error && <p className="text-xs text-red-400">The register could not be loaded. Has migration 00032 been applied?</p>}

            <Section title="Open risks by rating">
                <div className="overflow-x-auto">
                    <table className="text-center text-[11px] text-terminal-text">
                        <thead><tr><th className="p-1 text-terminal-muted">Likelihood ↓ / Impact →</th>{[1, 2, 3, 4, 5].map((i) => <th key={i} className="p-1 font-mono text-terminal-muted">{i}</th>)}</tr></thead>
                        <tbody>
                            {[5, 4, 3, 2, 1].map((l) => (
                                <tr key={l}>
                                    <th className="p-1 pr-3 text-right font-mono text-terminal-muted">{l}</th>
                                    {[1, 2, 3, 4, 5].map((i) => {
                                        const n = matrix[l - 1][i - 1];
                                        return <td key={i} className={`h-8 w-12 border border-terminal-border font-mono ${n ? "bg-terminal-gold/10 text-terminal-gold" : "text-terminal-muted"}`}>{n || "·"}</td>;
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Section>

            <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                {FILTERS.map(([k, l]) => (
                    <Link key={k} href={`/admin/investments/risk?f=${k}`} className={`rounded-full border px-2.5 py-1 ${filter === k ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted"}`}>{l} ({filterRisks(all as any[], k, p.userId, today).length})</Link>
                ))}
            </div>

            <Section title="Risks">
                {rows.length === 0 && <p className="text-xs text-terminal-muted">{all.length === 0 ? "No risks recorded yet." : "Nothing in this view."}</p>}
                <div className="space-y-3">
                    {rows.map((r: any) => {
                        const rs = reviewState(r, today);
                        const steps = availableSteps(r, { userId: p.userId, canManage, canApprove });
                        return (
                            <details key={r.id} className="rounded border border-terminal-border bg-terminal-surface p-3">
                                <summary className="flex cursor-pointer flex-wrap items-center gap-3 text-sm">
                                    <span className="font-semibold text-terminal-text">{r.title}</span>
                                    <Pill tone={tone(r.status)}>{r.status}</Pill>
                                    <span className="font-mono text-[11px] text-terminal-text">L{r.likelihood} × I{r.impact} = {r.score}</span>
                                    <span className={`font-mono text-[11px] ${rs === "overdue" ? "text-red-400" : rs === "today" || rs === "soon" ? "text-terminal-gold" : "text-terminal-muted"}`}>
                                        {r.status === "closed" ? "closed" : `review ${r.next_review_on}${rs === "overdue" ? " · overdue" : rs === "today" ? " · today" : ""}`}
                                    </span>
                                    <span className="text-[11px] text-terminal-muted">{who(r.owner_id)}</span>
                                </summary>
                                <dl className="mt-3 grid gap-1 text-xs text-terminal-muted sm:grid-cols-2">
                                    <div>Category: {RISK_CATEGORY_LABEL[r.category as keyof typeof RISK_CATEGORY_LABEL] || r.category}</div>
                                    {r.description && <div className="whitespace-pre-wrap sm:col-span-2">{r.description}</div>}
                                    {r.mitigation && <div className="whitespace-pre-wrap sm:col-span-2">Mitigation: {r.mitigation}</div>}
                                    {r.decided_by && <div className="sm:col-span-2">{r.status === "accepted" ? "Accepted" : "Closed"} by {who(r.decided_by)} on {fmtDateTime(r.decided_at)}: {r.decision_note}</div>}
                                </dl>

                                <div className="mt-3 flex flex-wrap items-start gap-3">
                                    {steps.accept && <ActionButton action="accept_risk" body={{ id: r.id }} label="Accept risk" tone="primary" prompt={{ field: "reason", question: "Why is this risk acceptable? (at least 10 characters)", required: true }} />}
                                    {steps.close && <ActionButton action="close_risk" body={{ id: r.id }} label="Close risk" tone="danger" prompt={{ field: "reason", question: "Why can this risk be closed? (at least 10 characters)", required: true }} />}
                                    {steps.hint && <span className="text-[11px] text-terminal-muted">{steps.hint}</span>}
                                </div>

                                {steps.treat && (
                                    <div className="mt-4 border-t border-terminal-border pt-4">
                                        <ActionForm action="record_risk_treatment" hidden={{ id: r.id }} defaults={{ mitigation: r.mitigation || "" }} />
                                    </div>
                                )}
                                {steps.reassess && (
                                    <details className="mt-4 border-t border-terminal-border pt-3">
                                        <summary className="cursor-pointer text-[11px] font-mono uppercase tracking-[.14em] text-terminal-muted">Re-rate</summary>
                                        <div className="mt-3"><ActionForm action="reassess_risk" hidden={{ id: r.id }} defaults={{ likelihood: String(r.likelihood), impact: String(r.impact), nextReview: r.next_review_on }} /></div>
                                    </details>
                                )}
                                {steps.edit && (
                                    <details className="mt-3 border-t border-terminal-border pt-3">
                                        <summary className="cursor-pointer text-[11px] font-mono uppercase tracking-[.14em] text-terminal-muted">Edit or reassign</summary>
                                        <div className="mt-3"><ActionForm action="update_risk" hidden={{ id: r.id }} selects={{ owner: ownerOpts }} defaults={{ title: r.title, description: r.description || "", owner: r.owner_id, nextReview: r.next_review_on }} /></div>
                                    </details>
                                )}

                                <div className="mt-4 border-t border-terminal-border pt-3">
                                    <h4 className="text-[11px] font-mono uppercase tracking-[.14em] text-terminal-muted">History</h4>
                                    <ul className="mt-1 space-y-0.5 text-[11px] text-terminal-muted">
                                        {(eventsBy.get(r.id) || []).map((e: any) => (
                                            <li key={e.id}>{fmtDateTime(e.created_at)} · {String(e.action).replace(/_/g, " ")}{e.likelihood ? ` (L${e.likelihood} × I${e.impact})` : ""} · {who(e.actor_id)}{e.note ? ` — ${e.note}` : ""}</li>
                                        ))}
                                    </ul>
                                </div>
                            </details>
                        );
                    })}
                </div>
            </Section>

            {canManage && <Section title="Add a risk"><ActionForm action="create_risk" selects={{ owner: ownerOpts }} defaults={{ likelihood: "3", impact: "3" }} /></Section>}
        </div>
    );
}
