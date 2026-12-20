import type { Metadata } from "next";
import Link from "next/link";
import FeeCalculator from "@/components/investments/FeeCalculator";
import { ShortDisclosure } from "@/components/investments/Disclosures";
import SectionHeader from "@/components/investments/SectionHeader";

export const metadata: Metadata = {
    alternates: { canonical: "/investments/fee-calculator" },
    title: "Investment fee calculator",
    description: "See how management and performance fees change what an investment grows to, using your own assumptions. An illustration using your own assumptions; Savanna's actual fees are on the fund page.",
};

export default function FeeCalculatorPage() {
    return (
        <>
            <section className="mx-auto max-w-7xl px-6 pb-10 pt-16 lg:pt-24">
                <SectionHeader level={1}
                    eyebrow="Fee calculator"
                    title="What fees do to growth"
                    lead="Fees are small each year, but they compound. Enter your own amount, return and fee rates to see the difference they make, year by year."
                />
                <div role="note" className="mt-8 max-w-3xl border-l-2 border-terminal-gold bg-terminal-surface p-5 text-sm leading-7 text-terminal-muted">
                    <strong className="font-semibold text-terminal-text">This is an illustration, not an offer or a forecast.</strong>{" "}
                    The numbers that start in the boxes are placeholders, not Savanna&apos;s fees, and the return you enter is your own assumption. Savanna&apos;s actual fees and minimums are on the fund page and in the offering documents.
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-6 pb-16" aria-label="Fee calculator">
                <FeeCalculator />
            </section>

            <section className="border-t border-terminal-border bg-terminal-surface/60" aria-labelledby="how-title">
                <div className="mx-auto max-w-7xl px-6 py-14">
                    <h2 id="how-title" className="text-sm font-medium text-terminal-gold">How it is worked out</h2>
                    <ul className="mt-6 grid max-w-4xl list-disc gap-2 pl-5 text-sm leading-7 text-terminal-muted">
                        <li>Each year starts with the value carried over from the year before.</li>
                        <li>Growth is that value multiplied by the return you entered.</li>
                        <li>The management fee is a percentage of the value at the start of the year.</li>
                        <li>The performance fee is a percentage of the year&apos;s growth after the management fee, and is zero in a year with no growth.</li>
                        <li>Fees are taken at the end of each year. Tax, trading costs, subscription or exit charges, high-water marks and hurdle rates are not included.</li>
                        <li>Real investment returns vary and can be negative. Capital is at risk. See <Link href="/investments/risk" className="font-medium text-terminal-gold underline underline-offset-2">risk</Link>.</li>
                    </ul>
                </div>
            </section>
            <ShortDisclosure />
        </>
    );
}
