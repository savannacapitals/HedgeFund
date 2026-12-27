import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShortDisclosure } from "@/components/investments/Disclosures";
import ProposedBadge from "@/components/investments/ProposedBadge";
import { STRATEGIES, STRATEGY_NOTE_TEXT, STRATEGY_STATUS_LABEL, TBC, getStrategy } from "@/lib/investments/content";

export const dynamicParams = false;

export function generateStaticParams() {
    return STRATEGIES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const s = getStrategy(slug);
    if (!s) return { title: "Strategy not found" };
    return { title: `${s.name} (proposed)`, description: `${s.summary} Proposed strategy; not approved.`, alternates: { canonical: `/investments/strategies/${slug}` } };
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="border-t border-terminal-border py-8">
            <h2 className="text-sm font-medium text-terminal-gold">{title}</h2>
            <div className="mt-4 text-sm leading-7 text-terminal-muted">{children}</div>
        </section>
    );
}

export default async function StrategyPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const s = getStrategy(slug);
    if (!s) notFound();

    return (
        <>
            <article className="mx-auto max-w-4xl px-6 pb-8 pt-14 lg:pt-20">
                <p className="text-xs"><Link href="/investments/strategies" className="text-terminal-muted hover:text-terminal-text">All strategies</Link></p>
                <div className="mt-6"><ProposedBadge label={STRATEGY_STATUS_LABEL[s.status]} /></div>
                <h1 className="mt-4 font-sans font-medium text-4xl leading-[1.08] tracking-[-0.03em] text-terminal-text sm:text-5xl">{s.name}</h1>
                <p className="mt-5 text-base leading-8 text-terminal-muted">{s.description}</p>
                <p role="note" className="mt-6 border-l-2 border-terminal-gold bg-terminal-surface p-4 text-sm leading-6 text-terminal-muted">{STRATEGY_NOTE_TEXT}</p>

                <div className="mt-10">
                    <Block title="Investment thesis (proposed)"><p>{s.thesis}</p></Block>
                    <Block title="Geographic scope"><p>{s.geographicScope}</p></Block>
                    <Block title="Permitted asset classes (proposed)">
                        <ul className="list-disc space-y-1 pl-5">{s.assetClasses.map((a) => <li key={a}>{a}</li>)}</ul>
                    </Block>
                    <Block title="Principal risks">
                        <ul className="list-disc space-y-1 pl-5">{s.principalRisks.map((r) => <li key={r}>{r}</li>)}</ul>
                        <p className="mt-3">See also <Link href="/investments/risk" className="text-terminal-gold underline-offset-2 hover:underline">risks of the fund</Link> and the <Link href="/investments/investor-relations/investment-thesis" className="text-terminal-gold underline-offset-2 hover:underline">investment thesis</Link> for African markets.</p>
                    </Block>
                    <Block title="Terms">
                        <dl className="grid gap-3 sm:grid-cols-[12rem_1fr]">
                            <dt className="text-terminal-text">Risk classification</dt><dd>{TBC}</dd>
                            <dt className="text-terminal-text">Investment horizon</dt><dd>{TBC}</dd>
                            <dt className="text-terminal-text">Allocation to this strategy</dt><dd>Not set</dd>
                            <dt className="text-terminal-text">Approval status</dt><dd>Not approved</dd>
                        </dl>
                    </Block>
                </div>

                <p className="mt-6">
                    <Link href="/investments/investor-relations" className="inline-block rounded border border-terminal-border px-5 py-3 text-sm font-semibold text-terminal-text hover:border-terminal-gold">
                        Make a private enquiry
                    </Link>
                </p>
            </article>
            <ShortDisclosure />
        </>
    );
}
