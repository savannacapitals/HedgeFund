import type { Metadata } from "next";
import NewsletterSignup from "@/components/NewsletterSignup";
import ChartCard, { SourceLine } from "@/components/markets/ChartCard";
import { getCharts, getIndicators } from "@/lib/markets/data";
import { changeText, formatDay, formatValue } from "@/lib/markets/model";

export const revalidate = 300;

export const metadata: Metadata = {
    title: "Kenya rates and markets",
    description: "Key Kenyan rates with their sources and dates, what changed, and a chart of the week.",
    alternates: { canonical: "/markets" },
};

export default async function MarketsPage() {
    const [indicators, charts] = await Promise.all([getIndicators(), getCharts()]);
    const [latest, ...earlier] = charts;

    return (
        <div className="min-h-screen bg-terminal-bg text-terminal-text">
            <div className="mx-auto max-w-[1240px] space-y-14 px-5 py-14 sm:px-8 lg:px-12">
                <header>
                    <h1 className="text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">Kenya rates and markets</h1>
                    <p className="mt-4 max-w-2xl text-base leading-7 text-terminal-muted">The figures we watch, where they come from and what changed.</p>
                </header>

                <section aria-labelledby="rates-heading">
                    <h2 id="rates-heading" className="text-2xl font-semibold tracking-[-0.02em]">Rates desk</h2>
                    {indicators.length === 0 ? (
                        <p className="mt-4 text-terminal-muted">The first figures are coming soon.</p>
                    ) : (
                        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {indicators.map((i) => (
                                <li key={i.id} className="flex flex-col rounded-3xl border border-terminal-border bg-terminal-surface p-6">
                                    <h3 className="text-sm text-terminal-muted">{i.label}</h3>
                                    <p className="mt-2 text-4xl font-semibold tracking-[-0.03em]">{formatValue(i.value, i.unit)}</p>
                                    <p className="mt-2 text-sm text-terminal-muted">{changeText(i)}</p>
                                    {i.comment && <p className="mt-4 text-[15px] leading-7">{i.comment}</p>}
                                    <p className="mt-auto pt-5 text-[13px] text-terminal-muted">
                                        As of {formatDay(i.as_of)} · <SourceLine name={i.source_name} url={i.source_url} />
                                    </p>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {latest && (
                    <section aria-label="Chart of the week">
                        <p className="mb-4 text-sm font-semibold text-terminal-gold">Chart of the week</p>
                        <ChartCard chart={latest} />
                    </section>
                )}

                {earlier.length > 0 && (
                    <section aria-labelledby="earlier-heading">
                        <h2 id="earlier-heading" className="text-2xl font-semibold tracking-[-0.02em]">Earlier charts</h2>
                        <div className="mt-6 space-y-6">
                            {earlier.map((c) => <ChartCard key={c.id} chart={c} />)}
                        </div>
                    </section>
                )}

                <NewsletterSignup />

                <p className="max-w-3xl text-[13px] leading-6 text-terminal-muted">
                    General information, not investment advice. Figures are entered by our team from the sources shown, may have changed since the date given and should be checked with the source before you rely on them.
                </p>
            </div>
        </div>
    );
}
