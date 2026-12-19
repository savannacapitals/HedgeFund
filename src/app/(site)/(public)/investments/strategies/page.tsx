import type { Metadata } from "next";
import { ShortDisclosure } from "@/components/investments/Disclosures";
import SectionHeader from "@/components/investments/SectionHeader";
import StrategyCard from "@/components/investments/StrategyCard";
import { STRATEGIES, STRATEGY_NOTE_TEXT } from "@/lib/investments/content";

export const metadata: Metadata = {
    alternates: { canonical: "/investments/strategies" },
    title: "Strategies",
    description: "The six proposed strategy areas of the Savanna Strategic Opportunities Fund. All strategies are proposed and none has been approved.",
};

export default function StrategiesPage() {
    return (
        <>
            <section className="mx-auto max-w-7xl px-6 pb-16 pt-16 lg:pt-24">
                <SectionHeader level={1} eyebrow="Strategies" title="Six proposed strategies" lead={STRATEGY_NOTE_TEXT} />
                <ul className="mt-12 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
                    {STRATEGIES.map((s) => (
                        <li key={s.slug}><StrategyCard strategy={s} headingLevel={2} /></li>
                    ))}
                </ul>
            </section>
            <ShortDisclosure />
        </>
    );
}
