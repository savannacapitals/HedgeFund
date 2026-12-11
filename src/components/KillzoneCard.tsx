"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface AccessState {
    hasAccess: boolean;
    reason: "paid_course" | "unlock_fee" | "manual" | null;
    price: number;
}

/**
 * The Killzone Journal (Telegram) card.
 *  - Paid-course students (or anyone who paid the unlock fee): active link.
 *  - Everyone else: still clickable, but it starts the one-time unlock checkout.
 * The Telegram URL itself never reaches the browser; the button opens /api/community/killzone/join.
 */
export default function KillzoneCard() {
    const router = useRouter();
    const [state, setState] = useState<AccessState | null>(null);
    const [signedOut, setSignedOut] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        fetch("/api/community/killzone", { cache: "no-store" })
            .then(async (res) => {
                if (res.status === 401) return !cancelled && setSignedOut(true);
                if (!res.ok) throw new Error();
                const json = await res.json();
                if (!cancelled) setState(json);
            })
            .catch(() => !cancelled && setError("Could not check your community access."));
        return () => {
            cancelled = true;
        };
    }, []);

    async function unlock() {
        setBusy(true);
        setError("");
        try {
            const res = await fetch("/api/community/killzone/unlock", { method: "POST" });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Could not start the unlock.");
            router.push(json.redirectTo);
        } catch (err: any) {
            setError(err.message);
            setBusy(false);
        }
    }

    const shell = "flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-terminal-border bg-terminal-surface p-6";
    const button = "inline-flex h-11 items-center rounded-full bg-terminal-gold px-6 text-sm font-semibold text-terminal-bg transition hover:opacity-90 disabled:opacity-50";

    if (signedOut) {
        return (
            <div className={shell}>
                <span className="text-sm text-terminal-muted">Sign in to join The Killzone Journal.</span>
                <Link href="/login" className={button}>Sign in</Link>
            </div>
        );
    }

    if (!state) {
        return (
            <div className={shell}>
                <span className="text-sm text-terminal-muted">{error || "Checking community access…"}</span>
            </div>
        );
    }

    return (
        <div className={shell}>
            <div className="min-w-0">
                <h3 className="text-lg font-semibold tracking-[-0.02em]">The Killzone Journal</h3>
                <p className="mt-1 max-w-xl text-sm leading-6 text-terminal-muted">
                    {state.hasAccess
                        ? "Your seat is active. Join the traders analysing the markets together on Telegram."
                        : `Included free with any paid course. Unlock it with a one-time $${state.price} payment.`}
                </p>
                {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
            </div>

            {state.hasAccess ? (
                <a href="/api/community/killzone/join" target="_blank" rel="noopener noreferrer" className={button}>
                    Join on Telegram →
                </a>
            ) : (
                <button onClick={unlock} disabled={busy} className={button}>
                    {busy ? "Opening checkout…" : `Unlock for $${state.price}`}
                </button>
            )}
        </div>
    );
}
