"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Email signup for research updates. */
interface Props {
    className?: string;
    title?: string;
    intro?: string;
    button?: string;
    consent?: string;
    /** Shown after signing up, in place of the plain thank-you. */
    done?: ReactNode;
}

export default function NewsletterSignup({
    className = "",
    title = "Get our research by email",
    intro = "New reports on African and global markets, and news from Savanna Academy.",
    button = "Sign up",
    consent = "By signing up you agree to receive these emails.",
    done,
}: Props) {
    const pathname = usePathname();
    const [email, setEmail] = useState("");
    const [website, setWebsite] = useState("");
    const [state, setState] = useState<"idle" | "sending" | "done">("idle");
    const [error, setError] = useState("");

    async function submit(event: FormEvent) {
        event.preventDefault();
        setState("sending");
        setError("");
        try {
            const res = await fetch("/api/newsletter", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, website, page: pathname }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.error || "Please try again.");
            setState("done");
        } catch (e: any) {
            setError(e?.message || "Please try again.");
            setState("idle");
        }
    }

    return (
        <section aria-label={title} className={`rounded-3xl border border-terminal-border bg-terminal-surface p-7 text-left sm:p-10 ${className}`}>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-terminal-text">{title}</h2>
            {state === "done" ? (
                <div role="status" className="mt-3 text-base text-terminal-muted">{done ?? "Thank you. You are on the list."}</div>
            ) : (
                <>
                    <p className="mt-3 max-w-xl text-[15px] leading-7 text-terminal-muted">{intro}</p>
                    <form onSubmit={submit} className="mt-6 flex max-w-xl flex-col gap-3 sm:flex-row">
                        <input
                            type="email"
                            required
                            maxLength={254}
                            autoComplete="email"
                            aria-label="Email address"
                            placeholder="Email address"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="h-12 min-w-0 shrink-0 rounded-full sm:flex-1 sm:shrink border border-terminal-border bg-terminal-bg px-5 text-base text-terminal-text focus:border-terminal-gold focus:outline-none"
                        />
                        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" />
                        <button type="submit" disabled={state === "sending"} className="h-12 rounded-full bg-terminal-gold px-7 text-[15px] font-semibold text-terminal-bg transition hover:opacity-90 disabled:opacity-50">
                            {state === "sending" ? "Signing up" : button}
                        </button>
                    </form>
                    {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
                    <p className="mt-4 text-[13px] leading-6 text-terminal-muted">
                        {consent} You can ask to be removed at any time. See our{" "}
                        <Link href="/legal/privacy" className="underline underline-offset-2">privacy policy</Link>.
                    </p>
                </>
            )}
        </section>
    );
}
