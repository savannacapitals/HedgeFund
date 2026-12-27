"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

export const input =
    "w-full rounded border border-terminal-border bg-terminal-bg px-3 py-2 text-xs text-terminal-text outline-none focus:border-terminal-gold focus-visible:ring-1 focus-visible:ring-terminal-gold";
export const btn =
    "rounded border border-terminal-border px-3 py-1.5 text-xs text-terminal-text hover:border-terminal-gold/60 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-terminal-gold";
export const btnPrimary =
    "rounded bg-terminal-gold px-3 py-1.5 text-xs font-bold text-terminal-bg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terminal-gold";
export const btnDanger =
    "rounded border border-red-400/50 px-3 py-1.5 text-xs text-red-400 hover:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-40";
export const label = "block text-xs text-terminal-muted mb-1";

/** Posts JSON, shows the server's message on failure, refreshes the server-rendered page on success. */
export function useAction() {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    async function run(url: string, body: unknown, opts?: { confirm?: string; success?: string; onDone?: (json: any) => void }) {
        if (opts?.confirm && !window.confirm(opts.confirm)) return false;
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
                cache: "no-store",
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.error || "Request failed.");
            setNotice(opts?.success || "Done.");
            opts?.onDone?.(json);
            router.refresh();
            return true;
        } catch (e: any) {
            setError(e.message || "Request failed.");
            return false;
        } finally {
            setBusy(false);
        }
    }
    return { busy, error, notice, run, setError, setNotice, router };
}

export function Feedback({ error, notice }: { error: string | null; notice: string | null }) {
    return (
        <div aria-live="polite" className="min-h-[1rem]">
            {error && <p role="alert" className="mt-2 text-xs text-red-400">{error}</p>}
            {!error && notice && <p className="mt-2 text-xs text-terminal-emerald">{notice}</p>}
        </div>
    );
}

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
    return (
        <section className="rounded-xl border border-terminal-border bg-terminal-surface p-5 shadow-sm shadow-black/10">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-terminal-border pb-3">
                <h3 className="text-sm font-semibold text-terminal-text">{title}</h3>
                {aside}
            </div>
            {children}
        </section>
    );
}

const TONES: Record<string, string> = {
    good: "border-transparent bg-terminal-emerald/15 text-terminal-emerald",
    warn: "border-transparent bg-terminal-gold/15 text-terminal-gold",
    bad: "border-transparent bg-red-500/15 text-red-400",
    neutral: "border-terminal-border text-terminal-muted",
};
export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: keyof typeof TONES }) {
    return <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
}
