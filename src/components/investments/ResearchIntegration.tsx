import Link from "next/link";
import type { ResearchSummary } from "@/lib/research/format";
import { formatDate } from "@/lib/research/format";

/** Latest published research. Empty and failure states are explicit; nothing is invented. */
export default function ResearchIntegration({ articles, failed }: { articles: ResearchSummary[]; failed: boolean }) {
    if (failed || articles.length === 0) {
        return (
            <div className="rounded-lg border border-dashed border-terminal-border p-6 text-sm leading-6 text-terminal-muted">
                {failed ? "Research could not be loaded right now." : "No research has been published yet."}{" "}
                <Link href="/research" className="font-semibold text-terminal-gold underline-offset-2 hover:underline">Visit the research library</Link>.
            </div>
        );
    }
    return (
        <ul className="grid gap-4 md:grid-cols-3">
            {articles.map((a) => (
                <li key={a.id}>
                    <Link
                        href={`/research/${a.slug}`}
                        className="flex h-full flex-col rounded-lg border border-terminal-border bg-terminal-surface p-6 transition-colors hover:border-terminal-gold/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terminal-gold"
                    >
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[.16em] text-terminal-gold">{a.category}</span>
                        <h3 className="mt-3 font-headline text-lg leading-snug text-terminal-text">{a.title}</h3>
                        {a.summary && <p className="mt-3 line-clamp-3 flex-1 text-sm leading-6 text-terminal-muted">{a.summary}</p>}
                        <span className="mt-4 font-mono text-[11px] text-terminal-muted">
                            {a.publishedAt ? formatDate(a.publishedAt) : ""}
                            {a.publishedAt ? " · " : ""}
                            {a.readingMinutes} min read
                        </span>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
