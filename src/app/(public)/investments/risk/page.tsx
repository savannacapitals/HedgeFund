import type { Metadata } from "next";
import Link from "next/link";
import { ShortDisclosure } from "@/components/investments/Disclosures";
import SectionHeader from "@/components/investments/SectionHeader";
import { GOVERNANCE, PRINCIPAL_RISKS, RISK_FRAMEWORK } from "@/lib/investments/content";

export const metadata: Metadata = {
    title: "Risk | Savanna Capitals Investments",
    description: "Principal risks of the proposed Savanna Strategic Opportunities Fund and the risk and governance framework being designed around it.",
};

export default function RiskPage() {
    return (
        <>
            <section className="mx-auto max-w-7xl px-6 pb-12 pt-16 lg:pt-24">
                <SectionHeader
                    eyebrow="Risk"
                    title="Understand the risks first."
                    lead="Investing involves risk, including the loss of all capital. The list below describes the principal risks of the proposed fund. It is not exhaustive, and the final documentation would contain the definitive risk disclosures."
                />
            </section>

            <section className="border-t border-terminal-border" aria-labelledby="principal-title">
                <div className="mx-auto max-w-7xl px-6 py-16">
                    <h2 id="principal-title" className="font-mono text-[11px] font-semibold uppercase tracking-[.22em] text-terminal-gold">Principal risks</h2>
                    <dl className="mt-8 divide-y divide-terminal-border border-y border-terminal-border">
                        {PRINCIPAL_RISKS.map((r) => (
                            <div key={r.title} className="grid gap-2 py-5 md:grid-cols-12 md:gap-8">
                                <dt className="font-headline text-lg text-terminal-text md:col-span-4">{r.title}</dt>
                                <dd className="text-sm leading-7 text-terminal-muted md:col-span-8">{r.body}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </section>

            <section className="border-t border-terminal-border bg-terminal-surface/40" aria-labelledby="framework-title">
                <div className="mx-auto max-w-7xl px-6 py-16">
                    <h2 id="framework-title" className="font-mono text-[11px] font-semibold uppercase tracking-[.22em] text-terminal-gold">Risk management framework (proposed)</h2>
                    <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {RISK_FRAMEWORK.map((r) => (
                            <li key={r.title} className="rounded-lg border border-terminal-border bg-terminal-bg p-6">
                                <h3 className="font-headline text-lg text-terminal-text">{r.title}</h3>
                                <p className="mt-2 text-sm leading-6 text-terminal-muted">{r.body}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className="border-t border-terminal-border" aria-labelledby="gov-title">
                <div className="mx-auto max-w-7xl px-6 py-16">
                    <h2 id="gov-title" className="font-mono text-[11px] font-semibold uppercase tracking-[.22em] text-terminal-gold">Governance and oversight (proposed)</h2>
                    <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {GOVERNANCE.map((g) => (
                            <li key={g.title} className="rounded-lg border border-terminal-border bg-terminal-surface p-6">
                                <h3 className="font-headline text-lg text-terminal-text">{g.title}</h3>
                                <p className="mt-2 text-sm leading-6 text-terminal-muted">{g.body}</p>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-8 text-sm">
                        <Link href="/investments/investor-relations" className="font-semibold text-terminal-gold underline-offset-2 hover:underline">Private investor enquiries →</Link>
                    </p>
                </div>
            </section>
            <ShortDisclosure />
        </>
    );
}
