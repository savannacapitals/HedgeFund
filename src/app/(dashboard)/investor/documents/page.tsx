import { Empty, requireInvestor } from "@/components/investor/Gate";
import Table from "@/components/investments/admin/fa/Table";
import { myDocuments } from "@/lib/investments/investor/server";
import { fmtBytes, fmtDateTime } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
    const g = await requireInvestor();
    if (g.blocked) return <>{g.blocked}</>;
    const docs = await myDocuments();
    if (docs.length === 0) return <Empty title="No documents yet"><p>Documents the fund shares with you will appear here.</p></Empty>;
    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-terminal-text">Documents</h1>
            <Table keyOf={(r) => r.id} rows={docs} cols={[{ h: "Title", render: (r) => r.title }, { h: "Type", render: (r) => String(r.document_type).replace(/_/g, " ") }, { h: "Size", render: (r) => fmtBytes(r.size_bytes) }, { h: "Added", render: (r) => fmtDateTime(r.uploaded_at) }, { h: "", render: (r) => <a className="text-terminal-emerald" href={`/api/investor/documents/${r.id}/download`}>Download</a> }]} />
        </div>
    );
}
