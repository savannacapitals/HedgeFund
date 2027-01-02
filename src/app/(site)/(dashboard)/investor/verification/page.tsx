import Link from "next/link";
import { redirect } from "next/navigation";
import UploadForm from "@/components/investor/UploadForm";
import RequiredChecklist from "@/components/investor/RequiredChecklist";
import { requiredTypes } from "@/lib/investments/investor/requiredDocuments";
import { Empty } from "@/components/investor/Gate";
import Table from "@/components/investments/admin/fa/Table";
import { adminPreview } from "@/components/investor/Gate";
import { getInvestorSession, myCategory, myUploads } from "@/lib/investments/investor/server";
import { VERIFICATION_COPY } from "@/lib/investments/investor/state";
import { INVESTOR_UPLOAD_LABEL, canOfferUpload, uploadStatusCopy, type InvestorUploadType } from "@/lib/investments/investor/uploads";
import { fmtBytes, fmtDateTime } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

const TONE = { good: "text-emerald-400", bad: "text-red-400", warn: "text-terminal-emerald" } as const;

/** Reachable by a linked investor BEFORE verification (unlike the data pages), because this is where verification is completed. */
export default async function VerificationPage() {
    const s = await getInvestorSession();
    if (s.status === "anonymous") redirect("/login");
    if (s.status === "unavailable") return <Empty title="Temporarily unavailable"><p>We could not load your records. Please try again shortly.</p></Empty>;
    if (s.state.kind === "not_linked") {
        const preview = await adminPreview();
        if (preview) return <>{preview}</>;
    }
    if (s.state.kind === "not_linked") return <Empty title="No investor profile yet"><p>This login is not linked to an investor profile. Investor access is by invitation.</p><p><Link className="text-terminal-emerald" href="/investments">About the fund</Link></p></Empty>;

    const profile = s.state.profile;
    const [uploads, category] = await Promise.all([myUploads(s.userId), myCategory(s.userId)]);
    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-semibold tracking-[-0.03em] text-terminal-text">Verification</h1>
                <p className="mt-1 text-xs text-terminal-muted">{profile.verification_status === "verified" ? "You are verified." : VERIFICATION_COPY[profile.verification_status] || "Your verification is not complete."} Documents you send here are reviewed by our team; nothing is shown to other investors.</p>
            </div>
            <RequiredChecklist category={category} documents={uploads as never[]} />
            {canOfferUpload(profile.verification_status)
                ? <UploadForm required={requiredTypes(category)} />
                : <Empty title="Sending documents is closed"><p>Documents cannot be sent for this profile. Please contact us.</p></Empty>}
            <section className="space-y-2">
                <h2 className="text-sm font-bold text-terminal-text">Documents you have sent</h2>
                {uploads.length === 0 ? <p className="text-xs text-terminal-muted">Nothing sent yet.</p> : (
                    <Table keyOf={(r) => r.id} rows={uploads} cols={[
                        { h: "Title", render: (r) => r.title },
                        { h: "Type", render: (r) => INVESTOR_UPLOAD_LABEL[r.document_type as InvestorUploadType] || String(r.document_type).replace(/_/g, " ") },
                        { h: "Size", render: (r) => fmtBytes(r.size_bytes) },
                        { h: "Sent", render: (r) => fmtDateTime(r.uploaded_at) },
                        { h: "Status", render: (r) => { const c = uploadStatusCopy(r as { status: string; review_note?: string | null }); return <span className={TONE[c.tone]}>{c.label}{c.detail ? <span className="block text-xs text-terminal-muted">{c.detail}</span> : null}</span>; } },
                    ]} />
                )}
            </section>
        </div>
    );
}
