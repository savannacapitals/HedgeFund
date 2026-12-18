import type { Metadata } from "next";
import Link from "next/link";
import ShareBar from "@/components/ShareBar";
import { absoluteUrl } from "@/lib/seo/site";
import TradingJournal from "@/components/tools/TradingJournal";

export const metadata: Metadata = {
    alternates: { canonical: "/tools/position-size" },
    title: "Trading journal and position size calculator",
    description: "Size a trade by the loss you accept, then log it with your reasoning and charts. An educational tool using your own numbers.",
};

const SF = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif';

export default function PositionSizePage() {
    return (
        <div className="antialiased" style={{ fontFamily: SF }}>
            <section className="mx-auto max-w-7xl px-6 pb-10 pt-16 lg:pt-24">
                <p className="mb-5 text-sm font-medium text-terminal-emerald">Tools</p>
                <h1 className="max-w-3xl text-4xl font-semibold leading-[1.1] tracking-[-0.03em] text-terminal-text sm:text-5xl">Trading journal and position size calculator.</h1>
                <p className="mt-5 max-w-2xl text-base leading-8 text-terminal-muted">Size a trade by the loss you can accept, then log it with your reasoning and chart links, and review your results by week or month. It is the habit behind the risk lessons in the Academy.</p>
                <div role="note" className="mt-8 max-w-3xl rounded-2xl border border-terminal-border bg-terminal-surface p-5 text-sm leading-7 text-terminal-muted">
                    <strong className="font-semibold text-terminal-text">Education only, not advice.</strong> This works from the numbers you type in. It does not say what to buy or sell, or where a market will go, and it ignores fees, spreads and price gaps. Capital is at risk.
                </div>
                <ShareBar url={absoluteUrl("/tools/position-size")} title="Position size calculator and trading journal" className="mt-6" />
            </section>

            <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6" aria-label="Trading journal and position size calculator">
                <TradingJournal />
            </section>

            <section className="border-t border-terminal-border bg-terminal-surface/40">
                <div className="mx-auto max-w-7xl px-6 py-14">
                    <h2 className="text-sm font-medium text-terminal-emerald">How it is worked out</h2>
                    <ul className="mt-6 grid max-w-4xl list-disc gap-2 pl-5 text-sm leading-7 text-terminal-muted">
                        <li>The amount you accept losing is your account size times the risk percentage.</li>
                        <li>The risk per unit is the distance between your entry and your stop.</li>
                        <li>Units equal the amount you accept losing divided by the risk per unit. Whole units are rounded down, so the loss never goes over your limit.</li>
                        <li>A wider stop means fewer units, and a tighter stop means more. The risk stays the same.</li>
                    </ul>
                    <p className="mt-6 text-sm text-terminal-muted">Learning to trade with discipline? See the <Link href="/academy" className="font-medium text-terminal-emerald underline underline-offset-2">Savanna Academy</Link>.</p>
                </div>
            </section>
        </div>
    );
}
