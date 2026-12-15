import type { Metadata } from "next";
import Link from "next/link";
import ShareBar from "@/components/ShareBar";
import RealReturnCalculator from "@/components/tools/RealReturnCalculator";
import { absoluteUrl } from "@/lib/seo/site";

export const metadata: Metadata = {
    alternates: { canonical: "/tools/real-return" },
    title: "Real return calculator",
    description: "See what a Treasury bill, bond, money market fund or savings rate really earns you after tax and inflation. An educational tool using your own numbers.",
};

export default function RealReturnPage() {
    return (
        <div className="antialiased">
            <section className="mx-auto max-w-7xl px-6 pb-10 pt-16 lg:pt-24">
                <p className="mb-5 text-sm font-medium text-terminal-emerald">Tools</p>
                <h1 className="max-w-3xl text-4xl font-semibold leading-[1.1] tracking-[-0.03em] text-terminal-text sm:text-5xl">Real return calculator.</h1>
                <p className="mt-5 max-w-2xl text-base leading-8 text-terminal-muted">A quoted rate is not what you keep. Enter the rate, the tax on the interest and the inflation you expect, and see what your money would really buy at the end.</p>
                <div role="note" className="mt-8 max-w-3xl rounded-2xl border border-terminal-border bg-terminal-surface p-5 text-sm leading-7 text-terminal-muted">
                    <strong className="font-semibold text-terminal-text">Education only, not advice.</strong> The numbers in the boxes are examples, not current rates. Tax rules differ by product and change, so confirm yours with your provider or KRA. Results ignore fees and assume the same rate and inflation every year. Capital is at risk with many investments.
                </div>
                <ShareBar url={absoluteUrl("/tools/real-return")} title="Real return calculator" className="mt-6" />
            </section>

            <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6" aria-label="Real return calculator">
                <RealReturnCalculator />
            </section>

            <section className="border-t border-terminal-border bg-terminal-surface/40">
                <div className="mx-auto max-w-7xl px-6 py-14">
                    <h2 className="text-sm font-medium text-terminal-emerald">How it is worked out</h2>
                    <ul className="mt-6 grid max-w-4xl list-disc gap-2 pl-5 text-sm leading-7 text-terminal-muted">
                        <li>Rate after tax is the quoted rate times one minus the tax rate. Skipped if the rate is already after tax.</li>
                        <li>Real return is (1 + rate after tax) divided by (1 + inflation), minus 1.</li>
                        <li>Value in today&apos;s money is the final value divided by (1 + inflation) for each year held.</li>
                        <li>With interest kept invested, each year&apos;s after-tax interest earns more interest. Otherwise interest is simply added up.</li>
                    </ul>
                    <p className="mt-6 text-sm text-terminal-muted">Need current rates? See <Link href="/markets" className="font-medium text-terminal-emerald underline underline-offset-2">Kenya rates and markets</Link>.</p>
                </div>
            </section>
        </div>
    );
}
