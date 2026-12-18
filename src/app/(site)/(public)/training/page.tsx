import type { Metadata } from "next";
import Link from "next/link";
import TrainingEnquiryForm from "@/components/training/TrainingEnquiryForm";
import { absoluteUrl, breadcrumbLd, jsonLd } from "@/lib/seo/site";

export const metadata: Metadata = {
    alternates: { canonical: "/training" },
    title: "Financial education workshops and group training in Nairobi, Kenya",
    description:
        "Practical financial education for SACCOs and chamas, employers, universities and professional groups. Workshops and short programmes in person in Nairobi or online, from Savanna Capitals.",
    openGraph: { url: "/training", title: "Financial education training for groups and organisations", type: "website" },
};

const AUDIENCES = [
    { title: "SACCOs and chamas", body: "Help members understand where their savings can go, what returns really mean after tax and inflation, and how to choose a licensed provider." },
    { title: "Employers and HR teams", body: "A financial wellbeing session for staff on saving, Kenyan rates and securities, and avoiding common money mistakes." },
    { title: "Universities and colleges", body: "Sessions for finance, economics and business students and clubs on how markets work and how to read them." },
    { title: "Professional groups, associations and churches", body: "A clear, neutral introduction to investing for members who are starting out, with room for their questions." },
];

const TOPICS = [
    "How Kenyan Treasury bills and bonds work, and how to buy them",
    "What a rate really earns after tax and inflation",
    "How the Nairobi Securities Exchange works and how to deal with a licensed broker",
    "Money market funds and unit trusts: what to check before investing",
    "Trading risk awareness: position sizing, leverage and why many beginners lose money",
    "How to spot unlicensed platforms and unrealistic promises",
];

const FORMATS = [
    { title: "A workshop", body: "A single session, usually a few hours, on one theme. The quickest way to try it with your group." },
    { title: "A short programme", body: "Several sessions over a few weeks that build on each other, with time for questions between sessions." },
    { title: "Academy courses for your group", body: "Members take Savanna Academy courses at their own pace and can earn certificates anyone can verify. Tell us your numbers and we will arrange access." },
];

const STEPS = ["Send us an enquiry below.", "We reply by email and talk through what your group needs.", "We send a proposal with the plan and a quote.", "We deliver the session, in person in Nairobi or online."];

export default function TrainingPage() {
    const serviceLd = {
        "@context": "https://schema.org",
        "@type": "Service",
        name: "Financial education training for groups and organisations",
        serviceType: "Financial education",
        url: absoluteUrl("/training"),
        provider: { "@id": absoluteUrl("/#organization") },
        description: "Workshops and short programmes on investing and financial markets, delivered in person in Nairobi or online.",
    };

    return (
        <div>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(serviceLd) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([["Group training", "/training"]])) }} />

            <section className="mx-auto max-w-5xl px-6 pb-12 pt-16 lg:pt-24">
                <p className="mb-5 text-sm font-medium text-terminal-emerald">Group training</p>
                <h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-terminal-text sm:text-5xl">
                    Financial education your members, staff or students can use.
                </h1>
                <p className="mt-6 max-w-3xl text-base leading-8 text-terminal-muted">
                    Savanna Capitals runs practical workshops and short programmes on investing and financial markets for organisations. We teach in person in Nairobi
                    or online, in plain language, with real Kenyan examples.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
                    <a href="#enquiry" className="inline-flex h-12 items-center rounded-full bg-terminal-gold px-8 text-[15px] font-semibold text-terminal-bg transition hover:opacity-90">Send an enquiry</a>
                    <Link href="/guides" className="text-sm font-medium text-terminal-emerald hover:underline">Read our guides first</Link>
                </div>
            </section>

            <section className="border-t border-terminal-border" aria-labelledby="who-h">
                <div className="mx-auto max-w-5xl px-6 py-16">
                    <h2 id="who-h" className="text-3xl font-semibold tracking-[-0.02em] text-terminal-text">Who it is for.</h2>
                    <div className="mt-8 grid gap-4 md:grid-cols-2">
                        {AUDIENCES.map((a) => (
                            <div key={a.title} className="rounded-2xl border border-terminal-border bg-terminal-surface p-6">
                                <h3 className="text-lg font-semibold text-terminal-text">{a.title}</h3>
                                <p className="mt-2 text-sm leading-7 text-terminal-muted">{a.body}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section className="border-t border-terminal-border" aria-labelledby="formats-h">
                <div className="mx-auto max-w-5xl px-6 py-16">
                    <h2 id="formats-h" className="text-3xl font-semibold tracking-[-0.02em] text-terminal-text">How we can work with you.</h2>
                    <div className="mt-8 grid gap-4 md:grid-cols-3">
                        {FORMATS.map((f) => (
                            <div key={f.title} className="rounded-2xl border border-terminal-border bg-terminal-surface p-6">
                                <h3 className="text-lg font-semibold text-terminal-text">{f.title}</h3>
                                <p className="mt-2 text-sm leading-7 text-terminal-muted">{f.body}</p>
                            </div>
                        ))}
                    </div>
                    <p className="mt-6 max-w-3xl text-sm leading-7 text-terminal-muted">
                        Sessions run in person in Nairobi or online, whichever suits your group. Fees depend on the group size, the format and the number of sessions, so we send a quote after your enquiry.
                    </p>
                </div>
            </section>

            <section className="border-t border-terminal-border" aria-labelledby="topics-h">
                <div className="mx-auto max-w-5xl px-6 py-16">
                    <h2 id="topics-h" className="text-3xl font-semibold tracking-[-0.02em] text-terminal-text">What we can cover.</h2>
                    <ul className="mt-8 grid gap-3 text-base leading-7 text-terminal-muted md:grid-cols-2">
                        {TOPICS.map((t) => (
                            <li key={t} className="flex gap-3"><span aria-hidden="true" className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-terminal-gold" />{t}</li>
                        ))}
                    </ul>
                    <p className="mt-6 text-sm text-terminal-muted">Tell us your own topic and we will tailor the session.</p>
                </div>
            </section>

            <section className="border-t border-terminal-border" aria-labelledby="how-h">
                <div className="mx-auto max-w-5xl px-6 py-16">
                    <h2 id="how-h" className="text-3xl font-semibold tracking-[-0.02em] text-terminal-text">How it works.</h2>
                    <ol className="mt-8 grid gap-4 md:grid-cols-4">
                        {STEPS.map((s, i) => (
                            <li key={s} className="rounded-2xl border border-terminal-border p-5">
                                <span className="text-sm font-semibold text-terminal-gold">{i + 1}</span>
                                <p className="mt-2 text-sm leading-7 text-terminal-muted">{s}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            <section className="border-t border-terminal-border" aria-labelledby="enquiry-h" id="enquiry">
                <div className="mx-auto max-w-3xl px-6 py-16">
                    <h2 id="enquiry-h" className="text-3xl font-semibold tracking-[-0.02em] text-terminal-text">Tell us about your group.</h2>
                    <p className="mt-4 text-base leading-8 text-terminal-muted">A few details help us reply with something useful.</p>
                    <div className="mt-8"><TrainingEnquiryForm /></div>
                    <p className="mt-8 rounded-xl border border-terminal-border p-4 text-xs leading-6 text-terminal-muted">
                        Our training is education only. We do not give personal investment advice, recommend what to buy or sell, or sell investment products in these sessions.
                        Read our <Link href="/legal/disclaimer" className="underline">disclaimer</Link>.
                    </p>
                </div>
            </section>
        </div>
    );
}
