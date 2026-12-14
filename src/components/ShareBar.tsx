"use client";

import { useState } from "react";

const pill =
    "inline-flex h-10 items-center rounded-full border border-terminal-border px-5 text-sm font-medium text-terminal-text transition hover:border-terminal-text/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terminal-gold";

/** Share links for a public page. Plain links, so no third-party scripts or tracking are loaded. */
export default function ShareBar({ url, title, className = "" }: { url: string; title: string; className?: string }) {
    const [status, setStatus] = useState("");
    const u = encodeURIComponent(url);
    const t = encodeURIComponent(title);
    const links = [
        ["WhatsApp", `https://wa.me/?text=${t}%20${u}`],
        ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
        ["X", `https://twitter.com/intent/tweet?text=${t}&url=${u}`],
    ];

    async function copy() {
        try {
            await navigator.clipboard.writeText(url);
            setStatus("Link copied");
        } catch {
            setStatus("Could not copy. Use the address bar instead.");
        }
    }

    return (
        <div role="group" aria-label="Share this page" className={`flex flex-wrap items-center gap-2 ${className}`}>
            <span className="mr-1 text-sm text-terminal-muted">Share</span>
            {links.map(([name, href]) => (
                <a key={name} href={href} target="_blank" rel="noopener noreferrer" className={pill}>
                    {name}
                </a>
            ))}
            <button type="button" onClick={copy} className={pill}>
                Copy link
            </button>
            <span role="status" className="text-sm text-terminal-muted">{status}</span>
        </div>
    );
}
