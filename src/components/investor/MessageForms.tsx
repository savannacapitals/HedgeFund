"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MESSAGE_OFFICES, OFFICE_INFO, SAFETY_NOTE } from "@/lib/investments/messages";

const field = "w-full rounded border border-terminal-border bg-terminal-bg px-3 py-2 text-sm text-terminal-text outline-none focus:border-terminal-emerald";
const button = "rounded bg-terminal-emerald px-4 py-2 text-sm font-semibold text-terminal-bg hover:opacity-90 disabled:opacity-40";

async function post(body: unknown): Promise<{ ok: boolean; error?: string; id?: string }> {
    try {
        const res = await fetch("/api/investor/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const j = await res.json().catch(() => ({}));
        return res.ok ? { ok: true, id: j.id } : { ok: false, error: j.error || "Something went wrong. Please try again." };
    } catch {
        return { ok: false, error: "We could not reach the server. Check your connection and try again." };
    }
}

export function NewConversation({ investorId }: { investorId: string }) {
    const router = useRouter();
    const [office, setOffice] = useState<string>(MESSAGE_OFFICES[0]);
    const [subject, setSubject] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    return (
        <form className="space-y-3" onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true); setError("");
            const r = await post({ action: "open", investorId, office, subject, body: message });
            setBusy(false);
            if (!r.ok) return setError(r.error || "");
            setSubject(""); setMessage("");
            router.push(`/investor/messages?thread=${r.id}`);
            router.refresh();
        }}>
            <fieldset className="space-y-2">
                <legend className="mb-1 text-xs text-terminal-muted">Who should answer?</legend>
                {MESSAGE_OFFICES.map((o) => (
                    <label key={o} className="flex cursor-pointer items-start gap-2 text-sm text-terminal-text">
                        <input type="radio" name="office" value={o} checked={office === o} onChange={() => setOffice(o)} className="mt-1" />
                        <span>{OFFICE_INFO[o].label}<span className="block text-xs text-terminal-muted">{OFFICE_INFO[o].help}</span></span>
                    </label>
                ))}
            </fieldset>
            <label className="block text-xs text-terminal-muted">Subject<input className={`${field} mt-1`} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} required /></label>
            <label className="block text-xs text-terminal-muted">Message<textarea className={`${field} mt-1 min-h-28`} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} required /></label>
            <p className="text-xs text-terminal-muted">{SAFETY_NOTE}</p>
            {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
            <button className={button} disabled={busy || subject.trim().length < 3 || !message.trim()}>{busy ? "Sending" : "Send message"}</button>
        </form>
    );
}

export function ReplyForm({ threadId }: { threadId: string }) {
    const router = useRouter();
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    return (
        <form className="space-y-3" onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true); setError("");
            const r = await post({ action: "send", threadId, body: message });
            setBusy(false);
            if (!r.ok) return setError(r.error || "");
            setMessage("");
            router.refresh();
        }}>
            <label className="block text-xs text-terminal-muted">Your reply<textarea className={`${field} mt-1 min-h-24`} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} required /></label>
            <p className="text-xs text-terminal-muted">{SAFETY_NOTE}</p>
            {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
            <button className={button} disabled={busy || !message.trim()}>{busy ? "Sending" : "Send reply"}</button>
        </form>
    );
}
