export default function SectionHeader({
    eyebrow,
    title,
    lead,
    id,
}: {
    eyebrow: string;
    title: string;
    lead?: string;
    id?: string;
}) {
    return (
        <header className="max-w-3xl">
            <p className="mb-5 flex items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[.22em] text-terminal-gold">
                <span className="h-px w-8 bg-terminal-gold" aria-hidden="true" />
                {eyebrow}
            </p>
            <h2 id={id} className="font-headline text-3xl leading-[1.15] tracking-[-0.01em] text-terminal-text sm:text-4xl">
                {title}
            </h2>
            {lead && <p className="mt-5 text-base leading-8 text-terminal-muted">{lead}</p>}
        </header>
    );
}
