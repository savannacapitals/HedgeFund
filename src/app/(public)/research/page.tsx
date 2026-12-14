import type { Metadata } from "next";
import Link from "next/link";
import PublicationArt from "@/components/research/PublicationArt";
import NewsletterSignup from "@/components/NewsletterSignup";
import ResearchLibrary from "@/components/research/ResearchLibrary";
import { getPublishedArticles } from "@/lib/research/data";
import { CATEGORY_SCOPE, CORE_CATEGORIES, categoryHref, formatDate } from "@/lib/research/format";

// Published articles must show up the moment an editor publishes them

export const metadata: Metadata = {
    alternates: { canonical: "/research", types: { "application/rss+xml": "/research/feed.xml" } },
    title: "Research on African and global markets",
    description:
        "Independent analysis of African and global markets: macroeconomics, fixed income, equities, policy and digital assets.",
};

const PRINCIPLES = [
    {
        title: "Evidence before narrative",
        body: "Every argument rests on primary data, official sources and stated assumptions. Where the evidence is thin, we say so.",
    },
    {
        title: "Local structure, global standard",
        body: "African markets are analysed on their own terms, through market depth, policy regimes and currency mechanics, then set against global peers.",
    },
    {
        title: "Clarity over complexity",
        body: "Findings are written for people who allocate capital: the conclusion first, the supporting analysis after, and plain language wherever it will do.",
    },
    {
        title: "Independence and humility",
        body: "Our views are our own and reflect the evidence at the date of publication. We state limitations plainly and revise when the facts change.",
    },
];

function first(value: string | string[] | undefined): string {
    return (Array.isArray(value) ? value[0] : value) || "";
}

