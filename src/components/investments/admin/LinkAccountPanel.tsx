"use client";

import { useState } from "react";
import { Feedback, Section, btn, btnDanger, input, label, useAction } from "./ui";

export default function LinkAccountPanel({ profileId, linkedEmail, canLink }: { profileId: string; linkedEmail: string | null; canLink: boolean }) {
    const a = useAction();
    const [email, setEmail] = useState("");
    const [reason, setReason] = useState("");
    return (
        <Section title="Login account">
            {linkedEmail ? (
                <div className="grid gap-3">
                    <p className="text-xs text-terminal-text">Linked to <span className="font-mono">{linkedEmail}</span></p>
                    {canLink && (
                        <form onSubmit={(e) => { e.preventDefault(); a.run(`/api/admin/investments/profiles/${profileId}/unlink`, { reason }, { confirm: "Unlink this account? The investor will lose portal access.", success: "Unlinked." }); }} className="grid gap-2">
                            <label htmlFor="unlink-reason" className={label}>Reason (required)</label>
                            <input id="unlink-reason" className={input} value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} />
                            <div><button className={btnDanger} disabled={a.busy}>Unlink account</button></div>
                        </form>
                    )}
                </div>
            ) : canLink ? (
                <form onSubmit={(e) => { e.preventDefault(); a.run(`/api/admin/investments/profiles/${profileId}/link`, { email }, { confirm: `Link ${email} to this investor profile?`, success: "Linked." }); }} className="grid gap-3">
                    <p className="text-xs text-terminal-muted">Links the investor’s own Savanna login to this profile. The account email must match the profile email. The investor sees documents only once verified, and only those you publish.</p>
                    <div>
                        <label htmlFor="link-email" className={label}>Account email</label>
                        <input id="link-email" type="email" className={input} value={email} onChange={(e) => setEmail(e.target.value)} required />
                    </div>
                    <div><button className={btn} disabled={a.busy}>Link account</button></div>
                </form>
            ) : (
                <p className="text-xs text-terminal-muted">Not linked to a login account.</p>
            )}
            <Feedback error={a.error} notice={a.notice} />
        </Section>
    );
}
