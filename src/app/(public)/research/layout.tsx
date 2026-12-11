import type { CSSProperties } from "react";

// Apple-system type stack: SF Pro on Apple devices, Inter (already loaded site-wide) everywhere else.
// Overriding --font-inter for this section switches every `font-sans` element below to it, without touching the rest of the site.
const SF_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif';

export default function ResearchLayout({ children }: { children: React.ReactNode }) {
    return (
        <div style={{ "--sf-stack": SF_STACK } as CSSProperties}>
            <div className="antialiased" style={{ "--font-inter": "var(--sf-stack)", fontFamily: "var(--sf-stack)" } as CSSProperties}>
                {children}
            </div>
        </div>
    );
}
