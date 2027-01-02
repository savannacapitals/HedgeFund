import { buildChecklist, checklistSummary, stateTone, type DocLike } from "@/lib/investments/investor/requiredDocuments";

const TONE = { good: "text-emerald-400", bad: "text-red-400", warn: "text-terminal-emerald" } as const;

/** Which required documents are sent, waiting for review, accepted or missing. Computed from the documents the viewer can already see. */
export default function RequiredChecklist({ category, documents, audience = "investor" }: { category: string | null | undefined; documents: DocLike[]; audience?: "investor" | "staff" }) {
    const c = buildChecklist(category, documents);
    return (
        <section className="space-y-2 rounded-2xl border border-terminal-border bg-terminal-surface p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold text-terminal-text">Required documents</h2>
                <span className="tabular-nums text-xs text-terminal-muted">{c.accepted} of {c.total} accepted</span>
            </div>
            <p className="text-xs text-terminal-muted">
                {audience === "staff"
                    ? (c.complete ? "Every required document is accepted. Verification can be recommended." : "Verification cannot be recommended or approved until every required document is accepted.")
                    : checklistSummary(c)}
            </p>
            <ul className="divide-y divide-terminal-border">
                {c.items.map((i) => (
                    <li key={i.type} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                        <span className="text-xs text-terminal-text">{i.label}</span>
                        <span className={`text-xs ${TONE[stateTone(i.state)]}`}>{i.title}{i.note && <span className="block text-right text-terminal-muted">{i.note}</span>}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
