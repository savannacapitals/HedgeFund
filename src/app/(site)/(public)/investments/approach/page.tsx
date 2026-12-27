import type { Metadata } from "next";
import Link from "next/link";
import { ShortDisclosure } from "@/components/investments/Disclosures";
import Leadership from "@/components/investments/Leadership";
import SectionHeader from "@/components/investments/SectionHeader";
import { PHILOSOPHY, PROCESS_STEPS } from "@/lib/investments/content";

export const metadata: Metadata = {
    alternates: { canonical: "/investments/approach" },
    title: "Our approach",
    description: "The investment philosophy and process behind the Savanna Strategic Opportunities Fund. Not an offer to the public.",
};

const FEATURES = [
    { title: "Actively managed", body: "Positions are chosen deliberately through research and review, rather than by tracking an index." },
    { title: "Multi-asset", body: "The mandate spans equities, fixed income, currencies, macro and selected alternatives, so the portfolio is not dependent on a single market." },
    { title: "African and global universe", body: "African opportunities sit alongside global ones, with each assessed on its own merits and in global context." },
    { title: "Multi-currency by design", body: "Assets, investor contributions and reporting may be in different currencies. The fund has one functional currency at a time, and currency effects are recorded and reported explicitly." },
    { title: "Closed-ended structure", body: "A closed-ended vehicle does not need to sell holdings to meet redemptions, which suits less liquid opportunities. The trade-off is that investors have no ordinary right to withdraw." },
];

export default function ApproachPage() {
    return (
        <>
            <section className="mx-auto max-w-7xl px-6 pb-12 pt-16 lg:pt-24">
                <SectionHeader level={1} eyebrow="Our approach" title="How we intend to invest" lead={PHILOSOPHY.lead} />
            </section>

            <section className="border-t border-terminal-border" aria-labelledby="features-title">
                <div className="mx-auto max-w-7xl px-6 py-16">
                    <h2 id="features-title" className="text-sm font-medium text-terminal-gold">How the fund is run</h2>
                    <dl className="mt-8 divide-y divide-terminal-border border-y border-terminal-border">
                        {FEATURES.map((f) => (
                            <div key={f.title} className="grid gap-2 py-6 md:grid-cols-12 md:gap-8">
                                <dt className="font-sans font-medium text-xl text-terminal-text md:col-span-4">{f.title}</dt>
                                <dd className="text-sm leading-7 text-terminal-muted md:col-span-8">{f.body}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </section>

            <section className="border-t border-terminal-border bg-terminal-surface/60" aria-labelledby="pillars-title">
                <div className="mx-auto max-w-7xl px-6 py-16">
                    <h2 id="pillars-title" className="text-sm font-medium text-terminal-gold">Principles</h2>
                    <ul className="mt-8 grid gap-x-10 md:grid-cols-2">
                        {PHILOSOPHY.pillars.map((p) => (
                            <li key={p.title} className="border-t border-terminal-border py-6">
                                <h3 className="font-sans font-medium text-lg text-terminal-text">{p.title}</h3>
                                <p className="mt-2 text-sm leading-6 text-terminal-muted">{p.body}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className="border-t border-terminal-border" aria-labelledby="process-title">
                <div className="mx-auto max-w-7xl px-6 py-16">
                    <h2 id="process-title" className="text-sm font-medium text-terminal-gold">Investment process</h2>
                    <ol className="mt-8 grid gap-x-10 gap-y-2 md:grid-cols-2 lg:grid-cols-3">
                        {PROCESS_STEPS.map((s, i) => (
                            <li key={s.title} className="border-t border-terminal-border py-6">
                                <h3 className="font-sans font-medium text-lg text-terminal-text"><span className="mr-2 text-terminal-muted">{i + 1}.</span>{s.title}</h3>
                                <p className="mt-2 text-sm leading-6 text-terminal-muted">{s.body}</p>
                            </li>
                        ))}
                    </ol>
                    <p className="mt-8 text-sm">
                        <Link href="/investments/strategies" className="font-semibold text-terminal-gold underline-offset-2 hover:underline">See the proposed strategies</Link>
                        {" · "}<Link href="/investments/investor-relations/investment-thesis" className="font-semibold text-terminal-gold underline-offset-2 hover:underline">Why African markets</Link>
                        {" · "}<Link href="/investments/investor-relations/risk-management-policy" className="font-semibold text-terminal-gold underline-offset-2 hover:underline">Risk management policy</Link>
                    </p>
                </div>
            </section>
            <Leadership />
            <ShortDisclosure />
        </>
    );
}
