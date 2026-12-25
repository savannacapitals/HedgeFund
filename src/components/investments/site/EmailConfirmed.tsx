"use client";
import { useEffect, useState } from "react";
import { confirmState, type ConfirmState } from "@/lib/investments/confirmLink";

const COPY: Record<ConfirmState, { title: string; lead: string }> = {
    confirmed: {
        title: "Your email is confirmed",
        lead: "Your account is ready, but investor access is not active yet. To begin, send us an enquiry. Our team will contact you about the next steps.",
    },
    failed: {
        title: "This link did not work",
        lead: "It has expired or was already used. Go back to the Savanna Investor app and try to sign in. If your email still needs confirming, you can ask for a new link there.",
    },
    unknown: {
        title: "Confirming your email",
        lead: "Open the link in the email we sent you. Once your email is confirmed, sign in to the Savanna Investor app.",
    },
};

export default function EmailConfirmed() {
    const [state, setState] = useState<ConfirmState | null>(null);

    useEffect(() => {
        const { hash, search, pathname } = window.location;
        if (!hash && !search) {
            setState((current) => current ?? "unknown");
            return;
        }
        setState(confirmState(hash, search));
        // The link carries sign-in tokens. They are not needed here, so take them out of the address bar and history.
        window.history.replaceState(null, "", pathname);
    }, []);

    const copy = state ? COPY[state] : null;
    return (
        <section className="inv-wrap flex min-h-[70vh] flex-col justify-center pb-20 pt-32" aria-live="polite">
            {copy && (
                <div className="max-w-xl">
                    <h1 className="inv-h2">{copy.title}</h1>
                    <p className="mt-6 text-lg leading-8 text-terminal-muted">{copy.lead}</p>
                    <p className="mt-10">
                        <a href="/#enquiries" className="inv-btn inv-btn-primary">Send us an enquiry</a>
                    </p>
                    <p className="mt-8 text-sm leading-6 text-terminal-muted">
                        {state === "confirmed" ? "Use the same email address in the enquiry so we can link it to your account. You can now sign in to the Savanna Investor app. " : ""}
                        An enquiry is not a subscription and does not commit you to investing.
                    </p>
                </div>
            )}
        </section>
    );
}
