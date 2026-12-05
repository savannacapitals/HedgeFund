import { DISCLOSURES, SHORT_DISCLOSURE } from "@/lib/investments/content";

/** Full disclosures. Used on the main page and the investor relations page. */
export function Disclosures({ id = "disclosures" }: { id?: string }) {
    return (
        <section id={id} aria-labelledby={`${id}-title`} className="border-t border-terminal-border">
            <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
                <h2 id={`${id}-title`} className="font-mono text-[11px] font-semibold uppercase tracking-[.22em] text-terminal-gold">
                    Regulatory and investment disclosures
                </h2>
                <ol className="mt-6 grid max-w-4xl list-decimal gap-3 pl-5 text-sm leading-7 text-terminal-muted marker:font-mono marker:text-terminal-gold">
                    {DISCLOSURES.map((d) => (
                        <li key={d}>{d}</li>
                    ))}
                </ol>
            </div>
        </section>
    );
}

/** Compact notice for the foot of every investments page. */
export function ShortDisclosure() {
    return (
        <p role="note" className="mx-auto max-w-7xl px-6 pb-12 text-xs leading-6 text-terminal-muted">
            {SHORT_DISCLOSURE}
        </p>
    );
}
