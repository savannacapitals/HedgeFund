"use client";

import { useRef, useState } from "react";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABEL } from "@/lib/investments/workflow";
import { fmtBytes, fmtDateTime } from "@/lib/investments/format";
import { Feedback, Pill, Section, btn, btnPrimary, input, label, useAction } from "./ui";

export interface DocView {
    id: string; document_type: string; title: string; original_filename: string; size_bytes: number; sha256: string;
    visibility: string; status: string; uploaded_at: string; uploaded_by_label: string; uploadedByMe: boolean; fromInvestor?: boolean;
    reviewed_by_label: string | null; review_note: string | null;
}

export default function DocumentsPanel({
    profileId, documents, canUpload, canReview, canPublish, canDownload,
}: { profileId: string; documents: DocView[]; canUpload: boolean; canReview: boolean; canPublish: boolean; canDownload: boolean }) {
    const up = useAction();
    const act = useAction();
    const fileRef = useRef<HTMLInputElement>(null);
    const [title, setTitle] = useState("");
    const [type, setType] = useState("identity");
    const [rejecting, setRejecting] = useState<string | null>(null);
    const [rejectNote, setRejectNote] = useState("");

    async function upload(e: React.FormEvent) {
        e.preventDefault();
        const f = fileRef.current?.files?.[0];
        if (!f) return up.setError("Choose a file.");
        const fd = new FormData();
        fd.set("file", f);
        fd.set("title", title);
        fd.set("documentType", type);
        up.setError(null);
        up.setNotice(null);
        try {
            const res = await fetch(`/api/admin/investments/profiles/${profileId}/documents`, { method: "POST", body: fd });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.error || "Upload failed.");
            up.setNotice("Uploaded. It now needs review by a different person.");
            setTitle("");
            if (fileRef.current) fileRef.current.value = "";
            up.router.refresh();
        } catch (err: any) {
            up.setError(err.message);
        }
    }

    return (
        <Section title="Documents" aside={<span className="text-[10px] text-terminal-muted">Private storage. Not deletable.</span>}>
            {documents.length === 0 ? (
                <p className="text-xs text-terminal-muted">No documents uploaded.</p>
            ) : (
                <ul className="divide-y divide-terminal-border">
                    {documents.map((d) => (
                        <li key={d.id} className="py-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm text-terminal-text">{d.title}</span>
                                <Pill>{DOCUMENT_TYPE_LABEL[d.document_type as keyof typeof DOCUMENT_TYPE_LABEL] || d.document_type}</Pill>
                                <Pill tone={d.status === "accepted" ? "good" : d.status === "rejected" ? "bad" : "warn"}>{d.status.replace("_", " ")}</Pill>
                                {d.fromInvestor && <Pill tone="warn">sent by investor</Pill>}
                                <Pill tone={d.visibility === "investor_visible" ? "good" : "neutral"}>{d.visibility === "investor_visible" ? "shown to investor" : "internal only"}</Pill>
                            </div>
                            <p className="mt-1 break-all font-mono text-[10px] text-terminal-muted">
                                {d.original_filename} · {fmtBytes(d.size_bytes)} · uploaded {fmtDateTime(d.uploaded_at)} by {d.uploaded_by_label} · SHA-256 {d.sha256.slice(0, 16)}…
                            </p>
                            {d.status !== "pending_review" && d.reviewed_by_label && (
                                <p className="mt-0.5 text-[10px] text-terminal-muted">Reviewed by {d.reviewed_by_label}{d.review_note ? `: ${d.review_note}` : ""}</p>
                            )}
                            <div className="mt-2 flex flex-wrap gap-2">
                                {canDownload && <a className={btn} href={`/api/admin/investments/documents/${d.id}/download`}>Download</a>}
                                {canReview && d.status === "pending_review" && (
                                    d.uploadedByMe ? (
                                        <span className="text-[10px] text-terminal-muted">You uploaded this. A different person must review it.</span>
                                    ) : (
                                        <>
                                            <button className={btnPrimary} disabled={act.busy} onClick={() => act.run(`/api/admin/investments/documents/${d.id}/review`, { status: "accepted" }, { success: "Accepted." })}>Accept</button>
                                            <button className={btn} disabled={act.busy} onClick={() => setRejecting(rejecting === d.id ? null : d.id)}>Reject…</button>
                                        </>
                                    )
                                )}
                                {canPublish && d.status === "accepted" && (
                                    <button
                                        className={btn}
                                        disabled={act.busy}
                                        onClick={() => act.run(`/api/admin/investments/documents/${d.id}/visibility`, { visibility: d.visibility === "investor_visible" ? "internal_only" : "investor_visible" }, {
                                            confirm: d.visibility === "investor_visible" ? undefined : "Make this document visible to the investor once they are verified and linked?",
                                            success: "Visibility updated.",
                                        })}
                                    >
                                        {d.visibility === "investor_visible" ? "Hide from investor" : "Show to investor"}
                                    </button>
                                )}
                            </div>
                            {rejecting === d.id && (
                                <div className="mt-2 grid gap-2">
                                    <label htmlFor={`rej-${d.id}`} className={label}>Reason (required){d.fromInvestor ? " — the investor will see this reason" : ""}</label>
                                    <textarea id={`rej-${d.id}`} rows={2} className={input} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
                                    <div>
                                        <button className={btn} disabled={act.busy || rejectNote.trim().length < 3} onClick={async () => { if (await act.run(`/api/admin/investments/documents/${d.id}/review`, { status: "rejected", note: rejectNote }, { success: "Rejected." })) { setRejecting(null); setRejectNote(""); } }}>Confirm rejection</button>
                                    </div>
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            <Feedback error={act.error} notice={act.notice} />

            {canUpload && (
                <form onSubmit={upload} className="mt-5 grid gap-3 border-t border-terminal-border pt-4">
                    <h4 className="text-[11px] font-mono uppercase tracking-[.14em] text-terminal-muted">Upload a document</h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                            <label htmlFor="doc-title" className={label}>Title</label>
                            <input id="doc-title" className={input} value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} required />
                        </div>
                        <div>
                            <label htmlFor="doc-type" className={label}>Type</label>
                            <select id="doc-type" className={input} value={type} onChange={(e) => setType(e.target.value)}>
                                {DOCUMENT_TYPES.map((t) => <option key={t} value={t}>{DOCUMENT_TYPE_LABEL[t]}</option>)}
                            </select>
                        </div>
                    </div>
                    <div>
                        <label htmlFor="doc-file" className={label}>File (PDF, PNG or JPEG, up to 10 MB)</label>
                        <input id="doc-file" ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg" className={input} required />
                    </div>
                    <div><button className={btnPrimary}>Upload</button></div>
                    <Feedback error={up.error} notice={up.notice} />
                </form>
            )}
        </Section>
    );
}
