/** Marks proposed product information. Used next to the fund and every strategy name. */
export default function ProposedBadge({ label = "Proposed", className = "" }: { label?: string; className?: string }) {
    return (
        <span
            className={`inline-flex items-center rounded border border-terminal-border px-2 py-0.5 text-xs text-terminal-muted ${className}`}
        >
            {label}
        </span>
    );
}
