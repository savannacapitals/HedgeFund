import { NoAccess, Unavailable } from "@/components/investments/admin/NoAccess";
import { fmtDateTime, short } from "@/lib/investments/format";
import { getInvestmentAccess } from "@/lib/investments/permissions/server";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { listAudit, resolveActors } from "@/lib/investments/services/investorService";

export const dynamic = "force-dynamic";
const th = "px-3 py-2 text-left text-xs text-terminal-muted font-normal";

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
    const sp = await searchParams;
    const a = await getInvestmentAccess();
    if (a.status !== "ok") return null;
    if (!can(a.access, "audit_log", "read")) return <NoAccess what="the audit log" />;
    const type = (Array.isArray(sp.type) ? sp.type[0] : sp.type) || "";
    const safeType = /^[a-z_]{2,60}$/.test(type) ? type : undefined;
    const { data, error } = await listAudit(200, safeType);
    if (error) return <Unavailable />;
    const actors = await resolveActors(data.map((r) => r.actor_id));
    return (
        <div>
            <p className="mb-3 text-xs text-terminal-muted">Append-only. Entries cannot be edited or deleted by anyone, including administrators. Showing the latest 200{safeType ? ` for ${safeType}` : ""}.</p>
            <div className="overflow-x-auto rounded-2xl border border-terminal-border">
                <table className="w-full min-w-[820px] text-xs text-terminal-text">
                    <thead className="border-b border-terminal-border bg-terminal-surface"><tr><th className={th}>When</th><th className={th}>Actor</th><th className={th}>Action</th><th className={th}>Resource</th><th className={th}>Change</th></tr></thead>
                    <tbody className="divide-y divide-terminal-border align-top">
                        {data.length === 0 && <tr><td className="px-3 py-3 text-terminal-muted" colSpan={5}>No entries yet.</td></tr>}
                        {data.map((r) => (
                            <tr key={r.id}>
                                <td className="tabular-nums whitespace-nowrap px-3 py-2 text-xs text-terminal-muted">{fmtDateTime(r.occurred_at)}</td>
                                <td className="px-3 py-2">{r.actor_id ? actors[r.actor_id] || short(r.actor_id) : "System"}</td>
                                <td className="tabular-nums px-3 py-2 text-xs">{r.action}</td>
                                <td className="tabular-nums px-3 py-2 text-xs text-terminal-muted">{r.resource_type}<br />{short(r.resource_id)}</td>
                                <td className="tabular-nums px-3 py-2 text-xs text-terminal-muted break-all">
                                    {r.previous_state ? <div>from {JSON.stringify(r.previous_state)}</div> : null}
                                    {r.new_state ? <div>to {JSON.stringify(r.new_state)}</div> : null}
                                    {r.correlation_id ? <div>ref {short(r.correlation_id)}</div> : null}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
