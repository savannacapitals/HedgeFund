import type { Metadata } from "next";
import Link from "next/link";
import NewsletterSignup from "@/components/NewsletterSignup";

const title = "Is your money actually growing?";
const description = "A free one-page checklist for Kenyans who save: what fees, tax and inflation leave you, and what to check before you invest.";

export const metadata: Metadata = {
    title,
    description,
    alternates: { canonical: "/start" },
    openGraph: { url: "/start", title, description },
};

const HELPS = [
    "Work out what you keep after tax and inflation",
    "Ask five questions before you put money anywhere",
    "Check whether a firm is licensed",
    "Spot the warning signs of a scam",
];

export default function StartPage() {
    return (
        <div className="mx-auto max-w-3xl px-6 pb-20 pt-14 lg:pt-20">
            <h1 className="text-4xl font-semibold tracking-[-0.03em] text-terminal-text sm:text-5xl">{title}</h1>
            <p className="mt-4 text-lg leading-8 text-terminal-muted">A free one-page checklist for Kenyans who save, and want to understand what they keep.</p>
            <div className="mt-8 space-y-5 text-base leading-8 text-terminal-muted">
                <p>You save every month. The balance goes up. But three things decide whether you are really getting ahead: fees, tax and inflation.</p>
                <p>A rate on a poster may show none of them. A fund can quote a figure before fees. A Treasury bill rate is before tax. And if prices rise faster than your return, your money buys less than it did last year.</p>
            </div>
            <h2 className="mt-10 text-lg font-semibold text-terminal-text">The checklist helps you to</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-base leading-8 text-terminal-muted">
                {HELPS.map((h) => <li key={h}>{h}</li>)}
            </ul>
            <NewsletterSignup
                className="mt-10"
                title="Get the free checklist"
                intro="Enter your email and the checklist opens straight away."
                button="Get the checklist"
                consent="By signing up you agree to receive emails from Savanna Capitals with research and Savanna Academy news."
                done={<p>Thank you. <Link href="/start/checklist" className="font-semibold text-terminal-emerald underline underline-offset-4">Open your checklist</Link></p>}
            />
            <p className="mt-6 text-xs leading-6 text-terminal-muted">Education only. Not investment advice, and not an offer of any investment.</p>
        </div>
    );
}
