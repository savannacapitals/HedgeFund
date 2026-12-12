import { NotOperational, requireInvestor, FUND_NAME } from "@/components/investor/Gate";
import { myHoldingValue, myInterests } from "@/lib/investments/investor/server";
import { holdingsView } from "@/lib/investments/investor/state";
import { fmtDecimal } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

export default async function StatementsPage() {
    const g = await requireInvestor();
    if (g.blocked) return <>{g.blocked}</>;
    const views = holdingsView(await myInterests());
    const v = views[0];
    if (v.kind === "none") return <NotOperational />;
    const val = await myHoldingValue(g.profile.id, v.fundId);
    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-terminal-text">Account summary</h1>
            <div className="rounded-2xl border border-terminal-border bg-terminal-surface p-4 text-xs text-terminal-text print:border-0">
                <p className="font-semibold">{g.profile.full_name}</p><p className="text-terminal-muted">{FUND_NAME}</p>
                {val ? <dl className="mt-3 grid gap-1 sm:grid-cols-2"><div>As of NAV date: {val.nav_date}</div><div>Units: {fmtDecimal(String(val.units), 6)}</div><div>NAV per unit: {fmtDecimal(String(val.nav_per_unit), 6)} {val.currency}</div><div>Value: {fmtDecimal(String(val.holding_value), 2)} {val.currency}</div></dl> : <p className="mt-3 text-terminal-muted">No published NAV is available yet.</p>}
            </div>
            <p className="text-xs text-terminal-muted">This is a view generated from your records, not an official statement. Official statements issued by the fund appear under Documents.</p>
        </div>
    );
}
