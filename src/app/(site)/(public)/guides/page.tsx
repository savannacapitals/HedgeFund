import type { Metadata } from "next";
import Link from "next/link";
import { GUIDES } from "@/lib/guides/content";
import { absoluteUrl, breadcrumbLd, jsonLd } from "@/lib/seo/site";

export const metadata: Metadata = {
    alternates: { canonical: "/guides" },
    title: "Investing and trading guides",
    description: "Plain-language guides on investing and trading in Kenya: Treasury bills and bonds, NSE shares, money market funds, real return and how to start learning to trade.",
    openGraph: { url: "/guides", title: "Investing and trading guides", type: "website" },
};

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default function GuidesPage() {
    const listLd = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Investing and trading guides",
        url: absoluteUrl("/guides"),
        hasPart: GUIDES.map((g) => ({ "@type": "Article", headline: g.title, url: absoluteUrl(`/guides/${g.slug}`) })),
    };
    return (
        <div className="mx-auto max-w-5xl px-6 pb-20 pt-16 lg:pt-24">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(listLd) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([["Guides", "/guides"]])) }} />
            <p className="mb-5 text-sm font-medium text-terminal-emerald">Guides</p>
            <h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-terminal-text sm:text-5xl">Clear answers to the questions investors ask first.</h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-terminal-muted">
                Each guide explains one thing in plain language, names its sources where it relies on them and says when it was written. They are education, not advice.
            </p>
            <ul className="mt-12 grid gap-4 md:grid-cols-2">
                {GUIDES.map((g) => (
                    <li key={g.slug}>
                        <Link href={`/guides/${g.slug}`} className="group flex h-full flex-col rounded-2xl border border-terminal-border bg-terminal-surface p-6 transition-colors hover:border-terminal-text/30">
                            <span className="text-sm font-medium text-terminal-emerald">{g.topic}</span>
                            <span className="mt-3 text-xl font-semibold leading-snug tracking-[-0.01em] text-terminal-text group-hover:underline">{g.title}</span>
                            <span className="mt-3 text-sm leading-7 text-terminal-muted">{g.description}</span>
                            <span className="mt-auto pt-5 text-xs text-terminal-muted">Written {fmt(g.published)}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}
