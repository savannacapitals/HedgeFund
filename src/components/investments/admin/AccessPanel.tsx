"use client";

import { useState } from "react";
import { ASSIGNABLE_ROLES, ROLE_LABELS } from "@/lib/investments/permissions/investmentPermissions";
import { Feedback, Section, btn, btnDanger, btnPrimary, input, label, useAction } from "./ui";

export function GrantForm() {
    const a = useAction();
    const [email, setEmail] = useState("");
    const [role, setRole] = useState<string>(ASSIGNABLE_ROLES[0]);
    return (
        <Section title="Grant an investment role">
            <form onSubmit={async (e) => { e.preventDefault(); if (await a.run("/api/admin/investments/access/grant", { email, role }, { success: "Role granted." })) setEmail(""); }} className="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
                <div><label htmlFor="g-email" className={label}>Staff member’s email</label><input id="g-email" type="email" className={input} value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
                <div><label htmlFor="g-role" className={label}>Role</label><select id="g-role" className={input} value={role} onChange={(e) => setRole(e.target.value)}>{ASSIGNABLE_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select></div>
                <button className={btnPrimary} disabled={a.busy}>Grant</button>
            </form>
            <Feedback error={a.error} notice={a.notice} />
            <p className="mt-2 text-[10px] text-terminal-muted">You cannot grant roles to yourself. Every grant and revocation is written to the audit log.</p>
        </Section>
    );
}

export function RevokeButton({ assignmentId, label: who }: { assignmentId: string; label: string }) {
    const a = useAction();
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState("");
    if (!open) return <button className={btn} onClick={() => setOpen(true)}>Revoke…</button>;
    return (
        <form onSubmit={async (e) => { e.preventDefault(); await a.run("/api/admin/investments/access/revoke", { assignmentId, reason }, { confirm: `Revoke ${who}?`, success: "Revoked." }); }} className="grid gap-2">
            <input aria-label="Reason" placeholder="Reason (required)" className={input} value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} />
            <div className="flex gap-2"><button className={btnDanger} disabled={a.busy}>Confirm</button><button type="button" className={btn} onClick={() => setOpen(false)}>Cancel</button></div>
            <Feedback error={a.error} notice={null} />
        </form>
    );
}
