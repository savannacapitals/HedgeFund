"use client";

import { useState } from "react";
import Link from "next/link";
import { ENQUIRY_STATUS_LABEL, NOTE_REQUIRED_FOR, type EnquiryStatus } from "@/lib/investments/workflow";
import { Feedback, Section, btn, btnPrimary, input, label, useAction } from "./ui";

export default function EnquiryActions({
    enquiryId, status, nextStatuses, canUpdate, profileId, canCreateProfile,
}: {
    enquiryId: string; status: EnquiryStatus; nextStatuses: EnquiryStatus[]; canUpdate: boolean;
    profileId: string | null; canCreateProfile: boolean;
}) {
    const move = useAction();
    const note = useAction();
    const prof = useAction();
    const [target, setTarget] = useState<EnquiryStatus | "">("");
    const [moveNote, setMoveNote] = useState("");
    const [text, setText] = useState("");
    const noteRequired = target !== "" && NOTE_REQUIRED_FOR.includes(target);

    return (
        <div className="grid gap-4">
            {canUpdate && (
                <Section title="Status">
                    {nextStatuses.length === 0 ? (
                        <p className="text-xs text-terminal-muted">“{ENQUIRY_STATUS_LABEL[status]}” is final. No further changes are possible.</p>
                    ) : (
                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();
                                if (!target) return;
                                const ok = await move.run(`/api/admin/investments/enquiries/${enquiryId}/status`, { status: target, note: moveNote }, { success: "Status updated." });
                                if (ok) { setTarget(""); setMoveNote(""); }
                            }}
                            className="grid gap-3"
                        >
                            <div>
                                <label htmlFor="move-to" className={label}>Move to</label>
                                <select id="move-to" className={input} value={target} onChange={(e) => setTarget(e.target.value as EnquiryStatus)} required>
                                    <option value="">Choose…</option>
                                    {nextStatuses.map((s) => <option key={s} value={s}>{ENQUIRY_STATUS_LABEL[s]}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="move-note" className={label}>Note {noteRequired ? "(required)" : "(optional)"}</label>
                                <textarea id="move-note" rows={2} maxLength={2000} className={input} value={moveNote} onChange={(e) => setMoveNote(e.target.value)} required={noteRequired} />
                            </div>
                            <div><button className={btnPrimary} disabled={move.busy || !target}>{move.busy ? "Saving…" : "Update status"}</button></div>
                            <Feedback error={move.error} notice={move.notice} />
                        </form>
                    )}
                </Section>
            )}

            {canUpdate && (
                <Section title="Add a note">
                    <form
                        onSubmit={async (e) => {
                            e.preventDefault();
                            const ok = await note.run(`/api/admin/investments/enquiries/${enquiryId}/notes`, { body: text }, { success: "Note added." });
                            if (ok) setText("");
                        }}
                        className="grid gap-3"
                    >
                        <label htmlFor="note-body" className="sr-only">Note</label>
                        <textarea id="note-body" rows={3} maxLength={2000} className={input} value={text} onChange={(e) => setText(e.target.value)} required />
                        <div><button className={btn} disabled={note.busy || !text.trim()}>Add note</button></div>
                        <Feedback error={note.error} notice={note.notice} />
                    </form>
                    <p className="mt-2 text-[10px] text-terminal-muted">Notes are permanent and cannot be edited or deleted.</p>
                </Section>
            )}

            <Section title="Investor profile">
                {profileId ? (
                    <Link href={`/admin/investments/investors/profiles/${profileId}`} className="text-xs text-terminal-gold hover:underline">Open investor profile →</Link>
                ) : canCreateProfile ? (
                    <div>
                        <p className="mb-3 text-xs text-terminal-muted">Creates an investor profile from this enquiry’s details. It does not verify anyone or create an account.</p>
                        <button
                            className={btn}
                            disabled={prof.busy}
                            onClick={() => prof.run(`/api/admin/investments/enquiries/${enquiryId}/profile`, {}, { onDone: (j) => prof.router.push(`/admin/investments/investors/profiles/${j.profileId}`) })}
                        >
                            {prof.busy ? "Creating…" : "Create investor profile"}
                        </button>
                        <Feedback error={prof.error} notice={prof.notice} />
                    </div>
                ) : (
                    <p className="text-xs text-terminal-muted">No profile yet.</p>
                )}
            </Section>
        </div>
    );
}
