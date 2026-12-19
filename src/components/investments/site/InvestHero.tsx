import Image from "next/image";
import Link from "next/link";
import { FUND, KEY_TERMS, SHORT_DISCLOSURE } from "@/lib/investments/content";

const term = (label: string) => KEY_TERMS.find((t) => t.label === label)?.value ?? "";

/** Full-bleed, cinematic hero of the investments site. Only states facts that are already settled for the proposed fund. */
export default function InvestHero() {
    const facts: [string, string][] = [
        ["Fund", FUND.name],
        ["Structure", term("Structure")],
        ["Management", term("Management")],
        ["Office", "Nairobi"],
    ];
    return (
        <section className="inv-hero" aria-labelledby="hero-title">
            <Image src="/images/nairobi-hero.webp" alt="" fill priority sizes="100vw" quality={80} className="inv-hero-img" />
            <div className="inv-hero-shade" aria-hidden="true" />

            <div className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col justify-end px-6 pb-12 pt-44 lg:pb-16">
                <h1 id="hero-title" className="inv-hero-title max-w-4xl text-[2.6rem] text-terminal-text sm:text-6xl lg:text-[5rem]">
                    Investing in African and global markets.
                </h1>
                <p className="mt-7 max-w-xl text-base leading-8 text-terminal-text/80 sm:text-lg">
                    Savanna Capitals is setting up a multi-asset fund from Nairobi. It is not yet authorised and is not taking investor money. Here is how it is meant to work.
                </p>
                <div className="mt-10 flex flex-wrap gap-3">
                    <a href="#flagship" className="inv-btn inv-btn-primary">About the proposed fund</a>
                    <a href="#enquiries" className="inv-btn inv-btn-ghost">Make an enquiry</a>
                </div>

                <dl className="mt-14 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-white/15 pt-8 lg:grid-cols-4">
                    {facts.map(([k, v]) => (
                        <div key={k} className="inv-fact">
                            <dt className="text-xs text-terminal-text/75">{k}</dt>
                            <dd className="mt-1.5 text-sm font-medium leading-6 text-terminal-text">{v}</dd>
                        </div>
                    ))}
                </dl>
                <p role="note" className="mt-8 max-w-3xl text-xs leading-5 text-terminal-text/70">
                    {SHORT_DISCLOSURE} <Link href="/risk" className="underline underline-offset-2 hover:text-terminal-text">Principal risks</Link>.
                </p>
            </div>
        </section>
    );
}
