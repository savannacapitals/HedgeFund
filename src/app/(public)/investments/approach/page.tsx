import type { Metadata } from "next";
import Link from "next/link";
import { ShortDisclosure } from "@/components/investments/Disclosures";
import Leadership from "@/components/investments/Leadership";
import SectionHeader from "@/components/investments/SectionHeader";
import { PHILOSOPHY, PROCESS_STEPS } from "@/lib/investments/content";

export const metadata: Metadata = {
    alternates: { canonical: "/investments/approach" },
    title: "Our approach",
    description: "The proposed investment philosophy and process behind the Savanna Strategic Opportunities Fund. Proposed; not an offer.",
};

const FEATURES = [
    { title: "Actively managed", body: "Positions are chosen deliberately through research and review, rather than by tracking an index." },
    { title: "Multi-asset", body: "The proposed mandate spans equities, fixed income, currencies, macro and selected alternatives, so the portfolio is not dependent on a single market." },
    { title: "African and global universe", body: "African opportunities sit alongside global ones, with each assessed on its own merits and in global context." },
    { title: "Multi-currency by design", body: "Assets, investor contributions and reporting may be in different currencies. The fund has one functional currency at a time, and currency effects are recorded and reported explicitly." },
    { title: "Closed-ended structure", body: "A closed-ended vehicle does not need to sell holdings to meet redemptions, which suits less liquid opportunities. The trade-off is that investors have no ordinary right to withdraw." },
];

export default function ApproachPage() {
    return (
        <>
            <section className="mx-auto max-w-7xl px-6 pb-12 pt-16 lg:pt-24">
                <SectionHeader eyebrow="Our approach" title={PHILOSOPHY.title} lead={PHILOSOPHY.lead} />
            </section>

            <section className="border-t border-terminal-border" aria-labelledby="features-title">
                <div className="mx-auto max-w-7xl px-6 py-16">
                    <h2 id="features-title" className="text-sm font-medium text-terminal-emerald">How the proposed fund would be run</h2>
                    <dl className="mt-8 divide-y divide-terminal-border border-y border-terminal-border">
                        {FEATURES.map((f) => (
                            <div key={f.title} className="grid gap-2 py-6 md:grid-cols-12 md:gap-8">
                                <dt className="font-sans font-semibold tracking-[-0.02em] text-xl text-terminal-text md:col-span-4">{f.title}</dt>
                                <dd className="text-sm leading-7 text-terminal-muted md:col-span-8">{f.body}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </section>

            <section className="border-t border-terminal-border bg-terminal-surface/40" aria-labelledby="pillars-title">
                <div className="mx-auto max-w-7xl px-6 py-16">
                    <h2 id="pillars-title" className="text-sm font-medium text-terminal-emerald">Principles</h2>
                    <ul className="mt-8 grid gap-4 md:grid-cols-2">
                        {PHILOSOPHY.pillars.map((p) => (
                            <li key={p.title} className="rounded-2xl border border-terminal-border bg-terminal-bg p-6">
                                <h3 className="font-sans font-semibold tracking-[-0.02em] text-lg text-terminal-text">{p.title}</h3>
                                <p className="mt-2 text-sm leading-6 text-terminal-muted">{p.body}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className="border-t border-terminal-border" aria-labelledby="process-title">
                <div className="mx-auto max-w-7xl px-6 py-16">
                    <h2 id="process-title" className="text-sm font-medium text-terminal-emerald">Investment process (proposed)</h2>
                    <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {PROCESS_STEPS.map((s, i) => (
                            <li key={s.title} className="rounded-2xl border border-terminal-border bg-terminal-surface p-6">
                                <span className="text-xs font-semibold text-terminal-emerald">{String(i + 1).padStart(2, "0")}</span>
                                <h3 className="mt-3 font-sans font-semibold tracking-[-0.02em] text-lg text-terminal-text">{s.title}</h3>
                                <p className="mt-2 text-sm leading-6 text-terminal-muted">{s.body}</p>
                            </li>
                        ))}
                    </ol>
                    <p className="mt-8 text-sm">
                        <Link href="/investments/strategies" className="font-semibold text-terminal-emerald underline-offset-2 hover:underline">See the proposed strategies →</Link>
                    </p>
                </div>
            </section>
            <Leadership />
            <ShortDisclosure />
        </>
    );
}
