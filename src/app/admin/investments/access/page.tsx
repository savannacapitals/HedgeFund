import { GrantForm, RevokeButton } from "@/components/investments/admin/AccessPanel";
import { NoAccess, Unavailable } from "@/components/investments/admin/NoAccess";
import { Pill } from "@/components/investments/admin/ui";
import { fmtDateTime } from "@/lib/investments/format";
import { getInvestmentAccess } from "@/lib/investments/permissions/server";
import { can, isInvestmentRole, ROLE_LABELS } from "@/lib/investments/permissions/investmentPermissions";
import { listAssignments, resolveActors } from "@/lib/investments/services/investorService";

export const dynamic = "force-dynamic";
const th = "px-3 py-2 text-left text-[10px] font-mono uppercase tracking-[.14em] text-terminal-muted font-normal";

export default async function AccessPage() {
    const a = await getInvestmentAccess();
    if (a.status !== "ok") return null;
    if (!can(a.access, "access", "read")) return <NoAccess what="access management" />;
    const manage = can(a.access, "access", "manage");
    const { data, error } = await listAssignments();
    if (error) return <Unavailable />;
    const actors = await resolveActors(data.flatMap((r) => [r.user_id, r.granted_by, r.revoked_by]));
    const staff = data.filter((r) => r.role !== "investor");
    const active = staff.filter((r) => !r.revoked_at);
    const past = staff.filter((r) => r.revoked_at);
    const who = (id: string | null) => (id ? actors[id] || "Unknown" : "System");
    return (
        <div className="space-y-6">
            {manage && <GrantForm />}
            <div className="overflow-x-auto rounded-lg border border-terminal-border">
                <table className="w-full min-w-[720px] text-xs text-terminal-text">
                    <thead className="border-b border-terminal-border bg-terminal-surface"><tr><th className={th}>Person</th><th className={th}>Role</th><th className={th}>Granted</th><th className={th}>{manage ? "Action" : ""}</th></tr></thead>
                    <tbody className="divide-y divide-terminal-border align-top">
                        {active.length === 0 && <tr><td className="px-3 py-3 text-terminal-muted" colSpan={4}>No active staff roles.</td></tr>}
                        {active.map((r) => (
                            <tr key={r.id}>
                                <td className="px-3 py-2.5">{who(r.user_id)}</td>
                                <td className="px-3 py-2.5"><Pill tone="warn">{isInvestmentRole(r.role) ? ROLE_LABELS[r.role] : r.role}</Pill></td>
                                <td className="px-3 py-2.5 font-mono text-[11px] text-terminal-muted">{fmtDateTime(r.granted_at)}<br />by {who(r.granted_by)}</td>
                                <td className="px-3 py-2.5">{manage && r.user_id !== a.userId ? <RevokeButton assignmentId={r.id} label={`${who(r.user_id)} — ${isInvestmentRole(r.role) ? ROLE_LABELS[r.role] : r.role}`} /> : manage ? <span className="text-[10px] text-terminal-muted">Your own role</span> : null}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {past.length > 0 && (
                <details className="rounded-lg border border-terminal-border p-4 text-xs">
                    <summary className="cursor-pointer text-terminal-muted">Revoked roles ({past.length})</summary>
                    <ul className="mt-3 space-y-2 text-terminal-muted">
                        {past.map((r) => <li key={r.id}>{who(r.user_id)} — {isInvestmentRole(r.role) ? ROLE_LABELS[r.role] : r.role}, revoked {fmtDateTime(r.revoked_at)} by {who(r.revoked_by)}{r.revoke_reason ? `: ${r.revoke_reason}` : ""}</li>)}
                    </ul>
                </details>
            )}
        </div>
    );
}
