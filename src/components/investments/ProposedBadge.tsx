/** Marks proposed product information. Used next to the fund and every strategy name. */
export default function ProposedBadge({ label = "Proposed", className = "" }: { label?: string; className?: string }) {
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full border border-terminal-gold/50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[.16em] text-terminal-gold ${className}`}
        >
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-terminal-gold" />
            {label}
        </span>
    );
}
