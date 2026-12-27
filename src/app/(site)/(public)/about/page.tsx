import type { Metadata } from "next";
import Link from "next/link";
import Leadership from "@/components/investments/Leadership";
import { TEAM } from "@/lib/team";
import { absoluteUrl, breadcrumbLd, jsonLd } from "@/lib/seo/site";

export const metadata: Metadata = {
    alternates: { canonical: "/about" },
    title: "About Savanna Capitals: who we are and how our research is made",
    description:
        "Savanna Capitals is an independent investment research and education firm in Nairobi, Kenya. Meet the founder and read our editorial standards, sources policy and how we handle corrections.",
    openGraph: { url: "/about", title: "About Savanna Capitals", type: "website" },
};

const STANDARDS = [
    {
        title: "Who writes it",
        body: "Guides carry a named author. Research is published under the Savanna Research byline, which means the firm stands behind it, unless a named author has agreed to be credited.",
    },
    {
        title: "Sources and dates",
        body: "Figures are taken from their original source where one exists, and we say where they came from and as of which date. Rates on the Kenya rates page show their source and date for the same reason.",
    },
    {
        title: "Corrections",
        body: "If we find a mistake, we fix it and say so. If you spot one, tell us through the contact page and we will look at it.",
    },
    {
        title: "Education, not advice",
        body: "Everything here is for information and education. It is not personal investment advice, and nothing is a recommendation to buy or sell anything. Read the full disclaimer before relying on any of it.",
    },
    {
        title: "What we do not do",
        body: "We do not take deposits through this website, and nothing on it is an offer to the public. The Savanna Strategic Opportunities Fund is open to eligible investors by application, under its offering documents.",
    },
];

export default function AboutPage() {
    const founder = TEAM[0];
    const aboutLd = {
        "@context": "https://schema.org",
        "@type": "AboutPage",
        url: absoluteUrl("/about"),
        name: "About Savanna Capitals",
        about: { "@id": absoluteUrl("/#organization") },
        mainEntity: founder
            ? {
                  "@type": "Person",
                  "@id": absoluteUrl("/about#founder"),
                  name: founder.name,
                  jobTitle: founder.role,
                  worksFor: { "@id": absoluteUrl("/#organization") },
                  image: founder.photo ? absoluteUrl(founder.photo) : undefined,
              }
            : undefined,
    };

    return (
        <div>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(aboutLd) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([["About", "/about"]])) }} />

            <section className="mx-auto max-w-7xl px-6 pb-12 pt-16 lg:pt-24">
                <p className="mb-5 text-sm font-medium text-terminal-emerald">About us</p>
                <h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-terminal-text sm:text-5xl">
                    Independent research and education, from Nairobi.
                </h1>
                <p className="mt-6 max-w-3xl text-base leading-8 text-terminal-muted">
                    Savanna Capitals is an investment and financial research firm based in Nairobi, Kenya. We publish research on African and global markets, teach
                    investing and trading through Savanna Academy, and run a multi-asset fund authorised in Mauritius. Our aim is simple: help people see markets more
                    clearly and make their own decisions with better information.
                </p>
                <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-sm font-medium">
                    <Link href="/research" className="text-terminal-emerald hover:underline">Read our research</Link>
                    <Link href="/academy" className="text-terminal-emerald hover:underline">Explore the Academy</Link>
                    <Link href="/investments" className="text-terminal-emerald hover:underline">See the fund</Link>
                    <Link href="/investments/investor-relations/corporate-profile" className="text-terminal-emerald hover:underline">Corporate profile</Link>
                    <Link href="/faq" className="text-terminal-emerald hover:underline">Read the FAQ</Link>
                </div>
            </section>

            <div id="founder">
                <Leadership />
            </div>

            <section className="border-t border-terminal-border" aria-labelledby="standards-title" id="standards">
                <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
                    <h2 id="standards-title" className="text-3xl font-semibold tracking-[-0.02em] text-terminal-text sm:text-4xl">Our editorial standards.</h2>
                    <p className="mt-5 max-w-3xl text-base leading-8 text-terminal-muted">How we keep what we publish honest and easy to check.</p>
                    <dl className="mt-10 grid gap-4 md:grid-cols-2">
                        {STANDARDS.map((s) => (
                            <div key={s.title} className="rounded-2xl border border-terminal-border bg-terminal-surface p-6">
                                <dt className="text-base font-semibold text-terminal-text">{s.title}</dt>
                                <dd className="mt-2 text-sm leading-7 text-terminal-muted">{s.body}</dd>
                            </div>
                        ))}
                    </dl>
                    <p className="mt-8 text-sm text-terminal-muted">
                        Questions or corrections? <Link href="/contact" className="font-medium text-terminal-emerald hover:underline">Contact us</Link>. Read the{" "}
                        <Link href="/legal/disclaimer" className="font-medium text-terminal-emerald hover:underline">full disclaimer</Link>.
                    </p>
                </div>
            </section>
        </div>
    );
}
