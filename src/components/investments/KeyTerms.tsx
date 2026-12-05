import { KEY_TERMS } from "@/lib/investments/content";

/** Definition list of the proposed key terms. Undecided terms are shown as such, never filled in. */
export default function KeyTerms() {
    return (
        <dl className="divide-y divide-terminal-border rounded-lg border border-terminal-border bg-terminal-surface">
            {KEY_TERMS.map((t) => (
                <div key={t.label} className="grid gap-1 px-5 py-3.5 sm:grid-cols-[11rem_1fr] sm:gap-6">
                    <dt className="font-mono text-[10px] font-semibold uppercase tracking-[.16em] text-terminal-muted sm:pt-0.5">{t.label}</dt>
                    <dd className={`text-sm leading-6 ${t.settled ? "text-terminal-text" : "text-terminal-muted"}`}>
                        {t.value}
                        {!t.settled && <span className="sr-only"> (not yet determined)</span>}
                    </dd>
                </div>
            ))}
        </dl>
    );
}
