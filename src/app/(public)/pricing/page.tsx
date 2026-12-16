import Link from "next/link";
import type { Metadata } from "next";
import PromoBanner from "@/components/promotions/PromoBanner";
import { tutoringPrice } from "@/lib/tutoring/config";
import { unlockPrice } from "@/lib/community/access";

// Refresh the offer strip at least once a minute (staff changes clear it immediately)
export const revalidate = 60;

export const metadata: Metadata = {
    alternates: { canonical: "/pricing" },
    title: "Pricing",
    description: "What is free on Savanna Capitals, what you pay for, and how checkout works.",
};

const TIERS = [
    {
        id: "academy",
        name: "Savanna Academy",
        price: "Per course",
        cadence: "one-time",
        description: "Structured financial education. Each course has its own price, shown on the catalogue. Free courses stay free.",
        features: [
            "Self-paced lessons and quizzes",
            "Progress saved to your dashboard",
            "Certificate of completion where offered",
            "Killzone Journal access with paid courses",
        ],
        popular: false,
        cta: "Browse Academy courses",
        href: "/academy",
    },
    {
        id: "tutoring",
        name: "Private trading tutoring",
        price: `$${tutoringPrice()}`,
        cadence: "month",
        description: "One-to-one trading sessions with limited places each month. Access runs one month from payment and is renewed by hand.",
        features: [
            "8 sessions a month, 2 each week",
            "Booked on Google Calendar",
            "Focused on trading and risk management",
            `If places are full, join the Killzone Journal online class for $${unlockPrice()} a month`,
        ],
        popular: false,
        cta: "See tutoring",
        href: "/academy/tutoring",
    },
    {
        id: "research",
        name: "Research library",
        price: "Free to read",
        cadence: "published briefs",
        description: "Independent market notes published on this site. There is no research paywall today. Institutional work is scoped separately.",
        features: [
            "Published macroeconomic and market notes",
            "Africa-first lens with global context",
            "No live trading signals or managed accounts",
            "Custom desk work by conversation, not a listed SKU",
        ],
        popular: false,
        cta: "Open the library",
        href: "/research",
    },
];

export default function PricingPage() {
    return (
        <>
        <PromoBanner />
        <div className="mx-auto max-w-[1240px] px-5 py-16 antialiased sm:px-8 lg:px-12" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif' }}>
            <div className="mx-auto mb-16 max-w-3xl text-center">
                <h1 className="mb-4 text-3xl font-semibold text-terminal-text md:text-5xl">
                    Pay only for what is actually for sale.
                </h1>
                <p className="text-base text-terminal-muted md:text-lg">
                    Course enrolments are confirmed after payment. We never take investment deposits. Checkout accepts Pochi la Biashara (M-Pesa), bank transfer, and USDC/USDT. More answers are in our <Link href="/faq" className="text-terminal-emerald hover:underline">FAQ</Link>.
                </p>
            </div>

            <div className="mb-16 grid grid-cols-1 items-stretch gap-8 md:grid-cols-2 lg:grid-cols-3">
                {TIERS.map((tier) => (
                    <div
                        key={tier.id}
                        className={`relative flex flex-col justify-between rounded-3xl border bg-terminal-surface p-8 ${tier.popular ? "border-terminal-gold shadow-xl shadow-terminal-gold/5" : "border-terminal-border"}`}
                    >
                        {tier.popular && (
                            <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-terminal-gold px-3 py-1 text-xs font-bold text-terminal-bg">
                                Live product
                            </span>
                        )}
                        <div>
                            <h2 className="mb-2 text-xl font-semibold text-terminal-text">{tier.name}</h2>
                            <p className="mb-6 text-sm text-terminal-muted">{tier.description}</p>
                            <div className="mb-6 flex items-baseline gap-2">
                                <span className="text-4xl font-semibold tracking-tight text-terminal-text">{tier.price}</span>
                                <span className="text-sm text-terminal-muted">/ {tier.cadence}</span>
                            </div>
                            <ul className="mb-8 space-y-3 text-sm text-terminal-text">
                                {tier.features.map((feature) => (
                                    <li key={feature} className="flex gap-2">
                                        <span className="text-terminal-emerald">✓</span>
                                        <span>{feature}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <Link
                            href={tier.href}
                            className={`block rounded-full py-3.5 text-center text-sm font-semibold transition ${tier.popular ? "bg-terminal-gold text-terminal-bg hover:bg-terminal-gold/90" : "border border-terminal-border bg-terminal-bg text-terminal-text hover:border-terminal-text/25"}`}
                        >
                            {tier.cta}
                        </Link>
                    </div>
                ))}
            </div>

            <div className="mx-auto max-w-4xl rounded-2xl border border-terminal-border p-6 text-center text-sm leading-relaxed text-terminal-muted">
                <span className="font-semibold text-terminal-emerald">Please note: </span>
                Savanna Capitals provides research, education and independent guidance only. We do not accept investment deposits, pool capital, manage live accounts or custody assets.
                Need a custom conversation? <Link href="/contact" className="text-terminal-emerald underline underline-offset-2">Contact us</Link>.
            </div>
        </div>
        </>
    );
}
