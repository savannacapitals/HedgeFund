"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Administrators only (the server checks again): creates the owner's own internal investor profile, then reloads the page. */
export default function AdminProfileButton() {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function create() {
        setBusy(true);
        setError(null);
        try {
            const res = await fetch("/api/investor/admin-profile", { method: "POST" });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(body.error || "Something went wrong. Please try again.");
            router.refresh();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
            setBusy(false);
        }
    }

    return (
        <div className="space-y-2">
            <button type="button" onClick={create} disabled={busy} className="rounded bg-terminal-gold px-4 py-2 text-sm font-semibold text-terminal-bg hover:opacity-90 disabled:opacity-60">
                {busy ? "Setting up…" : "Open my investor portal"}
            </button>
            {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
        </div>
    );
}
