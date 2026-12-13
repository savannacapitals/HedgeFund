"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Props {
    signedIn: boolean;
    full: boolean;
    price: number;
    /** ISO date the member's current month ends, if they are one */
    endsAt: string | null;
    /** A member may renew only in the last week of their month */
    canRenew: boolean;
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default function TutoringAction({ signedIn, full, price, endsAt, canRenew }: Props) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const button =
        "inline-flex h-12 items-center justify-center rounded-full bg-terminal-gold px-7 text-[15px] font-semibold text-terminal-bg transition hover:opacity-90 disabled:opacity-50";
    const quiet =
        "inline-flex h-12 items-center justify-center rounded-full border border-terminal-border px-7 text-[15px] font-semibold text-terminal-text transition hover:border-terminal-text/40";

    async function start() {
        setBusy(true);
        setError("");
        try {
            const res = await fetch("/api/tutoring/start", { method: "POST" });
            const json = await res.json();
            if (!res.ok) {
                if (json.full) {
                    router.refresh();
                    throw new Error("All places this month have just been taken.");
                }
                throw new Error(json.error || "Could not start the order.");
            }
            router.push(json.redirectTo);
        } catch (err: any) {
            setError(err.message);
            setBusy(false);
        }
    }

    if (endsAt) {
        return (
            <div>
                <p className="text-sm text-terminal-muted">Your month runs until {fmt(endsAt)}.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                    <a href="/api/tutoring/book" target="_blank" rel="noopener noreferrer" className={button}>
                        Book your sessions
                    </a>
                    {canRenew && (
                        <button onClick={start} disabled={busy} className={quiet}>
                            {busy ? "Opening checkout…" : `Renew for $${price}`}
                        </button>
                    )}
                </div>
                {error && <p role="alert" className="mt-3 text-sm text-terminal-danger">{error}</p>}
            </div>
        );
    }

    if (full) {
        return <p className="text-sm text-terminal-muted">All places this month are taken. The Killzone Journal below is open to everyone.</p>;
    }

    if (!signedIn) {
        return (
            <Link href="/login?next=/academy/tutoring" className={button}>
                Sign in to join
            </Link>
        );
    }

    return (
        <div>
            <button onClick={start} disabled={busy} className={button}>
                {busy ? "Opening checkout…" : `Join for $${price} a month`}
            </button>
            {error && <p role="alert" className="mt-3 text-sm text-terminal-danger">{error}</p>}
        </div>
    );
}
