"use client";

import { useState } from "react";
import Link from "next/link";

const AUDIENCES = ["SACCO or chama", "Employer or HR team", "University or college", "Professional group, association or church", "Other"];
const SIZES = ["Under 20 people", "20 to 50 people", "50 to 150 people", "More than 150 people", "Not sure yet"];
const FORMATS = ["In person in Nairobi", "Online", "Either works"];

const field = "mt-2 h-12 w-full rounded-xl border border-terminal-border bg-terminal-bg px-4 text-base text-terminal-text focus:border-terminal-gold focus:outline-none";
const label = "block text-sm font-medium text-terminal-text";

/**
 * Sends the enquiry through the existing contact route, so it lands on the admin Messages page with the page set to /training.
 * The details are written into the message, which keeps this working without a new database table.
 */
export default function TrainingEnquiryForm() {
    const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
    const [error, setError] = useState<string | null>(null);
    const [website, setWebsite] = useState(""); // hidden spam trap

    async function submit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (state === "sending") return;
        const f = new FormData(e.currentTarget);
        const get = (k: string) => String(f.get(k) ?? "").trim();
        const message = [
            "GROUP TRAINING ENQUIRY",
            `Organisation: ${get("organisation")}`,
            `Type: ${get("audience")}`,
            `Group size: ${get("size")}`,
            `Format: ${get("format")}`,
            get("phone") ? `Phone or WhatsApp: ${get("phone")}` : "",
            get("when") ? `Preferred timing: ${get("when")}` : "",
            "",
            get("details") || "(no extra details)",
        ].filter((l, i, a) => l !== "" || (i > 0 && a[i - 1] !== "")).join("\n");

        setState("sending");
        setError(null);
        try {
            const res = await fetch("/api/contact", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: get("name"), email: get("email"), message, page: "/training", website }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || "We could not send your enquiry. Please try again.");
            setState("sent");
        } catch (err: any) {
            setError(err?.message || "We could not send your enquiry. Please try again.");
            setState("idle");
        }
    }

    if (state === "sent") {
        return (
            <div role="status" className="rounded-2xl border border-terminal-border bg-terminal-surface p-8">
                <h3 className="text-xl font-semibold text-terminal-text">Thank you. We have your enquiry.</h3>
                <p className="mt-3 text-base leading-7 text-terminal-muted">We will reply by email to talk through what your group needs.</p>
            </div>
        );
    }

    return (
        <form onSubmit={submit} className="grid gap-5 rounded-2xl border border-terminal-border bg-terminal-surface p-6 sm:grid-cols-2 sm:p-8">
            <div>
                <label htmlFor="t-name" className={label}>Your name</label>
                <input id="t-name" name="name" required minLength={2} maxLength={100} autoComplete="name" className={field} />
            </div>
            <div>
                <label htmlFor="t-email" className={label}>Email address</label>
                <input id="t-email" name="email" type="email" required autoComplete="email" className={field} />
            </div>
            <div>
                <label htmlFor="t-org" className={label}>Organisation</label>
                <input id="t-org" name="organisation" required maxLength={120} autoComplete="organization" className={field} />
            </div>
            <div>
                <label htmlFor="t-phone" className={label}>Phone or WhatsApp <span className="font-normal text-terminal-muted">(optional)</span></label>
                <input id="t-phone" name="phone" type="tel" maxLength={40} autoComplete="tel" className={field} />
            </div>
            <div>
                <label htmlFor="t-audience" className={label}>Who is it for?</label>
                <select id="t-audience" name="audience" required defaultValue="" className={field}>
                    <option value="" disabled>Choose one</option>
                    {AUDIENCES.map((a) => <option key={a}>{a}</option>)}
                </select>
            </div>
            <div>
                <label htmlFor="t-size" className={label}>Group size</label>
                <select id="t-size" name="size" required defaultValue="" className={field}>
                    <option value="" disabled>Choose one</option>
                    {SIZES.map((a) => <option key={a}>{a}</option>)}
                </select>
            </div>
            <div>
                <label htmlFor="t-format" className={label}>Format</label>
                <select id="t-format" name="format" required defaultValue="" className={field}>
                    <option value="" disabled>Choose one</option>
                    {FORMATS.map((a) => <option key={a}>{a}</option>)}
                </select>
            </div>
            <div>
                <label htmlFor="t-when" className={label}>Preferred timing <span className="font-normal text-terminal-muted">(optional)</span></label>
                <input id="t-when" name="when" maxLength={100} placeholder="For example, February" className={field} />
            </div>
            <div className="sm:col-span-2">
                <label htmlFor="t-details" className={label}>What would you like your group to learn? <span className="font-normal text-terminal-muted">(optional)</span></label>
                <textarea id="t-details" name="details" rows={4} maxLength={1000} className={`${field} h-auto py-3`} />
            </div>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" />
            <div className="sm:col-span-2">
                <button type="submit" disabled={state === "sending"} className="h-12 rounded-full bg-terminal-gold px-8 text-[15px] font-semibold text-terminal-bg transition hover:opacity-90 disabled:opacity-50">
                    {state === "sending" ? "Sending…" : "Send enquiry"}
                </button>
                {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
                <p className="mt-4 text-[13px] leading-6 text-terminal-muted">
                    We use your details only to reply to this enquiry. See our <Link href="/legal/privacy" className="underline underline-offset-2">privacy policy</Link>.
                </p>
            </div>
        </form>
    );
}
