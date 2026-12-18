import { NotOperational, requireInvestor } from "@/components/investor/Gate";
import Table from "@/components/investments/admin/fa/Table";
import { myInterests, myNavSeries, myPeriodReturn } from "@/lib/investments/investor/server";
import { fmtReturn, holdingsView } from "@/lib/investments/investor/state";
import { fmtDecimal } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

export default async function PerformancePage() {
    const g = await requireInvestor();
    if (g.blocked) return <>{g.blocked}</>;
    const views = holdingsView(await myInterests());
    const v = views[0];
    if (v.kind === "none") return <NotOperational />;
    const series = await myNavSeries(v.fundId);
    const first = series[0], last = series[series.length - 1];
    const ret = series.length >= 2 ? await myPeriodReturn(v.fundId, first.valuation_date, last.valuation_date) : null;
    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-terminal-text">Performance</h1>
            {series.length < 2 ? <p className="text-xs text-terminal-muted">At least two published NAV dates are needed before a return can be shown.</p> : (
                <p className="text-sm text-terminal-text">Change in NAV per unit, {first.valuation_date} to {last.valuation_date}: <b>{fmtReturn(ret?.period_return)}</b></p>
            )}
            <Table keyOf={(r) => r.valuation_date} rows={[...series].reverse()} empty="No published NAV yet." cols={[{ h: "Date", render: (r) => r.valuation_date }, { h: "NAV / unit", align: "right", render: (r) => `${fmtDecimal(String(r.nav_per_unit), 6)} ${r.functional_currency}` }]} />
            <p className="text-xs text-terminal-muted">Based on published NAV per unit only; subscriptions do not distort it. Past performance does not predict future results. No annualised figure is given.</p>
        </div>
    );
}
