"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { INVESTOR_UPLOAD_LABEL, INVESTOR_UPLOAD_TYPES } from "@/lib/investments/investor/uploads";

const field = "w-full rounded-2xl border border-terminal-border bg-terminal-surface px-3 py-2 text-xs text-terminal-text";

export default function UploadForm({ required = [] }: { required?: string[] }) {
    const router = useRouter();
    const fileRef = useRef<HTMLInputElement>(null);
    const [title, setTitle] = useState("");
    const [type, setType] = useState<string>("identity");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        const f = fileRef.current?.files?.[0];
        if (!f) return setError("Choose a file.");
        const fd = new FormData();
        fd.set("file", f); fd.set("title", title); fd.set("documentType", type);
        setBusy(true); setError(null); setNotice(null);
        try {
            const res = await fetch("/api/investor/documents", { method: "POST", body: fd });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.error || "Upload failed.");
            setNotice("Received. Our team will review it and update the status below.");
            setTitle("");
            if (fileRef.current) fileRef.current.value = "";
            router.refresh();
        } catch (err: any) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-terminal-border bg-terminal-surface p-4">
            <h2 className="text-sm font-bold text-terminal-text">Send a document</h2>
            <div className="grid gap-3 sm:grid-cols-2">
                <div>
                    <label htmlFor="up-title" className="mb-1 block text-xs text-terminal-muted">Title</label>
                    <input id="up-title" className={field} value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} required />
                </div>
                <div>
                    <label htmlFor="up-type" className="mb-1 block text-xs text-terminal-muted">What is it?</label>
                    <select id="up-type" className={field} value={type} onChange={(e) => setType(e.target.value)}>
                        {INVESTOR_UPLOAD_TYPES.map((t) => <option key={t} value={t}>{INVESTOR_UPLOAD_LABEL[t]}{required.includes(t) ? " (required)" : ""}</option>)}
                    </select>
                </div>
            </div>
            <div>
                <label htmlFor="up-file" className="mb-1 block text-xs text-terminal-muted">File (PDF, PNG or JPEG, up to 10 MB)</label>
                <input id="up-file" ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg" className={field} required />
            </div>
            <p className="text-xs leading-relaxed text-terminal-muted">Files are stored privately and are visible only to the verification team. You cannot delete a document once sent; if one is wrong, send a corrected copy.</p>
            <div><button disabled={busy} className="rounded-full bg-terminal-gold px-6 py-2.5 text-sm font-semibold text-terminal-bg disabled:opacity-50">{busy ? "Sending…" : "Send document"}</button></div>
            {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
            {notice && <p role="status" className="text-xs text-emerald-400">{notice}</p>}
        </form>
    );
}
