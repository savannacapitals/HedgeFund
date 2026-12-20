import Image from "next/image";
import Link from "next/link";
import { SHORT_DISCLOSURE } from "@/lib/investments/content";

/** Full-screen opening of the investments site: Africa at night, the headline, two actions. The header floats above it. */
export default function InvestHero() {
    return (
        <section className="inv-hero inv-dark" aria-labelledby="hero-title">
            <Image src="/images/africa-night.webp" alt="" fill priority sizes="100vw" quality={85} className="inv-hero-img" />
            <div className="inv-hero-shade" aria-hidden="true" />

            <div className="inv-hero-copy">
                <h1 id="hero-title" className="inv-hero-title max-w-3xl text-[2.6rem] text-terminal-text sm:text-6xl lg:text-[4.75rem]">
                    Investing in African and global markets.
                </h1>
                <p className="mt-7 max-w-xl text-base leading-8 text-terminal-text/80 sm:text-lg">
                    Savanna Capitals is setting up a multi-asset fund from Nairobi. It is not yet authorised and is not taking investor money. Here is how it is meant to work.
                </p>
                <div className="mt-9 flex flex-wrap gap-3">
                    <a href="#flagship" className="inv-btn inv-btn-primary">About the proposed fund</a>
                    <a href="#enquiries" className="inv-btn inv-btn-ghost">Make an enquiry</a>
                </div>
            </div>

            <p role="note" className="inv-hero-note">
                {SHORT_DISCLOSURE} <Link href="/risk" className="underline underline-offset-2 hover:text-terminal-text">Principal risks</Link>.
            </p>
        </section>
    );
}
