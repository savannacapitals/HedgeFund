import Link from "next/link";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionButton from "@/components/investments/admin/fa/ActionButton";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { listCompliance, listComplianceEvents, pageAccess, todayUtc } from "@/lib/investments/services/reportService";
import { listStaffOwners, resolveActors } from "@/lib/investments/services/investorService";
import {
    COMPLIANCE_CATEGORY_LABEL, COMPLIANCE_RECURRENCE_LABEL, availableSteps, dueState, filterItems, type ComplianceFilter,
} from "@/lib/investments/compliance";
import { fmtDateTime } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

const FILTERS: [ComplianceFilter, string][] = [["attention", "Needs attention"], ["mine", "Mine"], ["submitted", "Awaiting sign-off"], ["all", "All"], ["closed", "Closed"]];
const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) || "";
const statusTone = (s: string) => (s === "completed" ? "good" : s === "submitted" ? "warn" : s === "open" ? "neutral" : "neutral") as "good" | "warn" | "neutral";

export default async function CompliancePage({ searchParams }: { searchParams: Promise<{ f?: string | string[] }> }) {
    const p = await pageAccess("compliance");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="compliance workflows" />;
    const sp = await searchParams;
    const requested = first(sp.f);
    const filter = (FILTERS.map(([k]) => k) as string[]).includes(requested) ? (requested as ComplianceFilter) : "attention";
    const [{ data: all, error }, { data: events }, owners] = await Promise.all([listCompliance(), listComplianceEvents(), listStaffOwners()]);
    const today = todayUtc();
    const canManage = can(p.access, "compliance" as any, "manage");
    const canSignOff = can(p.access, "compliance" as any, "sign_off");
    const rows = filterItems(all as any[], filter, p.userId, today);
    const names = await resolveActors([...all.flatMap((i: any) => [i.owner_id, i.submitted_by, i.closed_by]), ...events.map((e: any) => e.actor_id)]);
    const who = (id?: string | null) => (id ? names[id] || id.slice(0, 8) : "—");
    const ownerOpts = owners.map((o) => ({ value: o.id, label: o.email }));
    const eventsBy = new Map<string, any[]>();
    for (const e of events as any[]) eventsBy.set(e.item_id, [...(eventsBy.get(e.item_id) || []), e]);
    const counts = (f: ComplianceFilter) => filterItems(all as any[], f, p.userId, today).length;

    return (
        <div className="space-y-6">
            <p className="rounded border border-terminal-gold/40 bg-terminal-gold/5 px-3 py-2 text-[11px] text-terminal-muted">
                <span className="font-mono uppercase tracking-wider text-terminal-gold">Internal register · </span>
                This tracks the firm&apos;s own compliance tasks: who owns each, when it is due, the evidence, and an independent sign-off. Every entry is typed in by staff. Nothing here is legal advice or certifies that anything is compliant.
            </p>
            {error && <p className="text-xs text-red-400">The register could not be loaded. Has migration 00031 been applied?</p>}

            <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                {FILTERS.map(([k, l]) => (
                    <Link key={k} href={`/admin/investments/compliance?f=${k}`} className={`rounded-full border px-2.5 py-1 ${filter === k ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted"}`}>{l} ({counts(k)})</Link>
                ))}
            </div>

            <Section title="Tasks">
                {rows.length === 0 && <p className="text-xs text-terminal-muted">{all.length === 0 ? "No compliance tasks recorded yet." : "Nothing in this view."}</p>}
                <div className="space-y-3">
                    {rows.map((r: any) => {
                        const due = dueState(r, today);
                        const steps = availableSteps(r, { userId: p.userId, canManage, canSignOff });
                        return (
                            <details key={r.id} className="rounded border border-terminal-border bg-terminal-surface p-3" open={r.status === "submitted" && steps.signOff}>
                                <summary className="flex cursor-pointer flex-wrap items-center gap-3 text-sm">
                                    <span className="font-semibold text-terminal-text">{r.title}</span>
                                    <Pill tone={statusTone(r.status)}>{r.status}</Pill>
                                    <span className={`font-mono text-[11px] ${due === "overdue" ? "text-red-400" : due === "today" || due === "soon" ? "text-terminal-gold" : "text-terminal-muted"}`}>
                                        due {r.due_on}{due === "overdue" ? " · overdue" : due === "today" ? " · today" : ""}
                                    </span>
                                    <span className="text-[11px] text-terminal-muted">{who(r.owner_id)}</span>
                                </summary>
                                <dl className="mt-3 grid gap-1 text-xs text-terminal-muted sm:grid-cols-2">
                                    <div>Category: {COMPLIANCE_CATEGORY_LABEL[r.category as keyof typeof COMPLIANCE_CATEGORY_LABEL] || r.category}</div>
                                    <div>Repeats: {COMPLIANCE_RECURRENCE_LABEL[r.recurrence as keyof typeof COMPLIANCE_RECURRENCE_LABEL] || r.recurrence}</div>
                                    {r.reference && <div className="sm:col-span-2">Source: {r.reference}</div>}
                                    {r.description && <div className="whitespace-pre-wrap sm:col-span-2">{r.description}</div>}
                                    {r.evidence_note && <div className="whitespace-pre-wrap sm:col-span-2">Evidence ({who(r.submitted_by)}): {r.evidence_note}</div>}
                                    {r.closed_by && <div className="sm:col-span-2">{r.status === "completed" ? "Signed off" : r.status === "waived" ? "Waived" : "Cancelled"} by {who(r.closed_by)} on {fmtDateTime(r.closed_at)}{r.closed_note ? `: ${r.closed_note}` : ""}</div>}
                                </dl>

                                <div className="mt-3 flex flex-wrap items-start gap-3">
                                    {steps.signOff && <ActionButton action="sign_off_compliance_item" body={{ id: r.id }} label="Sign off" tone="primary" confirm="Confirm the evidence is sufficient and sign this task off?" />}
                                    {steps.returnBack && <ActionButton action="return_compliance_item" body={{ id: r.id }} label="Return to owner" prompt={{ field: "note", question: "What needs to change?", required: true }} />}
                                    {steps.waive && <ActionButton action="waive_compliance_item" body={{ id: r.id }} label="Waive" tone="danger" prompt={{ field: "reason", question: "Reason for waiving (at least 10 characters):", required: true }} />}
                                    {steps.cancel && <ActionButton action="cancel_compliance_item" body={{ id: r.id }} label="Cancel task" tone="danger" prompt={{ field: "reason", question: "Reason for cancelling:", required: true }} />}
                                    {steps.hint && <span className="text-[11px] text-terminal-muted">{steps.hint}</span>}
                                </div>

                                {steps.submit && (
                                    <div className="mt-4 border-t border-terminal-border pt-4">
                                        <ActionForm action="submit_compliance_item" hidden={{ id: r.id }} submitLabel="Submit for sign-off" />
                                    </div>
                                )}
                                {steps.edit && (
                                    <details className="mt-4 border-t border-terminal-border pt-3">
                                        <summary className="cursor-pointer text-[11px] font-mono uppercase tracking-[.14em] text-terminal-muted">Edit or reassign</summary>
                                        <div className="mt-3">
                                            <ActionForm action="update_compliance_item" hidden={{ id: r.id }} selects={{ owner: ownerOpts }}
                                                defaults={{ title: r.title, description: r.description || "", reference: r.reference || "", owner: r.owner_id, dueOn: r.due_on }} />
                                        </div>
                                    </details>
                                )}

                                <div className="mt-4 border-t border-terminal-border pt-3">
                                    <h4 className="text-[11px] font-mono uppercase tracking-[.14em] text-terminal-muted">History</h4>
                                    <ul className="mt-1 space-y-0.5 text-[11px] text-terminal-muted">
                                        {(eventsBy.get(r.id) || []).map((e: any) => (
                                            <li key={e.id}>{fmtDateTime(e.created_at)} · {String(e.action).replace(/_/g, " ")} · {who(e.actor_id)}{e.note ? ` — ${e.note}` : ""}</li>
                                        ))}
                                    </ul>
                                </div>
                            </details>
                        );
                    })}
                </div>
            </Section>

            {canManage && (
                <Section title="Add a task">
                    <ActionForm action="create_compliance_item" selects={{ owner: ownerOpts }} defaults={{ recurrence: "none" }} />
                </Section>
            )}
        </div>
    );
}
