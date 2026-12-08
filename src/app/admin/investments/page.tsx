import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Pill } from "@/components/investments/admin/ui";
import { getInvestmentAccess } from "@/lib/investments/permissions/server";
import { can, ROLE_LABELS } from "@/lib/investments/permissions/investmentPermissions";
import { overviewCounts } from "@/lib/investments/services/investorService";
import { listCompliance, listRisks, todayUtc } from "@/lib/investments/services/reportService";
import { dueState } from "@/lib/investments/compliance";
import { reviewState } from "@/lib/investments/risk";

export const dynamic = "force-dynamic";

const LATER = [
    ["Fund activation", "Separate approval"],
];

export default async function InvestmentsOverview() {
    const a = await getInvestmentAccess();
    if (a.status !== "ok") return null; // layout has already handled these cases
    const canEnq = can(a.access, "enquiries", "read");
    const counts = canEnq ? await overviewCounts() : null;
    const comp = can(a.access, "compliance" as any, "read") ? await listCompliance() : null;
    const compOverdue = comp && !comp.error ? comp.data.filter((i: any) => dueState(i, todayUtc()) === "overdue").length : null;
    const risks = can(a.access, "risk" as any, "read") ? await listRisks() : null;
    const riskOverdue = risks && !risks.error ? risks.data.filter((i: any) => reviewState(i, todayUtc()) === "overdue").length : null;
    const riskUnreviewed = risks && !risks.error ? risks.data.filter((i: any) => i.status === "identified").length : null;
    const compAwaiting = comp && !comp.error ? comp.data.filter((i: any) => i.status === "submitted").length : null;
    const tile = (label: string, value: number | null, href: string) => (
        <Link href={href} className="block rounded-lg border border-terminal-border bg-terminal-surface p-5 hover:border-terminal-gold/50">
            <span className="block text-[10px] font-mono uppercase tracking-[.16em] text-terminal-muted">{label}</span>
            <span className="mt-2 block font-mono text-3xl tabular-nums text-terminal-text">{value === null ? "—" : value}</span>
        </Link>
    );
    return (
        <div className="space-y-6">
            <Card>
                <p className="text-[10px] font-mono uppercase tracking-[.16em] text-terminal-muted">Your investment roles</p>
                <div className="mt-2 flex flex-wrap gap-2">
                    {a.access.roles.map((r) => <Pill key={r} tone="warn">{ROLE_LABELS[r]}</Pill>)}
                </div>
                <p className="mt-3 text-xs text-terminal-muted">These are separate from your general site role. What you can do is decided by the database, not by this page.</p>
            </Card>

            {counts && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {tile("New enquiries", counts.received, "/admin/investments/investors?view=enquiries&status=received")}
                    {tile("Enquiries under review", counts.underReview, "/admin/investments/investors?view=enquiries&status=under_review")}
                    {tile("Verifications in review", counts.pendingVerification, "/admin/investments/investors?view=profiles&status=in_review")}
                    {tile("Documents awaiting review", counts.pendingDocs, "/admin/investments/investors?view=profiles")}
                </div>
            )}

            {comp && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {tile("Compliance tasks overdue", compOverdue, "/admin/investments/compliance?f=attention")}
                    {tile("Compliance awaiting sign-off", compAwaiting, "/admin/investments/compliance?f=submitted")}
                </div>
            )}

            {risks && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {tile("Risk reviews overdue", riskOverdue, "/admin/investments/risk?f=attention")}
                    {tile("Risks without a plan or decision", riskUnreviewed, "/admin/investments/risk?f=attention")}
                </div>
            )}

            <Card>
                <h3 className="text-sm font-semibold text-terminal-text">Not yet available</h3>
                <p className="mt-1 text-xs text-terminal-muted">These are not built yet. Funds, accounting, capital, portfolio, valuation, the strategy registry, compliance workflows and the risk register are now in the navigation above. Investors can upload their own verification documents. The fund is proposed, so everything recorded there is simulated and is not shown to investors.</p>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {LATER.map(([name, phase]) => (
                        <li key={name} className="flex items-center justify-between rounded border border-dashed border-terminal-border px-3 py-2 text-xs text-terminal-muted">
                            <span>{name}</span><span className="font-mono text-[10px]">{phase}</span>
                        </li>
                    ))}
                </ul>
            </Card>
        </div>
    );
}
