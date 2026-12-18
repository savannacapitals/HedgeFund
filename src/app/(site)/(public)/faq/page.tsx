import type { Metadata } from "next";
import Link from "next/link";
import { FAQ_GROUPS } from "@/lib/faq/content";
import { absoluteUrl, breadcrumbLd, jsonLd } from "@/lib/seo/site";

export const metadata: Metadata = {
    alternates: { canonical: "/faq" },
    title: "FAQ: Savanna Capitals, Academy, research and tools",
    description:
        "Answers to common questions about Savanna Capitals: what we do, Savanna Academy courses and tutoring, free research and tools, payments and refunds, and how to start investing or trading.",
    openGraph: { url: "/faq", title: "Frequently asked questions", type: "website" },
};

export default function FaqPage() {
    // The page itself carries the questions and answers in plain, visible text. No FAQ markup: Google no longer shows it for sites like ours.
    const pageLd = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        url: absoluteUrl("/faq"),
        name: "Frequently asked questions",
        isPartOf: { "@id": absoluteUrl("/#website") },
        about: { "@id": absoluteUrl("/#organization") },
    };
    return (
        <div className="mx-auto max-w-3xl px-6 pb-20 pt-16 lg:pt-24">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(pageLd) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([["FAQ", "/faq"]])) }} />

            <p className="mb-5 text-sm font-medium text-terminal-emerald">FAQ</p>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-terminal-text sm:text-5xl">Frequently asked questions.</h1>
            <p className="mt-6 text-base leading-8 text-terminal-muted">
                Short answers about Savanna Capitals, Savanna Academy, our research and tools, and getting started with investing. Everything here is education, not advice.
            </p>

            <nav aria-label="Question topics" className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
                {FAQ_GROUPS.map((g) => (
                    <a key={g.id} href={`#${g.id}`} className="text-terminal-emerald hover:underline">{g.title}</a>
                ))}
            </nav>

            <div className="mt-12 space-y-14">
                {FAQ_GROUPS.map((g) => (
                    <section key={g.id} id={g.id} aria-labelledby={`${g.id}-h`} className="scroll-mt-24">
                        <h2 id={`${g.id}-h`} className="text-2xl font-semibold tracking-[-0.02em] text-terminal-text">{g.title}</h2>
                        <div className="mt-6 divide-y divide-terminal-border border-y border-terminal-border">
                            {g.items.map((f) => (
                                <div key={f.q} className="py-6">
                                    <h3 className="text-lg font-semibold leading-snug text-terminal-text">{f.q}</h3>
                                    <p className="mt-3 text-base leading-8 text-terminal-muted">{f.a}</p>
                                    {f.more && (
                                        <p className="mt-3 text-sm">
                                            <Link href={f.more.href} className="font-medium text-terminal-emerald hover:underline">{f.more.label} →</Link>
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </section>
                ))}
            </div>

            <p className="mt-14 rounded-xl border border-terminal-border p-5 text-sm leading-7 text-terminal-muted">
                Did not find your answer? <Link href="/contact" className="font-medium text-terminal-emerald hover:underline">Contact us</Link>. Nothing on this page is
                investment advice. Read our <Link href="/legal/disclaimer" className="underline">disclaimer</Link>.
            </p>
        </div>
    );
}
