import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionButton from "@/components/investments/admin/fa/ActionButton";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { listStrategies, pageAccess } from "@/lib/investments/services/reportService";
import { fmtDateTime, short } from "@/lib/investments/format";

export const dynamic = "force-dynamic";
const tone = (s: string) => (s === "published" ? "good" : s === "draft" ? "warn" : "neutral") as "good" | "warn" | "neutral";

export default async function StrategiesPage() {
    const p = await pageAccess("strategies");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="the strategy registry" />;
    const { data: rows, error } = await listStrategies();
    const c = (act: string) => can(p.access, "strategies" as any, act);
    const order = ["draft", "published", "archived", "discarded"];
    const sorted = [...rows].sort((a, b) => order.indexOf(a.publication_status) - order.indexOf(b.publication_status));
    return (
        <div className="space-y-6">
            <p className="rounded border border-terminal-gold/40 bg-terminal-gold/5 px-3 py-2 text-[11px] text-terminal-muted">
                <span className="font-mono uppercase tracking-wider text-terminal-gold">Internal registry · </span>
                Every strategy here is proposed. Nothing in this registry marks a strategy as authorised, approved by a regulator, active or allocated, and it does not change the public Investments pages.
            </p>
            {error && <p className="text-xs text-red-400">The registry could not be loaded.</p>}
            <Section title="Strategies">
                {sorted.length === 0 && <p className="text-xs text-terminal-muted">No strategies recorded yet.</p>}
                <div className="space-y-3">
                    {sorted.map((r) => (
                        <details key={r.id} className="rounded border border-terminal-border bg-terminal-surface p-3">
                            <summary className="flex cursor-pointer flex-wrap items-center gap-3 text-sm">
                                <span className="font-semibold text-terminal-text">{r.name}</span>
                                <span className="font-mono text-[11px] text-terminal-muted">{r.slug}</span>
                                <Pill tone={tone(r.publication_status)}>{r.publication_status}</Pill>
                            </summary>
                            <dl className="mt-3 grid gap-1 text-xs text-terminal-muted sm:grid-cols-2">
                                <div className="sm:col-span-2">{r.summary}</div>
                                <div>Drafted by: {short(r.created_by)}</div><div>Last edited by: {short(r.last_edited_by)}</div>
                                <div>Published by: {r.published_by ? short(r.published_by) : "—"}</div><div>Published: {r.published_at ? fmtDateTime(r.published_at) : "—"}</div>
                                {r.closed_reason && <div className="sm:col-span-2">Closed: {r.closed_reason}</div>}
                            </dl>
                            <div className="mt-3 flex flex-wrap gap-3">
                                {r.publication_status === "draft" && c("publish") && (r.created_by === p.userId || r.last_edited_by === p.userId
                                    ? <span className="text-[11px] text-terminal-muted">Publishing needs a different person from the one who drafted or edited it.</span>
                                    : <ActionButton action="publish_strategy" body={{ id: r.id }} label="Publish" tone="primary" confirm="Publish this strategy to the internal registry?" />)}
                                {r.publication_status === "draft" && c("create") && <ActionButton action="discard_strategy" body={{ id: r.id }} label="Discard" tone="danger" prompt={{ field: "reason", question: "Reason for discarding:", required: true }} />}
                                {r.publication_status === "published" && c("publish") && <ActionButton action="archive_strategy" body={{ id: r.id }} label="Archive" tone="danger" prompt={{ field: "reason", question: "Reason for archiving:", required: true }} />}
                            </div>
                            {r.publication_status === "draft" && c("create") && (
                                <div className="mt-4 border-t border-terminal-border pt-4">
                                    <ActionForm action="update_strategy" hidden={{ id: r.id }}
                                        defaults={{ name: r.name, summary: r.summary, description: r.description, thesis: r.thesis, scope: r.geographic_scope, assetClasses: (r.asset_classes || []).join("\n"), principalRisks: (r.principal_risks || []).join("\n") }} />
                                </div>
                            )}
                            {r.publication_status === "published" && c("create") && <p className="mt-3 text-[11px] text-terminal-muted">Published content cannot be edited. To change it, draft a new version with the same slug; publishing it replaces this one.</p>}
                        </details>
                    ))}
                </div>
            </Section>
            {c("create") && <Section title="Draft a strategy"><ActionForm action="create_strategy" /></Section>}
        </div>
    );
}
