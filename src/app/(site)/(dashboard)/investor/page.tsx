import Link from "next/link";
import { FUND_NAME, NotOperational, requireInvestor } from "@/components/investor/Gate";
import { myAccount, myHoldingValue, myInterests, myNavSeries } from "@/lib/investments/investor/server";
import { accountView } from "@/lib/investments/investor/accountView";
import { holdingsView } from "@/lib/investments/investor/state";
import { fmtDecimal } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

export default async function InvestorOverview() {
    const g = await requireInvestor();
    if (g.blocked) return <>{g.blocked}</>;
    const views = holdingsView(await myInterests());
    const first = views[0];
    if (first.kind === "none") return <><Heading name={g.profile.full_name} /><NotOperational /></>;
    const vals = await Promise.all(views.map(async (v) => (v.kind === "holding" ? { v, val: await myHoldingValue(g.profile.id, v.fundId), nav: await myNavSeries(v.fundId), acct: accountView(await myAccount(g.profile.id, v.fundId)) } : null)));
    return (
        <div className="space-y-6">
            <Heading name={g.profile.full_name} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {vals.filter(Boolean).map((x) => (
                    <div key={x!.v.kind === "holding" ? x!.v.fundId : ""} className="rounded-2xl border border-terminal-border bg-terminal-surface p-4">
                        <p className="text-xs text-terminal-muted">{FUND_NAME}</p>
                        {x!.acct.kind === "net" ? (
                            <>
                                <p className="mt-2 text-3xl font-semibold tracking-[-0.02em] tabular-nums text-terminal-text">{`${fmtDecimal(x!.acct.net, 2)} ${x!.acct.currency}`}</p>
                                <p className="mt-1 text-xs text-terminal-muted">{x!.acct.tier} · {fmtDecimal(x!.acct.units, 6)} units</p>
                                <p className="mt-1 text-xs text-terminal-muted">Value before fees {fmtDecimal(x!.acct.gross, 2)} · fees to date {fmtDecimal(x!.acct.fees, 2)} · as of {x!.acct.navDate}</p>
                            </>
                        ) : x!.acct.kind === "pending" ? (
                            <>
                                <p className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-terminal-text">—</p>
                                <p className="mt-1 text-xs text-terminal-muted">{x!.v.kind === "holding" ? fmtDecimal(x!.v.units, 6) : ""} units · your value appears once the next valuation is published</p>
                            </>
                        ) : (
                            <>
                                <p className="mt-2 text-3xl font-semibold tracking-[-0.02em] tabular-nums text-terminal-text">{x!.val ? `${fmtDecimal(String(x!.val.holding_value), 2)} ${x!.val.currency}` : "—"}</p>
                                <p className="mt-1 text-xs text-terminal-muted">{x!.v.kind === "holding" ? fmtDecimal(x!.v.units, 6) : ""} units{x!.val ? ` · NAV per unit ${fmtDecimal(String(x!.val.nav_per_unit), 6)} at ${x!.val.nav_date}` : " · no published NAV yet"}</p>
                            </>
                        )}
                    </div>
                ))}
            </div>
            <p className="text-xs text-terminal-muted">Values come from the latest published valuation, after your tier\u2019s management and performance fees. <Link href="/investor/holdings" className="text-terminal-emerald">Details</Link></p>
        </div>
    );
}
function Heading({ name }: { name: string }) {
    return <div><h1 className="text-3xl font-semibold tracking-[-0.03em] text-terminal-text">{name}</h1></div>;
}
