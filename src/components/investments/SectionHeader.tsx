export default function SectionHeader({
    eyebrow,
    title,
    lead,
    id,
    level = 2,
}: {
    eyebrow: string;
    title: string;
    lead?: string;
    id?: string;
    /** Use 1 when this is the title of the whole page, so every page has one h1. */
    level?: 1 | 2;
}) {
    const Heading = level === 1 ? "h1" : "h2";
    return (
        <header className="max-w-3xl">
            <p className="mb-3 text-sm text-terminal-gold">
                {eyebrow}
            </p>
            <Heading id={id} className="font-sans font-medium tracking-[-0.03em] text-4xl leading-[1.08] text-terminal-text sm:text-5xl">
                {title}
            </Heading>
            {lead && <p className="mt-5 text-base leading-8 text-terminal-muted sm:text-lg">{lead}</p>}
        </header>
    );
}
