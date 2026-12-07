import Link from "next/link";
import { NoAccess, Unavailable } from "@/components/investments/admin/NoAccess";
import { Pill } from "@/components/investments/admin/ui";
import { fmtDateTime } from "@/lib/investments/format";
import { getInvestmentAccess } from "@/lib/investments/permissions/server";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { followUpState } from "@/lib/investments/pipeline";
import { listEnquiries, listProfiles, pendingDocumentCounts, resolveActors } from "@/lib/investments/services/investorService";
import {
    ELIGIBILITY_LABEL, ENQUIRY_STATUSES, ENQUIRY_STATUS_LABEL, VERIFICATION_LABEL, VERIFICATION_STATUSES,
    isEnquiryStatus, type EligibilityStatus, type VerificationStatus,
} from "@/lib/investments/workflow";

export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";
const th = "px-3 py-2 text-left text-[10px] font-mono uppercase tracking-[.14em] text-terminal-muted font-normal";
const td = "px-3 py-2.5 text-xs";

export default async function InvestorsPage({ searchParams }: { searchParams: Promise<{ view?: string | string[]; status?: string | string[]; quick?: string | string[] }> }) {
    const sp = await searchParams;
    const a = await getInvestmentAccess();
    if (a.status !== "ok") return null;
    const canEnq = can(a.access, "enquiries", "read");
    const canProf = can(a.access, "investor_profiles", "read");
    if (!canEnq && !canProf) return <NoAccess what="investor enquiries or profiles" />;

    const view = first(sp.view) === "profiles" && canProf ? "profiles" : canEnq ? "enquiries" : "profiles";
    const status = first(sp.status);

    const tabs = (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-mono">
            {canEnq && <Link href="/admin/investments/investors?view=enquiries" className={`rounded border px-3 py-1.5 ${view === "enquiries" ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted"}`}>Enquiries</Link>}
            {canProf && <Link href="/admin/investments/investors?view=profiles" className={`rounded border px-3 py-1.5 ${view === "profiles" ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted"}`}>Investor profiles</Link>}
        </div>
    );

    if (view === "enquiries") {
        const filter = isEnquiryStatus(status) ? status : "";
        const { data: all, error } = await listEnquiries(filter || undefined);
        if (error) return <Unavailable />;
        const today = new Date().toISOString().slice(0, 10);
        const quick = first(sp.quick);
        const open = (e: (typeof all)[number]) => e.status !== "closed" && e.status !== "not_proceeding";
        const due = (e: (typeof all)[number]) => ["overdue", "today"].includes(followUpState(e.next_follow_up_on, today, e.status));
        const counts = { due: all.filter(due).length, mine: all.filter((e) => open(e) && e.owner_id === a.userId).length, unassigned: all.filter((e) => open(e) && !e.owner_id).length };
        const data = quick === "due" ? all.filter(due) : quick === "mine" ? all.filter((e) => open(e) && e.owner_id === a.userId) : quick === "unassigned" ? all.filter((e) => open(e) && !e.owner_id) : all;
        const owners = await resolveActors(data.map((e) => e.owner_id));
        const chip = (q: string, text: string, n: number) => <Link key={q} href={`/admin/investments/investors?view=enquiries&quick=${q}`} className={`rounded-full border px-2.5 py-1 ${quick === q ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted"}`}>{text} ({n})</Link>;
        return (
            <div>
                {tabs}
                <div className="mb-2 flex flex-wrap gap-1.5 text-[11px] font-mono">
                    {chip("due", "Needs follow-up", counts.due)}{chip("mine", "Mine", counts.mine)}{chip("unassigned", "Unassigned", counts.unassigned)}
                </div>
                <div className="mb-3 flex flex-wrap gap-1.5 text-[11px] font-mono">
                    <Link href="/admin/investments/investors?view=enquiries" className={`rounded-full border px-2.5 py-1 ${!filter && !quick ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted"}`}>All</Link>
                    {ENQUIRY_STATUSES.map((s) => (
                        <Link key={s} href={`/admin/investments/investors?view=enquiries&status=${s}`} className={`rounded-full border px-2.5 py-1 ${filter === s ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted"}`}>{ENQUIRY_STATUS_LABEL[s]}</Link>
                    ))}
                </div>
                <div className="overflow-x-auto rounded-lg border border-terminal-border">
                    <table className="w-full min-w-[860px] text-terminal-text">
                        <thead className="border-b border-terminal-border bg-terminal-surface"><tr><th className={th}>Received</th><th className={th}>Name</th><th className={th}>Category</th><th className={th}>Country</th><th className={th}>Status</th><th className={th}>Owner</th><th className={th}>Next follow-up</th></tr></thead>
                        <tbody className="divide-y divide-terminal-border">
                            {data.length === 0 && <tr><td className={`${td} text-terminal-muted`} colSpan={7}>No enquiries{filter ? ` with status “${ENQUIRY_STATUS_LABEL[filter]}”` : ""}.</td></tr>}
                            {data.map((e) => (
                                <tr key={e.id} className="hover:bg-terminal-surface/60">
                                    <td className={`${td} font-mono text-terminal-muted`}>{fmtDateTime(e.created_at)}</td>
                                    <td className={td}><Link className="text-terminal-gold hover:underline" href={`/admin/investments/investors/enquiries/${e.id}`}>{e.full_name}</Link><div className="text-[10px] text-terminal-muted">{e.email}</div></td>
                                    <td className={td}>{e.investor_category}</td>
                                    <td className={td}>{e.country}</td>
                                    <td className={td}><Pill tone={e.status === "received" ? "warn" : e.status === "closed" || e.status === "not_proceeding" ? "neutral" : "good"}>{ENQUIRY_STATUS_LABEL[e.status as keyof typeof ENQUIRY_STATUS_LABEL] || e.status}</Pill></td>
                                    <td className={`${td} text-terminal-muted`}>{e.owner_id ? owners[e.owner_id] || "Unknown" : "Unassigned"}</td>
                                    <td className={td}>{(() => { const f = followUpState(e.next_follow_up_on, today, e.status); return f === "none" || f === "closed" ? <span className="text-terminal-muted">—</span> : <span className={f === "overdue" ? "text-red-400" : f === "today" ? "text-terminal-gold" : "text-terminal-text"}>{e.next_follow_up_on}{f === "overdue" ? " (overdue)" : f === "today" ? " (today)" : ""}</span>; })()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className="mt-2 text-[10px] text-terminal-muted">Showing up to 200, newest first. Categories are self-declared and unverified.</p>
            </div>
        );
    }

    const filter = (VERIFICATION_STATUSES as readonly string[]).includes(status) ? status : "";
    const { data, error } = await listProfiles(filter || undefined);
    if (error) return <Unavailable />;
    const pendingDocs = await pendingDocumentCounts();
    return (
        <div>
            {tabs}
            <div className="mb-3 flex flex-wrap gap-1.5 text-[11px] font-mono">
                <Link href="/admin/investments/investors?view=profiles" className={`rounded-full border px-2.5 py-1 ${!filter ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted"}`}>All</Link>
                {VERIFICATION_STATUSES.map((s) => (
                    <Link key={s} href={`/admin/investments/investors?view=profiles&status=${s}`} className={`rounded-full border px-2.5 py-1 ${filter === s ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted"}`}>{VERIFICATION_LABEL[s]}</Link>
                ))}
            </div>
            <div className="overflow-x-auto rounded-lg border border-terminal-border">
                <table className="w-full min-w-[720px] text-terminal-text">
                    <thead className="border-b border-terminal-border bg-terminal-surface"><tr><th className={th}>Name</th><th className={th}>Category</th><th className={th}>Eligibility</th><th className={th}>Verification</th><th className={th}>Account</th><th className={th}>Documents to review</th></tr></thead>
                    <tbody className="divide-y divide-terminal-border">
                        {data.length === 0 && <tr><td className={`${td} text-terminal-muted`} colSpan={6}>No investor profiles yet. Create one from an enquiry.</td></tr>}
                        {data.map((p) => (
                            <tr key={p.id} className="hover:bg-terminal-surface/60">
                                <td className={td}><Link className="text-terminal-gold hover:underline" href={`/admin/investments/investors/profiles/${p.id}`}>{p.full_name}</Link><div className="text-[10px] text-terminal-muted">{p.email}</div></td>
                                <td className={td}>{p.investor_category}</td>
                                <td className={td}><Pill tone={p.eligibility_status === "eligible" ? "good" : p.eligibility_status === "not_eligible" ? "bad" : "neutral"}>{ELIGIBILITY_LABEL[p.eligibility_status as EligibilityStatus] || p.eligibility_status}</Pill></td>
                                <td className={td}><Pill tone={p.verification_status === "verified" ? "good" : p.verification_status === "rejected" || p.verification_status === "suspended" ? "bad" : "warn"}>{VERIFICATION_LABEL[p.verification_status as VerificationStatus] || p.verification_status}</Pill></td>
                                <td className={td}>{p.user_id ? "Linked" : "Not linked"}</td>
                                <td className={td}>{pendingDocs[p.id] ? <Pill tone="warn">{pendingDocs[p.id]} waiting</Pill> : <span className="text-terminal-muted">—</span>}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
