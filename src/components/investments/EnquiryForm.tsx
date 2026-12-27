"use client";

import { useRef, useState } from "react";
import { ENQUIRY_NOT_REQUESTED, INTEREST_OPTIONS, INVESTOR_CATEGORIES } from "@/lib/investments/content";

type Status = "idle" | "submitting" | "done" | "error";

const field =
    "mt-2 w-full rounded-md border border-terminal-border bg-terminal-bg px-4 py-3 text-sm text-terminal-text outline-none placeholder:text-terminal-muted focus:border-terminal-gold/70 focus-visible:ring-2 focus-visible:ring-terminal-gold/40";
const label = "block text-xs font-semibold text-terminal-muted";

export default function EnquiryForm({
    source,
    contactEmail,
    defaultMessage,
}: {
    source: "investments_page" | "investor_relations_page";
    contactEmail?: string;
    defaultMessage?: string;
}) {
    const [status, setStatus] = useState<Status>("idle");
    const [message, setMessage] = useState("");
    const [errors, setErrors] = useState<Record<string, string>>({});
    const formRef = useRef<HTMLFormElement>(null);
    const statusRef = useRef<HTMLDivElement>(null);

    async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (status === "submitting") return;
        const form = event.currentTarget;
        const data = new FormData(form);
        const payload = {
            fullName: data.get("fullName"),
            email: data.get("email"),
            country: data.get("country"),
            investorCategory: data.get("investorCategory"),
            investmentInterests: data.getAll("investmentInterests"),
            indicativeCapacity: data.get("indicativeCapacity"),
            message: data.get("message"),
            consent: data.get("consent") === "on",
            website: data.get("website"), // honeypot
            source,
        };
        setStatus("submitting");
        setErrors({});
        setMessage("");
        try {
            const res = await fetch("/api/investments/enquiries", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const body = await res.json().catch(() => ({}));
            if (res.ok) {
                form.reset();
                setStatus("done");
                requestAnimationFrame(() => statusRef.current?.focus());
                return;
            }
            setErrors(body?.fields || {});
            setMessage(body?.error || "Something went wrong. Please try again.");
            setStatus("error");
            requestAnimationFrame(() => statusRef.current?.focus());
        } catch {
            setMessage("We could not send your enquiry. Please check your connection and try again.");
            setStatus("error");
            requestAnimationFrame(() => statusRef.current?.focus());
        }
    }

    if (status === "done") {
        return (
            <div ref={statusRef} tabIndex={-1} role="status" className="rounded-md border border-terminal-gold/40 bg-terminal-surface p-6 outline-none">
                <h3 className="font-sans font-semibold tracking-[-0.02em] text-xl text-terminal-text">Thank you. Your enquiry has been received.</h3>
                <p className="mt-3 text-sm leading-6 text-terminal-muted">
                    This is an expression of interest only. It does not create an investment, commitment or obligation, and no funds are accepted through this form. We will contact you if a conversation is appropriate.
                </p>
                <button type="button" onClick={() => setStatus("idle")} className="mt-5 text-xs font-semibold text-terminal-emerald underline-offset-2 hover:underline">
                    Send another enquiry
                </button>
            </div>
        );
    }

    const err = (name: string) => errors[name];
    const describedBy = (name: string) => (err(name) ? `${name}-error` : undefined);

    return (
        <form ref={formRef} onSubmit={onSubmit} noValidate className="grid gap-5" aria-describedby="enquiry-scope">
            <p id="enquiry-scope" className="rounded-md border border-terminal-border bg-terminal-surface p-4 text-xs leading-6 text-terminal-muted">
                Enquiries only. This form does not accept investments, deposits or commitments. Please do not send: {ENQUIRY_NOT_REQUESTED.join("; ").toLowerCase()}.
            </p>

            <div className="grid gap-5 sm:grid-cols-2">
                <div>
                    <label htmlFor={`${source}-fullName`} className={label}>Full name</label>
                    <input id={`${source}-fullName`} name="fullName" required autoComplete="name" maxLength={120} className={field} aria-invalid={!!err("fullName")} aria-describedby={describedBy("fullName")} />
                    {err("fullName") && <p id="fullName-error" className="mt-1.5 text-xs text-red-400">{err("fullName")}</p>}
                </div>
                <div>
                    <label htmlFor={`${source}-email`} className={label}>Email</label>
                    <input id={`${source}-email`} name="email" type="email" required autoComplete="email" maxLength={254} className={field} aria-invalid={!!err("email")} aria-describedby={describedBy("email")} />
                    {err("email") && <p id="email-error" className="mt-1.5 text-xs text-red-400">{err("email")}</p>}
                </div>
                <div>
                    <label htmlFor={`${source}-country`} className={label}>Country of residence</label>
                    <input id={`${source}-country`} name="country" required autoComplete="country-name" maxLength={80} className={field} aria-invalid={!!err("country")} aria-describedby={describedBy("country")} />
                    {err("country") && <p id="country-error" className="mt-1.5 text-xs text-red-400">{err("country")}</p>}
                </div>
                <div>
                    <label htmlFor={`${source}-category`} className={label}>Investor category (self-declared)</label>
                    <select id={`${source}-category`} name="investorCategory" required defaultValue="" className={field} aria-invalid={!!err("investorCategory")} aria-describedby={describedBy("investorCategory")}>
                        <option value="" disabled>Select one</option>
                        {INVESTOR_CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                    </select>
                    {err("investorCategory") && <p id="investorCategory-error" className="mt-1.5 text-xs text-red-400">{err("investorCategory")}</p>}
                </div>
            </div>

            <fieldset aria-describedby={describedBy("investmentInterests")}>
                <legend className={label}>Areas of interest</legend>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {INTEREST_OPTIONS.map((o) => (
                        <label key={o.value} className="flex items-start gap-3 rounded-md border border-terminal-border bg-terminal-bg px-4 py-3 text-sm text-terminal-text has-[:checked]:border-terminal-gold/60">
                            <input type="checkbox" name="investmentInterests" value={o.value} className="mt-0.5 h-4 w-4 accent-[rgb(var(--t-gold))]" />
                            <span>{o.label}</span>
                        </label>
                    ))}
                </div>
                {err("investmentInterests") && <p id="investmentInterests-error" className="mt-1.5 text-xs text-red-400">{err("investmentInterests")}</p>}
            </fieldset>

            <div>
                <label htmlFor={`${source}-capacity`} className={label}>Indicative capacity (optional, non-binding)</label>
                <input id={`${source}-capacity`} name="indicativeCapacity" maxLength={120} placeholder="A general description is enough" className={field} aria-invalid={!!err("indicativeCapacity")} aria-describedby={describedBy("indicativeCapacity")} />
                {err("indicativeCapacity") && <p id="indicativeCapacity-error" className="mt-1.5 text-xs text-red-400">{err("indicativeCapacity")}</p>}
                <p className="mt-1.5 text-xs text-terminal-muted">This is not a commitment or a subscription, and it sets no minimum.</p>
            </div>

            <div>
                <label htmlFor={`${source}-message`} className={label}>Message (optional)</label>
                <textarea id={`${source}-message`} name="message" rows={5} defaultValue={defaultMessage} maxLength={2000} className={field} aria-invalid={!!err("message")} aria-describedby={describedBy("message")} />
                {err("message") && <p id="message-error" className="mt-1.5 text-xs text-red-400">{err("message")}</p>}
            </div>

            {/* Honeypot: hidden from people and assistive technology. Bots tend to fill it. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label>
                    Website
                    <input name="website" tabIndex={-1} autoComplete="off" />
                </label>
            </div>

            <div>
                <label className="flex items-start gap-3 text-sm leading-6 text-terminal-muted">
                    <input type="checkbox" name="consent" className="mt-1 h-4 w-4 accent-[rgb(var(--t-gold))]" aria-invalid={!!err("consent")} aria-describedby={describedBy("consent")} />
                    <span>
                        I understand this is an enquiry only. The Savanna Strategic Opportunities Fund is open to eligible investors, but nothing here is an offer and no money, documents or applications are accepted through this form. I agree that Savanna Capitals may use these details to respond to my enquiry.
                    </span>
                </label>
                {err("consent") && <p id="consent-error" className="mt-1.5 text-xs text-red-400">{err("consent")}</p>}
            </div>

            <div ref={statusRef} tabIndex={-1} role={status === "error" ? "alert" : undefined} aria-live="polite" className="outline-none">
                {status === "error" && (
                    <p className="rounded-md border border-red-400/40 p-3 text-sm text-red-400">
                        {message}
                        {contactEmail ? (
                            <>
                                {" "}You can also write to{" "}
                                <a className="underline" href={`mailto:${contactEmail}`}>{contactEmail}</a>.
                            </>
                        ) : null}
                    </p>
                )}
            </div>

            <button
                type="submit"
                disabled={status === "submitting"}
                className="w-fit rounded bg-terminal-gold px-7 py-3.5 text-sm font-semibold text-terminal-bg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terminal-gold"
            >
                {status === "submitting" ? "Sending…" : "Send enquiry"}
            </button>
        </form>
    );
}
