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
            <p className="mb-5 flex items-center gap-3 text-sm font-medium text-terminal-emerald">
                {eyebrow}
            </p>
            <h2 id={id} className="font-sans font-semibold tracking-[-0.02em] text-3xl leading-[1.15] text-terminal-text sm:text-4xl">
                {title}
            </h2>
            {lead && <p className="mt-5 text-base leading-8 text-terminal-muted">{lead}</p>}
        </header>
    );
}
