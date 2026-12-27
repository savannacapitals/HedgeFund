import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import NewsletterSignup from "@/components/NewsletterSignup";
import ShareBar from "@/components/ShareBar";
import { GUIDES, getGuide } from "@/lib/guides/content";
import { TEAM } from "@/lib/team";
import { absoluteUrl, breadcrumbLd, jsonLd } from "@/lib/seo/site";

export function generateStaticParams() {
    return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const g = getGuide(slug);
    if (!g) return { title: "Guides" };
    const image = { url: `/guides/${g.slug}/social-card`, width: 1200, height: 630, alt: g.title };
    return {
        title: g.title,
        description: g.description,
        alternates: { canonical: `/guides/${g.slug}` },
        authors: [{ name: AUTHOR.name, url: AUTHOR_PATH }],
        openGraph: { url: `/guides/${g.slug}`, title: g.title, description: g.description, type: "article", publishedTime: g.published, modifiedTime: g.updated ?? g.published, images: [image] },
        twitter: { card: "summary_large_image", images: [image] },
    };
}

// The named author of every guide.
const AUTHOR = TEAM[0];
const AUTHOR_PATH = `/team/${AUTHOR.slug}`;

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const g = getGuide(slug);
    if (!g) notFound();
    const url = absoluteUrl(`/guides/${g.slug}`);

    const articleLd = {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: g.title,
        description: g.description,
        datePublished: g.published,
        dateModified: g.updated ?? g.published,
        url,
        mainEntityOfPage: url,
        author: { "@type": "Person", name: AUTHOR.name, jobTitle: AUTHOR.role, url: absoluteUrl(AUTHOR_PATH) },
        publisher: { "@type": "Organization", "@id": absoluteUrl("/#organization"), name: "Savanna Capitals", logo: { "@type": "ImageObject", url: absoluteUrl("/brand/savanna-logo.png") } },
        image: absoluteUrl(`/guides/${g.slug}/social-card`),
    };
    // Numbered steps become HowTo-style reading only for people; no HowTo markup, because Google no longer shows it.

    return (
        <article className="mx-auto max-w-3xl px-6 pb-20 pt-14 lg:pt-20">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleLd) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([["Guides", "/guides"], [g.title, `/guides/${g.slug}`]])) }} />

            <nav aria-label="Breadcrumb" className="text-sm text-terminal-muted">
                <Link href="/guides" className="hover:underline">Guides</Link>
            </nav>
            <p className="mt-6 text-sm font-medium text-terminal-emerald">{g.topic}</p>
            <h1 className="mt-3 text-[2.1rem] font-semibold leading-[1.1] tracking-[-0.03em] text-terminal-text sm:text-5xl">{g.title}</h1>
            <p className="mt-5 text-sm text-terminal-muted">
                By <Link href={AUTHOR_PATH} className="underline-offset-4 hover:underline">{AUTHOR.name}</Link> · Written {fmt(g.published)}
                {g.updated && <> · Updated {fmt(g.updated)}</>}
            </p>

            <aside className="mt-10 rounded-2xl border border-terminal-border bg-terminal-surface p-6" aria-labelledby="in-short">
                <h2 id="in-short" className="text-sm font-semibold text-terminal-text">In short</h2>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-7 text-terminal-muted">
                    {g.inShort.map((t) => <li key={t}>{t}</li>)}
                </ul>
            </aside>

            {g.sections.length > 3 && (
                <nav aria-label="On this page" className="mt-8 text-sm">
                    <p className="font-semibold text-terminal-text">On this page</p>
                    <ul className="mt-2 space-y-1">
                        {g.sections.map((s) => (
                            <li key={s.id}><a href={`#${s.id}`} className="text-terminal-emerald hover:underline">{s.heading}</a></li>
                        ))}
                    </ul>
                </nav>
            )}

            <div className="mt-10 space-y-10">
                {g.sections.map((s) => (
                    <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-24">
                        <h2 id={`${s.id}-h`} className="text-2xl font-semibold tracking-[-0.02em] text-terminal-text">{s.heading}</h2>
                        {s.paragraphs?.slice(0, s.steps ? 0 : undefined).map((p) => <p key={p} className="mt-4 text-base leading-8 text-terminal-muted">{p}</p>)}
                        {s.steps && (
                            <ol className="mt-4 list-decimal space-y-2 pl-6 text-base leading-8 text-terminal-muted">
                                {s.steps.map((t) => <li key={t}>{t}</li>)}
                            </ol>
                        )}
                        {s.steps && s.paragraphs?.map((p) => <p key={p} className="mt-4 text-base leading-8 text-terminal-muted">{p}</p>)}
                        {s.bullets && (
                            <ul className="mt-4 list-disc space-y-2 pl-6 text-base leading-8 text-terminal-muted">
                                {s.bullets.map((t) => <li key={t}>{t}</li>)}
                            </ul>
                        )}
                    </section>
                ))}
            </div>

            {g.sources.length > 0 && (
            <section className="mt-12 border-t border-terminal-border pt-8" aria-labelledby="sources-h">
                <h2 id="sources-h" className="text-lg font-semibold text-terminal-text">Sources</h2>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-terminal-muted">
                    {g.sources.map((s) => (
                        <li key={s.url}>
                            <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium text-terminal-emerald hover:underline">{s.label}</a>
                            {s.note ? <span> — {s.note}</span> : null}
                        </li>
                    ))}
                </ul>
            </section>
            )}

            <section className="mt-10" aria-labelledby="next-h">
                <h2 id="next-h" className="text-lg font-semibold text-terminal-text">Keep going</h2>
                <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
                    {g.related.map((r) => <li key={r.href}><Link href={r.href} className="text-terminal-emerald hover:underline">{r.label}</Link></li>)}
                </ul>
            </section>

            <p className="mt-10 rounded-xl border border-terminal-border p-4 text-xs leading-6 text-terminal-muted">
                This guide is for information and education. It is not personal investment advice and not a recommendation to buy or sell anything. Rules, rates and minimums change, so check the official sources above before you act. Read our <Link href="/legal/disclaimer" className="underline">disclaimer</Link>.
            </p>

            <p className="mt-8 text-sm text-terminal-muted">
                Saving or investing now? <Link href="/start" className="font-medium text-terminal-emerald hover:underline">Get the free money checklist</Link>.
            </p>

            <ShareBar url={url} title={g.title} className="mt-10" />
            <NewsletterSignup className="mt-8" />
        </article>
    );
}
