import { FUND_NAME, NotOperational, requireInvestor } from "@/components/investor/Gate";
import Table from "@/components/investments/admin/fa/Table";
import { myAccount, myHoldingValue, myInterests } from "@/lib/investments/investor/server";
import { accountView } from "@/lib/investments/investor/accountView";
import { holdingsView } from "@/lib/investments/investor/state";
import { fmtDecimal } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

export default async function HoldingsPage() {
    const g = await requireInvestor();
    if (g.blocked) return <>{g.blocked}</>;
    const views = holdingsView(await myInterests());
    if (views[0].kind === "none") return <NotOperational />;
    const rows = await Promise.all(views.map(async (v) => (v.kind === "holding" ? { fundId: v.fundId, units: v.units, val: await myHoldingValue(g.profile.id, v.fundId), acct: accountView(await myAccount(g.profile.id, v.fundId)) } : null)));
    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-terminal-text">Holdings</h1>
            <Table keyOf={(r) => r!.fundId} rows={rows.filter(Boolean)} cols={[
                { h: "Fund", render: (r) => (r!.acct.kind === "net" ? `${FUND_NAME} · ${r!.acct.tier}` : FUND_NAME) },
                { h: "Units", align: "right", render: (r) => fmtDecimal(r!.units, 6) },
                { h: "NAV / unit", align: "right", render: (r) => (r!.acct.kind === "net" ? fmtDecimal(r!.acct.navPerUnit, 6) : r!.acct.kind === "gross" && r!.val ? fmtDecimal(String(r!.val.nav_per_unit), 6) : "—") },
                { h: "As of", render: (r) => (r!.acct.kind === "net" ? r!.acct.navDate : r!.acct.kind === "gross" ? r!.val?.nav_date || "—" : "—") },
                { h: "Value before fees", align: "right", render: (r) => (r!.acct.kind === "net" ? fmtDecimal(r!.acct.gross, 2) : "—") },
                { h: "Fees to date", align: "right", render: (r) => (r!.acct.kind === "net" ? fmtDecimal(r!.acct.fees, 2) : "—") },
                { h: "Value", align: "right", render: (r) => (r!.acct.kind === "net" ? `${fmtDecimal(r!.acct.net, 2)} ${r!.acct.currency}` : r!.acct.kind === "gross" && r!.val ? `${fmtDecimal(String(r!.val.holding_value), 2)} ${r!.val.currency}` : "—") },
                { h: "Invested", align: "right", render: (r) => (r!.acct.kind === "net" ? (r!.acct.invested != null ? fmtDecimal(r!.acct.invested, 2) : "—") : r!.acct.kind === "gross" && r!.val?.invested != null ? fmtDecimal(String(r!.val.invested), 2) : "—") },
                { h: "Gain / loss", align: "right", render: (r) => (r!.acct.kind === "net" ? (r!.acct.gain != null ? fmtDecimal(r!.acct.gain, 2) : "—") : r!.acct.kind === "gross" && r!.val?.simple_gain != null ? fmtDecimal(String(r!.val.simple_gain), 2) : "—") },
            ]} />
            {rows.some((r) => r && r.acct.kind === "pending") && <p className="text-xs text-terminal-muted">Your value will appear once the next valuation and fees are published.</p>}
            <p className="text-xs text-terminal-muted">Value is after your management and performance fees. Gain / loss is value minus the amount you subscribed. It is a simple figure, not a time-weighted or annualised return.</p>
        </div>
    );
}
