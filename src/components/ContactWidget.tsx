"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const FIELD =
    "w-full rounded-xl border border-terminal-border bg-terminal-bg px-3.5 py-2.5 text-sm text-terminal-text outline-none transition placeholder:text-terminal-muted focus:border-terminal-emerald";

/**
 * A small "Contact us" button, bottom right. Opens a short form; the message goes to the admin Messages page.
 * Kept deliberately quiet: a 44px round button, no badge, no animation, hidden inside /admin.
 */
export default function ContactWidget() {
    const pathname = usePathname() || "/";
    const [open, setOpen] = useState(false);
    const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
    const [error, setError] = useState("");
    const [form, setForm] = useState({ name: "", email: "", message: "", website: "" });
    const firstField = useRef<HTMLInputElement>(null);
    const opener = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!open) return;
        firstField.current?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setOpen(false);
                opener.current?.focus();
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open]);

    // Pre-fill the name and email for signed-in people (the browser client only reads its own session)
    useEffect(() => {
        if (!open || form.email) return;
        import("@/lib/supabase/client")
            .then(({ createClient }) => createClient().auth.getUser())
            .then(({ data }) => {
                const u = data?.user;
                if (!u) return;
                setForm((f) => ({
                    ...f,
                    email: f.email || u.email || "",
                    name: f.name || (u.user_metadata?.full_name as string) || "",
                }));
            })
            .catch(() => {});
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    if (pathname.startsWith("/admin")) return null;

    async function send(e: React.FormEvent) {
        e.preventDefault();
        setState("sending");
        setError("");
        try {
            const res = await fetch("/api/contact", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...form, page: pathname }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.error || "Could not send your message.");
            setState("sent");
            setForm((f) => ({ ...f, message: "" }));
        } catch (err: any) {
            setError(err.message);
            setState("idle");
        }
    }

    return (
        <div className="fixed bottom-4 right-4 z-40 print:hidden sm:bottom-6 sm:right-6" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif' }}>
            {open && (
                <div role="dialog" aria-label="Contact us" className="absolute bottom-14 right-0 w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-terminal-border border-t-2 border-t-terminal-gold bg-terminal-surface p-5 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.35)]">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h2 className="text-base font-semibold tracking-[-0.01em] text-terminal-text">Contact us</h2>
                            <p className="mt-0.5 text-xs text-terminal-muted">Send us a message and we will reply by email.</p>
                        </div>
                        <button type="button" onClick={() => { setOpen(false); opener.current?.focus(); }} aria-label="Close" className="-mr-1 -mt-1 flex h-8 w-8 items-center justify-center rounded-full text-terminal-muted hover:text-terminal-text">
                            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                        </button>
                    </div>

                    {state === "sent" ? (
                        <div className="mt-5" role="status">
                            <p className="text-sm text-terminal-text">Thank you. Your message has been sent.</p>
                            <button type="button" onClick={() => setState("idle")} className="mt-3 text-sm font-medium text-terminal-emerald hover:underline">Send another</button>
                        </div>
                    ) : (
                        <form onSubmit={send} className="mt-4 space-y-3">
                            <label className="block"><span className="sr-only">Your name</span>
                                <input ref={firstField} className={FIELD} placeholder="Your name" autoComplete="name" required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                            </label>
                            <label className="block"><span className="sr-only">Your email</span>
                                <input className={FIELD} type="email" placeholder="Your email" autoComplete="email" required maxLength={254} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                            </label>
                            <label className="block"><span className="sr-only">Your message</span>
                                <textarea className={FIELD + " resize-none"} rows={4} placeholder="How can we help?" required minLength={5} maxLength={2000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
                            </label>
                            {/* Honeypot: people never see this, bots fill it in */}
                            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                                <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></label>
                            </div>
                            {error && <p role="alert" className="text-xs text-terminal-danger">{error}</p>}
                            <button type="submit" disabled={state === "sending"} className="h-10 w-full rounded-full bg-terminal-gold text-sm font-semibold text-terminal-bg transition hover:opacity-90 disabled:opacity-50">
                                {state === "sending" ? "Sending…" : "Send message"}
                            </button>
                            <p className="text-[11px] leading-4 text-terminal-muted">Please do not send passwords, card numbers or wallet keys. See our <a href="/legal/privacy" className="underline underline-offset-2 hover:text-terminal-text">Privacy policy</a>.</p>
                        </form>
                    )}
                </div>
            )}

            <button
                ref={opener}
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-label={open ? "Close contact form" : "Contact us"}
                aria-expanded={open}
                className="group flex h-11 items-center rounded-full bg-terminal-gold px-3 text-terminal-bg shadow-[0_6px_18px_-6px_rgba(0,0,0,0.35)] ring-1 ring-black/5 transition hover:brightness-110 focus-visible:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terminal-gold"
            >
                {/* Slides out on hover or keyboard focus. The button already has an accessible name, so this is hidden from screen readers. */}
                <span
                    aria-hidden="true"
                    className={`overflow-hidden whitespace-nowrap text-sm font-medium opacity-0 transition-all duration-200 ease-out motion-reduce:transition-none ${
                        open ? "max-w-0" : "max-w-0 group-hover:mr-2 group-hover:max-w-[6rem] group-hover:opacity-100 group-focus-visible:mr-2 group-focus-visible:max-w-[6rem] group-focus-visible:opacity-100"
                    }`}
                >
                    Contact us
                </span>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                    <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.5V16h-.5A2.5 2.5 0 0 1 4 13.5v-7Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                </svg>
            </button>
        </div>
    );
}
