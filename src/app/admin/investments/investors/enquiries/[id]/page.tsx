import Link from "next/link";
import { notFound } from "next/navigation";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import PipelineChecklist from "@/components/investments/admin/PipelineChecklist";
import EnquiryActions from "@/components/investments/admin/EnquiryActions";
import { NoAccess, Unavailable } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import { fmtDateTime } from "@/lib/investments/format";
import { getInvestmentAccess } from "@/lib/investments/permissions/server";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { followUpState, nextAction, pipelineSteps } from "@/lib/investments/pipeline";
import { getEnquiry, getProfileBundle, listStaffOwners, resolveActors } from "@/lib/investments/services/investorService";
import { ENQUIRY_STATUS_LABEL, ENQUIRY_TRANSITIONS, isEnquiryStatus } from "@/lib/investments/workflow";

export const dynamic = "force-dynamic";
const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

function Row({ k, v }: { k: string; v: React.ReactNode }) {
    return (
        <div className="grid gap-1 py-2 sm:grid-cols-[10rem_1fr]">
            <dt className="text-[10px] font-mono uppercase tracking-[.14em] text-terminal-muted">{k}</dt>
            <dd className="break-words text-xs text-terminal-text">{v || "—"}</dd>
        </div>
    );
}

export default async function EnquiryPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    if (!isUuid(id)) notFound();
    const a = await getInvestmentAccess();
    if (a.status !== "ok") return null;
    if (!can(a.access, "enquiries", "read")) return <NoAccess what="investor enquiries" />;

    const { enquiry, notes, error } = await getEnquiry(id);
    if (error) return <Unavailable />;
    if (!enquiry) notFound();
    const actors = await resolveActors([enquiry.status_changed_by, enquiry.owner_id, ...notes.map((n) => n.author_id)]);
    const bundle = enquiry.investor_profile_id && can(a.access, "investor_profiles", "read") ? await getProfileBundle(enquiry.investor_profile_id) : null;
    const pipe = { enquiry, profile: bundle?.profile || null, acceptedDocuments: (bundle?.documents || []).filter((d) => d.status === "accepted").length };
    const owners = can(a.access, "enquiries", "update") ? await listStaffOwners() : [];
    const today = new Date().toISOString().slice(0, 10);
    const fu = followUpState(enquiry.next_follow_up_on, today, enquiry.status);
    const status = isEnquiryStatus(enquiry.status) ? enquiry.status : "received";

    return (
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
            <div className="grid content-start gap-4">
                <p className="text-xs"><Link href="/admin/investments/investors?view=enquiries" className="text-terminal-muted hover:text-terminal-text">← All enquiries</Link></p>
                <Section title="Enquiry" aside={<Pill tone="warn">{ENQUIRY_STATUS_LABEL[status]}</Pill>}>
                    <dl className="divide-y divide-terminal-border">
                        <Row k="Name" v={enquiry.full_name} />
                        <Row k="Email" v={<a className="text-terminal-gold hover:underline" href={`mailto:${enquiry.email}`}>{enquiry.email}</a>} />
                        <Row k="Country" v={enquiry.country} />
                        <Row k="Category" v={`${enquiry.investor_category} (self-declared, unverified)`} />
                        <Row k="Interests" v={enquiry.investment_interests.join(", ")} />
                        <Row k="Indicative capacity" v={enquiry.indicative_capacity} />
                        <Row k="Received" v={fmtDateTime(enquiry.created_at)} />
                        <Row k="Source" v={enquiry.source.replace("_", " ")} />
                        <Row k="Owner" v={enquiry.owner_id ? actors[enquiry.owner_id] || "Unknown" : "Unassigned"} />
                        <Row k="Last contact" v={enquiry.last_contacted_at ? fmtDateTime(enquiry.last_contacted_at) : "Not yet"} />
                        <Row k="Next follow-up" v={enquiry.next_follow_up_on ? <span className={fu === "overdue" ? "text-red-400" : fu === "today" ? "text-terminal-gold" : ""}>{enquiry.next_follow_up_on}{fu === "overdue" ? " (overdue)" : fu === "today" ? " (today)" : ""}</span> : "Not set"} />
                        <Row k="Last status change" v={enquiry.status_changed_at ? `${fmtDateTime(enquiry.status_changed_at)} by ${actors[enquiry.status_changed_by || ""] || "—"}` : null} />
                    </dl>
                    {enquiry.message && (
                        <div className="mt-4">
                            <p className="mb-1 text-[10px] font-mono uppercase tracking-[.14em] text-terminal-muted">Message</p>
                            <p className="whitespace-pre-wrap rounded border border-terminal-border bg-terminal-bg p-3 text-xs leading-6 text-terminal-text">{enquiry.message}</p>
                        </div>
                    )}
                </Section>
                <Section title={`Notes (${notes.length})`}>
                    {notes.length === 0 ? <p className="text-xs text-terminal-muted">No notes yet.</p> : (
                        <ul className="space-y-3">
                            {notes.map((n) => (
                                <li key={n.id} className="rounded border border-terminal-border bg-terminal-bg p-3">
                                    <p className="whitespace-pre-wrap text-xs leading-6 text-terminal-text">{n.body}</p>
                                    <p className="mt-1 font-mono text-[10px] text-terminal-muted">{actors[n.author_id || ""] || "Unknown"} · {fmtDateTime(n.created_at)}</p>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>
            </div>
            <div className="grid content-start gap-4">
            <PipelineChecklist steps={pipelineSteps(pipe)} action={nextAction(pipe)} enquiryId={enquiry.id} profileId={enquiry.investor_profile_id} canUpdate={can(a.access, "enquiries", "update")} canCreateProfile={can(a.access, "investor_profiles", "create")} />
            {can(a.access, "enquiries", "update") && !["closed", "not_proceeding"].includes(enquiry.status) && (
                <Section title="Follow-up">
                    <div className="grid gap-5">
                        <div>
                            <p className="mb-2 text-[10px] font-mono uppercase tracking-[.14em] text-terminal-muted">Log a contact</p>
                            <ActionForm action="log_enquiry_contact" hidden={{ id: enquiry.id }} defaults={{ channel: "email" }} submitLabel="Log contact" />
                        </div>
                        <div className="border-t border-terminal-border pt-4">
                            <p className="mb-2 text-[10px] font-mono uppercase tracking-[.14em] text-terminal-muted">Owner and next follow-up</p>
                            <ActionForm action="set_enquiry_follow_up" hidden={{ id: enquiry.id }} selects={{ owner: owners.map((o) => ({ value: o.id, label: o.email })) }}
                                defaults={{ owner: enquiry.owner_id || "", nextFollowUp: enquiry.next_follow_up_on || "" }} />
                        </div>
                    </div>
                </Section>
            )}
            <EnquiryActions
                enquiryId={enquiry.id}
                status={status}
                nextStatuses={[...ENQUIRY_TRANSITIONS[status]]}
                canUpdate={can(a.access, "enquiries", "update")}
                profileId={enquiry.investor_profile_id}
                canCreateProfile={can(a.access, "investor_profiles", "create")}
            />
            </div>
        </div>
    );
}
