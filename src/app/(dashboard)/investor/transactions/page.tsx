import { NotOperational, requireInvestor } from "@/components/investor/Gate";
import Table from "@/components/investments/admin/fa/Table";
import { myRegister } from "@/lib/investments/investor/server";
import { fmtDateTime, fmtDecimal } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
    const g = await requireInvestor();
    if (g.blocked) return <>{g.blocked}</>;
    const rows = await myRegister();
    if (rows.length === 0) return <NotOperational />;
    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-terminal-text">Transactions</h1>
            <Table keyOf={(r) => String(r.id)} rows={rows} cols={[{ h: "Date", render: (r) => fmtDateTime(r.created_at) }, { h: "Type", render: () => "Units issued" }, { h: "Units", align: "right", render: (r) => fmtDecimal(r.units, 6) }, { h: "Unit price", align: "right", render: (r) => fmtDecimal(r.unit_price, 6) }, { h: "Amount", align: "right", render: (r) => `${fmtDecimal(r.amount, 2)} ${r.currency}` }]} />
            <p className="text-xs text-terminal-muted">Shows entries in the unit register for your account.</p>
        </div>
    );
}
