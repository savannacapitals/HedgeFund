import Link from "next/link";
import { notFound } from "next/navigation";
import RequiredChecklist from "@/components/investor/RequiredChecklist";
import DocumentsPanel, { type DocView } from "@/components/investments/admin/DocumentsPanel";
import InvitePanel from "@/components/investments/admin/InvitePanel";
import LinkAccountPanel from "@/components/investments/admin/LinkAccountPanel";
import PipelineChecklist from "@/components/investments/admin/PipelineChecklist";
import { NoAccess, Unavailable } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import VerificationPanel from "@/components/investments/admin/VerificationPanel";
import { fmtDateTime } from "@/lib/investments/format";
import { getInvestmentAccess } from "@/lib/investments/permissions/server";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { nextAction, pipelineSteps } from "@/lib/investments/pipeline";
import { getProfileBundle, listInvitations, resolveActors } from "@/lib/investments/services/investorService";
import { DECISION_LABEL, ELIGIBILITY_LABEL, VERIFICATION_LABEL, type EligibilityStatus, type VerificationDecision, type VerificationStatus } from "@/lib/investments/workflow";

export const dynamic = "force-dynamic";
const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    if (!isUuid(id)) notFound();
    const a = await getInvestmentAccess();
    if (a.status !== "ok") return null;
    if (!can(a.access, "investor_profiles", "read")) return <NoAccess what="investor profiles" />;

    const { profile, events, documents, error } = await getProfileBundle(id);
    if (error) return <Unavailable />;
    if (!profile) notFound();

    const invitations = await listInvitations(id);
    const actors = await resolveActors([
        profile.user_id, ...invitations.map((i) => i.invited_by), profile.verified_by, profile.created_by,
        ...events.map((e) => e.decided_by), ...documents.flatMap((d) => [d.uploaded_by, d.reviewed_by]),
    ]);
    const label = (uid: string | null) => (uid ? actors[uid] || "Unknown" : "System");

    // Latest recommendation since the most recent start_review (mirrors the database rule).
    const lastStart = events.reduce((m, e) => (e.decision === "start_review" ? Math.max(m, e.id) : m), 0);
    const rec = [...events].reverse().find((e) => e.id > lastStart && (e.decision === "recommend_verify" || e.decision === "recommend_reject"));
    const lastRecommendation = rec ? { decision: rec.decision, by: label(rec.decided_by), mine: rec.decided_by === a.userId } : null;

    const docViews: DocView[] = documents.map((d) => ({
        id: d.id, document_type: d.document_type, title: d.title, original_filename: d.original_filename, size_bytes: Number(d.size_bytes),
        sha256: d.sha256, visibility: d.visibility, status: d.status, uploaded_at: d.uploaded_at, uploaded_by_label: label(d.uploaded_by),
        uploadedByMe: d.uploaded_by === a.userId, fromInvestor: !!profile.user_id && d.uploaded_by === profile.user_id, reviewed_by_label: d.reviewed_by ? label(d.reviewed_by) : null, review_note: d.review_note,
    }));
    const vStatus = profile.verification_status as VerificationStatus;
    const pipe = { enquiry: null, profile, acceptedDocuments: documents.filter((d) => d.status === "accepted").length };
    const blockedReason = vStatus === "rejected" || vStatus === "suspended" ? "A rejected or suspended profile cannot be invited." : null;

    return (
        <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
            <div className="grid content-start gap-4">
                <p className="text-xs"><Link href="/admin/investments/investors?view=profiles" className="text-terminal-muted hover:text-terminal-text">← All investor profiles</Link></p>
                <Section title="Investor profile" aside={<div className="flex gap-2"><Pill tone={vStatus === "verified" ? "good" : vStatus === "rejected" || vStatus === "suspended" ? "bad" : "warn"}>{VERIFICATION_LABEL[vStatus]}</Pill></div>}>
                    <h2 className="text-lg text-terminal-text">{profile.full_name}</h2>
                    <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                        <div><dt className="tabular-nums text-xs text-terminal-muted">Email</dt><dd className="text-terminal-text">{profile.email}</dd></div>
                        <div><dt className="tabular-nums text-xs text-terminal-muted">Country</dt><dd className="text-terminal-text">{profile.country}</dd></div>
                        <div><dt className="tabular-nums text-xs text-terminal-muted">Category (self-declared)</dt><dd className="text-terminal-text">{profile.investor_category}</dd></div>
                        <div><dt className="tabular-nums text-xs text-terminal-muted">Eligibility</dt><dd className="text-terminal-text">{ELIGIBILITY_LABEL[profile.eligibility_status as EligibilityStatus]}{profile.eligibility_basis ? ` — ${profile.eligibility_basis}` : ""}</dd></div>
                        <div><dt className="tabular-nums text-xs text-terminal-muted">Verified</dt><dd className="text-terminal-text">{profile.verified_at ? `${fmtDateTime(profile.verified_at)} by ${label(profile.verified_by)}` : "—"}</dd></div>
                        <div><dt className="tabular-nums text-xs text-terminal-muted">Created</dt><dd className="text-terminal-text">{fmtDateTime(profile.created_at)} by {label(profile.created_by)}</dd></div>
                    </dl>
                    {profile.source_enquiry_id && can(a.access, "enquiries", "read") && (
                        <p className="mt-3 text-xs"><Link className="text-terminal-gold hover:underline" href={`/admin/investments/investors/enquiries/${profile.source_enquiry_id}`}>View the original enquiry →</Link></p>
                    )}
                </Section>

                <Section title="Verification history">
                    {events.length === 0 ? <p className="text-xs text-terminal-muted">No decisions recorded yet.</p> : (
                        <ol className="space-y-3">
                            {events.map((e) => (
                                <li key={e.id} className="border-l-2 border-terminal-border pl-3">
                                    <p className="text-xs text-terminal-text">{DECISION_LABEL[e.decision as VerificationDecision] || e.decision} <span className="text-terminal-muted">→ {VERIFICATION_LABEL[e.to_status as VerificationStatus] || e.to_status}</span></p>
                                    {e.note && <p className="mt-0.5 whitespace-pre-wrap text-xs text-terminal-muted">{e.note}</p>}
                                    <p className="tabular-nums mt-0.5 text-xs text-terminal-muted">{label(e.decided_by)} · {fmtDateTime(e.created_at)}</p>
                                </li>
                            ))}
                        </ol>
                    )}
                </Section>

                <RequiredChecklist audience="staff" category={profile.investor_category} documents={docViews} />
                <div id="documents"><DocumentsPanel
                    profileId={profile.id}
                    documents={docViews}
                    canUpload={can(a.access, "investor_documents", "upload")}
                    canReview={can(a.access, "investor_documents", "review")}
                    canPublish={can(a.access, "investor_documents", "publish")}
                    canDownload={can(a.access, "investor_documents", "download")}
                /></div>
            </div>

            <div className="grid content-start gap-4">
                <PipelineChecklist steps={pipelineSteps(pipe)} action={nextAction(pipe)} profileId={profile.id} canUpdate={false} canCreateProfile={false} />
                <div id="verification"><span id="eligibility" /><VerificationPanel
                    profileId={profile.id}
                    status={vStatus}
                    eligibility={profile.eligibility_status as EligibilityStatus}
                    basis={profile.eligibility_basis}
                    canReview={can(a.access, "investor_verification", "review")}
                    canApprove={can(a.access, "investor_verification", "approve")}
                    lastRecommendation={lastRecommendation}
                /></div>
                <div id="login" className="grid gap-4">
                    <InvitePanel profileId={profile.id} email={profile.email} canInvite={can(a.access, "investor_profiles", "link")} linked={!!profile.user_id} blockedReason={blockedReason}
                        history={invitations.map((i) => ({ id: i.id, outcome: i.outcome, detail: i.detail, created_at: i.created_at, by: i.invited_by ? actors[i.invited_by] || "Unknown" : "System" }))} />
                    <LinkAccountPanel profileId={profile.id} linkedEmail={profile.user_id ? actors[profile.user_id] || "linked account" : null} canLink={can(a.access, "investor_profiles", "link")} />
                </div>
            </div>
        </div>
    );
}
