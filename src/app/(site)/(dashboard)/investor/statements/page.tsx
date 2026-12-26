import { NotOperational, requireInvestor, FUND_NAME } from "@/components/investor/Gate";
import { myAccount, myHoldingValue, myInterests } from "@/lib/investments/investor/server";
import { accountView } from "@/lib/investments/investor/accountView";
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
    const account = await myAccount(g.profile.id, v.fundId);
    const acct = accountView(account);
    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-terminal-text">Account summary</h1>
            <div className="rounded-2xl border border-terminal-border bg-terminal-surface p-4 text-xs text-terminal-text print:border-0">
                <p className="font-semibold">{g.profile.full_name}</p><p className="text-terminal-muted">{FUND_NAME}</p>
                {acct.kind === "net" ? (
                    <>
                        <p className="mt-1 text-terminal-muted">{acct.tier}</p>
                        <dl className="mt-3 grid gap-1 sm:grid-cols-2"><div>As of: {acct.navDate}</div><div>Units: {fmtDecimal(acct.units, 6)}</div><div>Value before fees: {fmtDecimal(acct.gross, 2)} {acct.currency}</div><div>Fees to date: {fmtDecimal(acct.fees, 2)} {acct.currency}</div><div className="font-semibold">Value: {fmtDecimal(acct.net, 2)} {acct.currency}</div></dl>
                        <div className="mt-4 overflow-x-auto">
                            <table className="w-full text-left">
                                <thead><tr className="text-terminal-muted"><th className="py-1 pr-3 font-normal">Valuation date</th><th className="py-1 pr-3 text-right font-normal">NAV / unit</th><th className="py-1 pr-3 text-right font-normal">Value before fees</th><th className="py-1 pr-3 text-right font-normal">Management fee</th><th className="py-1 pr-3 text-right font-normal">Performance fee</th><th className="py-1 text-right font-normal">Value</th></tr></thead>
                                <tbody>{[...account.periods].reverse().map((p) => (
                                    <tr key={String(p.valuation_date)} className="border-t border-terminal-border tabular-nums">
                                        <td className="py-1 pr-3">{String(p.valuation_date)}</td><td className="py-1 pr-3 text-right">{fmtDecimal(String(p.nav_per_unit), 6)}</td><td className="py-1 pr-3 text-right">{fmtDecimal(String(p.gross_value), 2)}</td>
                                        <td className="py-1 pr-3 text-right">{fmtDecimal(String(p.management_fee), 2)}</td><td className="py-1 pr-3 text-right">{fmtDecimal(String(p.performance_fee), 2)}</td><td className="py-1 text-right">{fmtDecimal(String(p.net_value), 2)}</td>
                                    </tr>))}</tbody>
                            </table>
                        </div>
                    </>
                ) : acct.kind === "pending" ? <p className="mt-3 text-terminal-muted">Your value will appear once the next valuation and fees are published.</p>
                : val ? <dl className="mt-3 grid gap-1 sm:grid-cols-2"><div>As of NAV date: {val.nav_date}</div><div>Units: {fmtDecimal(String(val.units), 6)}</div><div>NAV per unit: {fmtDecimal(String(val.nav_per_unit), 6)} {val.currency}</div><div>Value: {fmtDecimal(String(val.holding_value), 2)} {val.currency}</div></dl> : <p className="mt-3 text-terminal-muted">No published NAV is available yet.</p>}
            </div>
            <p className="text-xs text-terminal-muted">This is a view generated from your records, not an official statement. Official statements issued by the fund appear under Documents.</p>
        </div>
    );
}
