"use client";

import { useState } from "react";
import { fmtDateTime } from "@/lib/investments/format";
import { Feedback, Section, btnPrimary, useAction } from "./ui";

export interface InvitationView { id: string; outcome: string; detail: string | null; created_at: string; by: string }
const OUTCOME: Record<string, string> = { sent: "Email sent", account_exists_linked: "Existing login linked", failed: "Failed" };

export default function InvitePanel({ profileId, email, canInvite, linked, blockedReason, history }: {
    profileId: string; email: string; canInvite: boolean; linked: boolean; blockedReason: string | null; history: InvitationView[];
}) {
    const a = useAction();
    const [msg, setMsg] = useState<string | null>(null);
    return (
        <Section title="Portal invitation">
            {linked ? (
                <p className="text-xs text-terminal-text">This investor already has a linked login.</p>
            ) : !canInvite ? (
                <p className="text-xs text-terminal-muted">You do not have permission to invite investors.</p>
            ) : blockedReason ? (
                <p className="text-xs text-terminal-muted">{blockedReason}</p>
            ) : (
                <div className="grid gap-3">
                    <p className="text-xs text-terminal-muted">Sends an invitation email to <span className="font-mono text-terminal-text">{email}</span>. The investor chooses their own password from the link, and their login is linked to this profile automatically. Inviting does not verify them.</p>
                    <div><button className={btnPrimary} disabled={a.busy} onClick={() => { setMsg(null); a.run(`/api/admin/investments/profiles/${profileId}/invite`, {}, { confirm: `Send a portal invitation to ${email}?`, success: "Done.", onDone: (j) => setMsg(j.message || null) }); }}>{a.busy ? "Sending…" : history.some((h) => h.outcome === "sent") ? "Send again" : "Send invitation"}</button></div>
                </div>
            )}
            {msg && <p className="mt-3 rounded border border-terminal-emerald/30 bg-terminal-emerald/10 px-3 py-2 text-xs text-terminal-emerald">{msg}</p>}
            <Feedback error={a.error} notice={null} />
            {history.length > 0 && (
                <ul className="mt-4 space-y-1 border-t border-terminal-border pt-3">
                    {history.map((h) => <li key={h.id} className="text-[11px] text-terminal-muted"><span className={h.outcome === "failed" ? "text-red-400" : "text-terminal-text"}>{OUTCOME[h.outcome] || h.outcome}</span> · {fmtDateTime(h.created_at)} · {h.by}{h.detail ? ` · ${h.detail}` : ""}</li>)}
                </ul>
            )}
        </Section>
    );
}
