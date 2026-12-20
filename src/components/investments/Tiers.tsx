import { TIERS } from "@/lib/investments/content";

/** The three investment tiers with their suggested minimums and fees. Colours come from the site theme tokens. */
export default function Tiers({ headingId }: { headingId: string }) {
    return (
        <ul className="mt-12 grid gap-5 lg:grid-cols-3" aria-labelledby={headingId}>
            {TIERS.map((t) => (
                <li key={t.name} className="flex flex-col rounded-xl border border-terminal-border bg-terminal-surface p-6">
                    <h3 className="text-lg font-semibold tracking-tight text-terminal-text">{t.name}</h3>
                    <p className="mt-5 text-3xl font-semibold tracking-[-0.02em] text-terminal-text tabular-nums">{t.minimum}</p>
                    <p className="mt-1 text-sm text-terminal-muted">Suggested minimum investment</p>
                    <dl className="mt-6 space-y-3 border-t border-terminal-border pt-5 text-sm">
                        <div><dt className="text-terminal-muted">Annual management fee</dt><dd className="mt-0.5 font-medium text-terminal-text">{t.fee}</dd></div>
                        <div><dt className="text-terminal-muted">Performance fee</dt><dd className="mt-0.5 font-medium text-terminal-text">{t.performance}</dd></div>
                        <div><dt className="text-terminal-muted">Reporting</dt><dd className="mt-0.5 font-medium text-terminal-text">{t.reporting}</dd></div>
                        <div><dt className="text-terminal-muted">Suitable for</dt><dd className="mt-0.5 text-terminal-text">{t.suitable}</dd></div>
                    </dl>
                </li>
            ))}
        </ul>
    );
}