export default async function ResearchLibraryPage({
    searchParams,
}: {
    searchParams: Promise<{ category?: string | string[]; q?: string | string[] }>;
}) {
    const params = await searchParams;
    const { articles, failed } = await getPublishedArticles();

    // Accept a category from the address only if it is one we actually have or cover
    const requested = first(params.category).trim().toLowerCase();
    const known = [...CORE_CATEGORIES, ...articles.map((a) => a.category)];
    const initialCategory = known.find((c) => c.toLowerCase() === requested) || "All";
    const initialQuery = first(params.q).slice(0, 80);

    const featured = articles[0] || null;
    const countFor = (category: string) => articles.filter((a) => a.category.toLowerCase() === category.toLowerCase()).length;

    return (
        <>
            {/* ---------------------------------------------------------------- Hero */}
            <section className="border-b border-terminal-border">
                <div className="mx-auto grid max-w-[1240px] gap-12 px-5 pb-16 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[1.25fr_.75fr] lg:items-end lg:gap-16 lg:px-12 lg:pb-24 lg:pt-28">
                    <div>
                        <p className="text-sm font-medium text-terminal-emerald">Savanna Research</p>
                        <h1 className="mt-4 text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.035em] text-terminal-text sm:text-6xl lg:text-[4.5rem]">
                            See beyond the headline.
                        </h1>
                        <p className="mt-6 max-w-xl text-lg leading-8 text-terminal-muted">
                            Independent analysis of African and global markets &mdash; policy, rates, credit and listed companies &mdash; written for
                            people who allocate capital carefully.
                        </p>
                        <div className="mt-9 flex flex-wrap gap-3">
                            <a
                                href="#library"
                                className="inline-flex h-12 items-center gap-2 rounded-full bg-terminal-gold px-7 text-[15px] font-semibold text-terminal-bg transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terminal-gold"
                            >
                                Browse the library
                            </a>
                            <a
                                href="#philosophy"
                                className="inline-flex h-12 items-center rounded-full border border-terminal-border px-7 text-[15px] font-medium text-terminal-text transition hover:border-terminal-text/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terminal-gold"
                            >
                                Our approach
                            </a>
                        </div>
                    </div>

                    <aside aria-label="Research coverage">
                        <div className="overflow-hidden rounded-3xl border border-terminal-border bg-terminal-surface">
                            <div className="flex items-center justify-between px-6 pb-3 pt-5 text-sm text-terminal-muted">
                                <span>Coverage</span>
                                <span className="tabular-nums">{failed ? "Unavailable" : `${articles.length} published`}</span>
                            </div>
                            <ul>
                                {CORE_CATEGORIES.map((category) => (
                                    <li key={category} className="border-t border-terminal-border">
                                        <Link
                                            href={categoryHref(category)}
                                            className="group flex items-center gap-4 px-6 py-4 transition-colors hover:bg-terminal-text/[0.04] focus-visible:bg-terminal-text/[0.04] focus-visible:outline-none"
                                        >
                                            <span className="min-w-0 flex-1">
                                                <span className="block text-base font-semibold leading-tight text-terminal-text">{category}</span>
                                                <span className="mt-1 block text-sm leading-5 text-terminal-muted">{CATEGORY_SCOPE[category]}</span>
                                            </span>
                                            <span className="text-sm tabular-nums text-terminal-muted">{countFor(category)}</span>
                                            <span aria-hidden="true" className="text-terminal-muted transition-transform group-hover:translate-x-0.5 group-hover:text-terminal-text">
                                                &rarr;
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                            {featured && (
                                <div className="border-t border-terminal-border px-6 py-4 text-sm text-terminal-muted">
                                    Latest publication &middot; {formatDate(featured.publishedAt)}
                                </div>
                            )}
                        </div>
                    </aside>
                </div>
            </section>

            {/* ---------------------------------------------------------------- Featured */}
            {featured && (
                <section aria-labelledby="featured-heading" className="border-b border-terminal-border">
                    <div className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
                        <h2 id="featured-heading" className="mb-8 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                            Latest report
                        </h2>
                        <article className="group relative grid overflow-hidden rounded-3xl border border-terminal-border bg-terminal-surface transition-colors focus-within:border-terminal-text/40 hover:border-terminal-text/25 lg:grid-cols-[.9fr_1.1fr]">
                            <div className="relative min-h-[220px] border-b border-terminal-border bg-terminal-bg lg:min-h-[360px] lg:border-b-0 lg:border-r">
                                <PublicationArt slug={featured.slug} category={featured.category} />
                            </div>
                            <div className="flex flex-col justify-center p-7 sm:p-10 lg:p-12">
                                <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-terminal-muted">
                                    <span className="font-medium text-terminal-emerald">{featured.category}</span>
                                    <span aria-hidden="true">&middot;</span>
                                    <time dateTime={featured.publishedAt}>{formatDate(featured.publishedAt, "long")}</time>
                                    <span aria-hidden="true">&middot;</span>
                                    <span>{featured.readingMinutes} min read</span>
                                </div>
                                <h3 className="text-3xl font-semibold leading-[1.12] tracking-[-0.03em] text-terminal-text sm:text-4xl">
                                    <Link
                                        href={`/research/${encodeURIComponent(featured.slug)}`}
                                        className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
                                    >
                                        {featured.title}
                                    </Link>
                                </h3>
                                {featured.summary && (
                                    <p className="mt-5 line-clamp-5 max-w-2xl text-base leading-7 text-terminal-muted">{featured.summary}</p>
                                )}
                                <p className="mt-8 flex items-center gap-4 border-t border-terminal-border pt-6 text-sm text-terminal-muted">
                                    <span className="font-medium text-terminal-emerald transition group-hover:underline">
                                        Read the report <span aria-hidden="true">&rarr;</span>
                                    </span>
                                    <span className="ml-auto">{featured.author}</span>
                                </p>
                            </div>
                        </article>
                    </div>
                </section>
            )}

            {/* ---------------------------------------------------------------- Library */}
            <section id="library" aria-labelledby="library-heading" className="scroll-mt-24">
                <div className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
                    <h2 id="library-heading" className="mb-10 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
                        All research
                    </h2>

                    {failed ? (
                        <div className="rounded-3xl border border-terminal-border bg-terminal-surface px-6 py-12 text-center">
                            <p className="text-xl font-semibold tracking-[-0.02em] text-terminal-text">The library is temporarily unavailable.</p>
                            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-terminal-muted">
                                We could not load the publications just now. Please refresh the page in a moment.
                            </p>
                        </div>
                    ) : articles.length === 0 ? (
                        <div className="rounded-3xl border border-terminal-border bg-terminal-surface px-6 py-14 text-center">
                            <p className="text-xl font-semibold tracking-[-0.02em] text-terminal-text">No publications are live yet.</p>
                            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-terminal-muted">
                                Reports appear here as soon as the research desk publishes them.
                            </p>
                        </div>
                    ) : (
                        <ResearchLibrary
                            key={`${initialCategory}|${initialQuery}`}
                            articles={articles}
                            featuredSlug={featured ? featured.slug : null}
                            initialCategory={initialCategory}
                            initialQuery={initialQuery}
                        />
                    )}
                </div>
            </section>

            <div className="mx-auto max-w-[1240px] px-5 pb-16 sm:px-8 lg:px-12">
                <NewsletterSignup />
            </div>

            {/* ---------------------------------------------------------------- Philosophy */}
            <section id="philosophy" aria-labelledby="philosophy-heading" className="scroll-mt-24 border-t border-terminal-border bg-[var(--sc-section-alt)]">
                <div className="mx-auto grid max-w-[1240px] gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-20 lg:px-12 lg:py-24">
                    <div>
                        <h2 id="philosophy-heading" className="text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-terminal-text sm:text-4xl lg:text-5xl">
                            Rigour before narrative.
                        </h2>
                        <p className="mt-6 max-w-md text-lg leading-8 text-terminal-muted">
                            African markets are too often read through borrowed frameworks. Our research starts from how institutions, liquidity and
                            policy actually work on the ground, and holds every conclusion to a global standard of evidence.
                        </p>
                    </div>
                    <ol>
                        {PRINCIPLES.map((principle, index) => (
                            <li key={principle.title} className={`grid grid-cols-[2.5rem_1fr] gap-4 border-b border-terminal-border py-7 sm:grid-cols-[3.5rem_1fr] ${index === 0 ? "border-t" : ""}`}>
                                <span className="pt-0.5 text-base text-terminal-muted tabular-nums">{index + 1}</span>
                                <div>
                                    <h3 className="text-xl font-semibold leading-snug tracking-[-0.02em] text-terminal-text">{principle.title}</h3>
                                    <p className="mt-2 max-w-xl text-base leading-7 text-terminal-muted">{principle.body}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>
        </>
    );
}
