import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ArticleBody from "@/components/research/ArticleBody";
import ArticleToc from "@/components/research/ArticleToc";
import ReadingProgress from "@/components/research/ReadingProgress";
import NewsletterSignup from "@/components/NewsletterSignup";
import ShareBar from "@/components/ShareBar";
import PrintButton from "@/components/research/PrintButton";
import PublicationArt from "@/components/research/PublicationArt";
import { getArticleBySlug, getPublishedArticles } from "@/lib/research/data";
import { jsonLd, siteOrigin } from "@/lib/seo/site";
import { categoryHref, formatDate, parseBody, tagHref } from "@/lib/research/format";


export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const article = await getArticleBySlug(slug);
    if (!article) return { title: "Research" };
    return {
        title: article.title,
        description: article.summary || undefined,
        alternates: { canonical: `/research/${slug}` },
        authors: [{ name: article.author, url: "/about" }],
        openGraph: {
            url: `/research/${slug}`,
            title: article.title,
            description: article.summary || undefined,
            type: "article",
            publishedTime: article.publishedAt || undefined,
            section: article.category,
            tags: article.tags,
        },
    };
}

export default async function ResearchArticlePage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const article = await getArticleBySlug(slug);
    if (!article) notFound();

    const { blocks, toc } = parseBody(article.body);
    const showToc = toc.length >= 2;

    // Related research: same category first, then the most recent of the rest. Never blocks the article if the list fails.
    const { articles: all } = await getPublishedArticles();
    const others = all.filter((a) => a.slug !== article.slug);
    const related = [...others.filter((a) => a.category === article.category), ...others.filter((a) => a.category !== article.category)].slice(0, 3);

    const railCard = "rounded-2xl border border-terminal-border bg-terminal-surface p-6";
    const railTitle = "mb-4 text-sm font-semibold text-terminal-text";

    const articleLd = {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: article.title,
        description: article.summary || undefined,
        datePublished: article.publishedAt || undefined,
        articleSection: article.category,
        keywords: article.tags.length ? article.tags.join(", ") : undefined,
        url: `${siteOrigin()}/research/${article.slug}`,
        mainEntityOfPage: `${siteOrigin()}/research/${article.slug}`,
        author: { "@type": "Organization", name: article.author, url: `${siteOrigin()}/about` },
        publisher: { "@type": "Organization", "@id": `${siteOrigin()}/#organization`, name: "Savanna Capitals", logo: { "@type": "ImageObject", url: `${siteOrigin()}/brand/savanna-logo.png` } },
        image: `${siteOrigin()}/research/${article.slug}/opengraph-image`,
    };

    return (
        <article id="research-article">
            <ReadingProgress targetId="research-article" />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleLd) }} />
            <style>{`
                @page { size: A4; margin: 16mm; }
                @media print {
                    /* Always print dark text on white, whatever theme the reader was using on screen */
                    html:root, html:root[data-theme="dark"], html:root[data-theme="light"] {
                        --t-bg: 255 255 255;
                        --t-surface: 255 255 255;
                        --t-border: 205 208 203;
                        --t-muted: 82 88 80;
                        --t-text: 17 21 18;
                        --t-gold: 126 92 28;
                        --t-emerald: 23 77 56;
                    }
                    body { background: #ffffff !important; color: #111512 !important; }
                    .site-header, .site-footer, .no-print { display: none !important; }
                    article header { background: #ffffff !important; }
                    h1, h2, h3 { break-after: avoid; }
                    p, li, blockquote, table { break-inside: avoid; }
                    a { text-decoration: none; }
                }
            `}</style>

            {/* ---------------------------------------------------------------- Masthead */}
            <header className="border-b border-terminal-border bg-terminal-surface">
                <div className="mx-auto max-w-[1320px] px-5 pb-12 pt-8 sm:px-8 sm:pb-16 lg:px-12">
                    <nav aria-label="Breadcrumb" className="no-print flex flex-wrap items-center gap-x-2 text-sm text-terminal-muted">
                        <Link href="/research" className="transition-colors hover:text-terminal-text">Research</Link>
                        <span aria-hidden="true">/</span>
                        <Link href={categoryHref(article.category)} className="transition-colors hover:text-terminal-text">{article.category}</Link>
                    </nav>

                    <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-16">
                        <div>
                            <p className="text-sm font-semibold text-terminal-emerald">{article.category}</p>
                            <h1 className="mt-4 max-w-4xl text-[2.25rem] font-semibold leading-[1.06] tracking-[-0.04em] text-terminal-text sm:text-5xl lg:text-[3.75rem]">
                                {article.title}
                            </h1>
                            {article.summary && (
                                <p className="mt-6 max-w-3xl text-lg leading-8 text-terminal-muted sm:text-xl sm:leading-9">{article.summary}</p>
                            )}
                        </div>

                        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 self-end border-t border-terminal-border pt-6 text-sm lg:grid-cols-1 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
                            <div>
                                <dt className="text-terminal-muted">Author</dt>
                                <dd className="mt-1 font-medium text-terminal-text"><Link href="/about#standards" className="underline-offset-4 hover:underline">{article.author}</Link></dd>
                            </div>
                            <div>
                                <dt className="text-terminal-muted">Published</dt>
                                <dd className="mt-1 font-medium tabular-nums text-terminal-text">
                                    <time dateTime={article.publishedAt}>{formatDate(article.publishedAt, "long")}</time>
                                </dd>
                            </div>
                            <div>
                                <dt className="text-terminal-muted">Reading time</dt>
                                <dd className="mt-1 font-medium tabular-nums text-terminal-text">{article.readingMinutes} min</dd>
                            </div>
                            <div className="no-print">
                                <dt className="sr-only">Actions</dt>
                                <dd>
                                    <PrintButton className="inline-flex h-10 items-center rounded-full border border-terminal-border px-5 text-sm font-medium text-terminal-text transition hover:border-terminal-text/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terminal-gold" />
                                </dd>
                            </div>
                        </dl>
                    </div>
                </div>
            </header>

            <div className="no-print mx-auto max-w-[1320px] px-5 pt-10 sm:px-8 lg:px-12">
                <div className="h-28 overflow-hidden rounded-3xl border border-terminal-border bg-terminal-bg sm:h-44 lg:h-56">
                    <PublicationArt slug={article.slug} category={article.category} />
                </div>
            </div>

            {/* ---------------------------------------------------------------- Reading area */}
            <div className="mx-auto max-w-[1320px] px-5 py-12 sm:px-8 sm:py-16 lg:px-12">
                <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-16">
                    <div className="min-w-0 lg:max-w-[820px]">
                        {showToc && (
                            <div className="no-print lg:hidden">
                                <ArticleToc items={toc} variant="inline" />
                            </div>
                        )}

                        <ArticleBody blocks={blocks} />

                        <ShareBar url={`${siteOrigin()}/research/${article.slug}`} title={article.title} className="no-print mt-12" />
                        <NewsletterSignup className="no-print mt-8" />

                        {article.tags.length > 0 && (
                            <div className="mt-14 border-t border-terminal-border pt-8">
                                <p className="mb-4 text-sm text-terminal-muted">Topics</p>
                                <ul className="flex flex-wrap gap-2">
                                    {article.tags.map((tag) => (
                                        <li key={tag}>
                                            <Link
                                                href={tagHref(tag)}
                                                className="inline-flex min-h-[36px] items-center rounded-full bg-terminal-text/[0.06] px-4 text-sm text-terminal-muted transition-colors hover:text-terminal-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-terminal-gold"
                                            >
                                                {tag}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <aside role="note" aria-labelledby="research-disclaimer" className="mt-12 rounded-2xl border border-terminal-border p-6 sm:p-8">
                            <h2 id="research-disclaimer" className="mb-3 text-sm font-semibold text-terminal-text">
                                Research disclaimer
                            </h2>
                            <p className="text-[13px] leading-6 text-terminal-muted">
                                This publication is issued by Savanna Capitals for general information and discussion only. It is not investment, legal,
                                tax or accounting advice, and it is not an offer or solicitation to buy or sell any security or financial instrument.
                                Views and estimates reflect the judgement of the author at the date of publication and may change without notice.
                                Information is drawn from sources believed to be reliable, but its accuracy and completeness are not guaranteed.
                                Investing in African and other emerging or frontier markets, in fixed income, equities and digital assets, involves risk,
                                including the loss of capital, and past performance is not a reliable guide to future results. Obtain independent
                                professional advice before acting on anything you read here.
                            </p>
                        </aside>
                    </div>

                    {/* ------------------------------------------------ Side panel */}
                    <aside aria-label="About this report" className="no-print">
                        <div className="space-y-6 lg:sticky lg:top-24">
                            {showToc && (
                                <div className={`hidden lg:block ${railCard}`}>
                                    <p className={railTitle}>In this report</p>
                                    <div className="max-h-[50vh] overflow-y-auto pr-1">
                                        <ArticleToc items={toc} variant="sidebar" />
                                    </div>
                                </div>
                            )}

                            {related.length > 0 && (
                                <div className={railCard}>
                                    <p className={railTitle}>Related research</p>
                                    <ul className="divide-y divide-terminal-border">
                                        {related.map((item) => (
                                            <li key={item.slug} className="py-4 first:pt-0 last:pb-0">
                                                <Link href={`/research/${encodeURIComponent(item.slug)}`} className="group block focus-visible:outline-none">
                                                    <span className="text-xs text-terminal-muted">
                                                        <span className="font-medium text-terminal-emerald">{item.category}</span> &middot; {formatDate(item.publishedAt)}
                                                    </span>
                                                    <span className="mt-1 block text-[15px] font-semibold leading-snug tracking-[-0.01em] text-terminal-text group-hover:underline">
                                                        {item.title}
                                                    </span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                    <Link href="/research#library" className="mt-5 inline-block text-sm font-medium text-terminal-emerald hover:underline">
                                        All research &rarr;
                                    </Link>
                                </div>
                            )}
                        </div>
                    </aside>
                </div>
            </div>
        </article>
    );
}
