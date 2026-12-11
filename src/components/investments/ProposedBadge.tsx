/** Marks proposed product information. Used next to the fund and every strategy name. */
export default function ProposedBadge({ label = "Proposed", className = "" }: { label?: string; className?: string }) {
    return (
        <span
            className={`inline-flex items-center rounded-full border border-terminal-border bg-terminal-text/[0.05] px-3 py-1 text-xs font-medium text-terminal-text ${className}`}
        >
            {label}
        </span>
    );
}
