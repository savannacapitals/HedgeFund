import { KEY_TERMS } from "@/lib/investments/content";

/** Definition list of the proposed key terms. Undecided terms are shown as such, never filled in. */
export default function KeyTerms() {
    return (
        <dl className="divide-y divide-terminal-border border-y border-terminal-border">
            {KEY_TERMS.map((t) => (
                <div key={t.label} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
                    <dt className="text-sm text-terminal-muted">{t.label}</dt>
                    <dd className={`text-sm leading-6 ${t.settled ? "text-terminal-text" : "text-terminal-muted"}`}>
                        {t.value}
                        {!t.settled && <span className="sr-only"> (not yet determined)</span>}
                    </dd>
                </div>
            ))}
        </dl>
    );
}
