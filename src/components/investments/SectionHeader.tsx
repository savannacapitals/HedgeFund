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
            <p className="mb-3 text-sm text-terminal-gold">
                {eyebrow}
            </p>
            <h2 id={id} className="font-sans font-medium tracking-[-0.03em] text-4xl leading-[1.08] text-terminal-text sm:text-5xl">
                {title}
            </h2>
            {lead && <p className="mt-5 text-base leading-8 text-terminal-muted sm:text-lg">{lead}</p>}
        </header>
    );
}
