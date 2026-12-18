import { FUND_NAME, NotOperational, requireInvestor } from "@/components/investor/Gate";
import Table from "@/components/investments/admin/fa/Table";
import { myHoldingValue, myInterests } from "@/lib/investments/investor/server";
import { holdingsView } from "@/lib/investments/investor/state";
import { fmtDecimal } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

export default async function HoldingsPage() {
    const g = await requireInvestor();
    if (g.blocked) return <>{g.blocked}</>;
    const views = holdingsView(await myInterests());
    if (views[0].kind === "none") return <NotOperational />;
    const rows = await Promise.all(views.map(async (v) => (v.kind === "holding" ? { fundId: v.fundId, units: v.units, val: await myHoldingValue(g.profile.id, v.fundId) } : null)));
    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-terminal-text">Holdings</h1>
            <Table keyOf={(r) => r!.fundId} rows={rows.filter(Boolean)} cols={[
                { h: "Fund", render: () => FUND_NAME }, { h: "Units", align: "right", render: (r) => fmtDecimal(r!.units, 6) },
                { h: "NAV / unit", align: "right", render: (r) => (r!.val ? fmtDecimal(String(r!.val.nav_per_unit), 6) : "—") }, { h: "NAV date", render: (r) => r!.val?.nav_date || "—" },
                { h: "Value", align: "right", render: (r) => (r!.val ? `${fmtDecimal(String(r!.val.holding_value), 2)} ${r!.val.currency}` : "—") },
                { h: "Invested", align: "right", render: (r) => (r!.val?.invested != null ? fmtDecimal(String(r!.val.invested), 2) : "—") },
                { h: "Gain / loss", align: "right", render: (r) => (r!.val?.simple_gain != null ? fmtDecimal(String(r!.val.simple_gain), 2) : "—") },
            ]} />
            <p className="text-xs text-terminal-muted">Gain / loss is value minus the amount you subscribed. It is a simple figure, not a time-weighted or annualised return.</p>
        </div>
    );
}
