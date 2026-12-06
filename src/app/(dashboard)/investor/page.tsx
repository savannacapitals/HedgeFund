import Link from "next/link";
import { FUND_NAME, NotOperational, requireInvestor } from "@/components/investor/Gate";
import { myHoldingValue, myInterests, myNavSeries } from "@/lib/investments/investor/server";
import { holdingsView } from "@/lib/investments/investor/state";
import { fmtDecimal } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

export default async function InvestorOverview() {
    const g = await requireInvestor();
    if (g.blocked) return <>{g.blocked}</>;
    const views = holdingsView(await myInterests());
    const first = views[0];
    if (first.kind === "none") return <><Heading name={g.profile.full_name} /><NotOperational /></>;
    const vals = await Promise.all(views.map(async (v) => (v.kind === "holding" ? { v, val: await myHoldingValue(g.profile.id, v.fundId), nav: await myNavSeries(v.fundId) } : null)));
    return (
        <div className="space-y-6">
            <Heading name={g.profile.full_name} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {vals.filter(Boolean).map((x) => (
                    <div key={x!.v.kind === "holding" ? x!.v.fundId : ""} className="rounded border border-terminal-border bg-terminal-panel p-4">
                        <p className="text-[10px] font-mono uppercase tracking-wider text-terminal-muted">{FUND_NAME}</p>
                        <p className="mt-2 text-2xl font-bold text-terminal-text">{x!.val ? `${fmtDecimal(String(x!.val.holding_value), 2)} ${x!.val.currency}` : "—"}</p>
                        <p className="mt-1 text-[11px] text-terminal-muted">{x!.v.kind === "holding" ? fmtDecimal(x!.v.units, 6) : ""} units{x!.val ? ` · NAV per unit ${fmtDecimal(String(x!.val.nav_per_unit), 6)} at ${x!.val.nav_date}` : " · no published NAV yet"}</p>
                    </div>
                ))}
            </div>
            <p className="text-[11px] text-terminal-muted">Values are units × the latest published NAV per unit. <Link href="/investor/holdings" className="text-terminal-gold">Details</Link></p>
        </div>
    );
}
function Heading({ name }: { name: string }) {
    return <div><p className="mb-1 text-[10px] font-mono uppercase tracking-[0.2em] text-terminal-gold">Investor workspace</p><h1 className="text-xl font-bold text-terminal-text">{name}</h1></div>;
}
