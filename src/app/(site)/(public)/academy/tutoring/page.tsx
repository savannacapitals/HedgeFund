import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getTutoringStatus } from "@/lib/tutoring/server";
import { TUTORING_SESSIONS_PER_MONTH, TUTORING_SESSIONS_PER_WEEK, tutoringPrice } from "@/lib/tutoring/config";
import { unlockPrice } from "@/lib/community/access";
import TutoringAction from "@/components/TutoringAction";
import KillzoneCard from "@/components/KillzoneCard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    alternates: { canonical: "/academy/tutoring" },
    title: "Private trading tutoring",
    description: `One-to-one trading tutoring: ${TUTORING_SESSIONS_PER_MONTH} sessions a month, booked on Google Calendar. A small number of places each month.`,
};

const SF_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif';

const TOPICS = [
    "Reading market structure and price action",
    "Building a trading plan and checking it against your own trades",
    "Risk management and position sizing",
    "Reviewing your journal and your mistakes with a tutor",
    "Preparing for each session and the week ahead",
];

export default async function TutoringPage() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    const status = await getTutoringStatus(user?.id);
    const price = tutoringPrice();
    const endsAt = status.membership?.endsAt ?? null;
    const canRenew = !!endsAt && new Date(endsAt).getTime() - Date.now() <= 7 * 86_400_000;

    return (
        <div className="min-h-screen bg-terminal-bg text-terminal-text antialiased" style={{ fontFamily: SF_FONT }}>
            <div className="mx-auto max-w-[1100px] px-5 pb-24 sm:px-8 lg:px-12">
                <section className="pb-14 pt-16 sm:pt-20 lg:pt-28">
                    <p className="text-sm font-medium text-terminal-emerald">Savanna Capitals Academy</p>
                    <h1 className="mt-4 max-w-3xl text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl">
                        Private trading tutoring.
                    </h1>
                    <p className="mt-6 max-w-xl text-lg leading-8 text-terminal-muted">
                        One-to-one sessions focused on trading: how you read the market, plan a trade and manage risk. A small group each month so every student gets real attention.
                    </p>
                    <dl className="mt-10 grid max-w-2xl grid-cols-3 divide-x divide-terminal-border border-y border-terminal-border py-6">
                        {[
                            [`$${price}`, "a month"],
                            [String(TUTORING_SESSIONS_PER_MONTH), `sessions, ${TUTORING_SESSIONS_PER_WEEK} each week`],
                            [!status.known ? String(status.capacity) : status.full ? "Full" : `${status.spotsLeft} of ${status.capacity}`, !status.known ? "places each month" : status.full ? "this month" : "places open"],
                        ].map(([value, label]) => (
                            <div key={label} className="px-4 first:pl-0">
                                <dd className="text-2xl font-semibold tracking-[-0.02em] tabular-nums sm:text-3xl">{value}</dd>
                                <dt className="mt-1 text-xs leading-5 text-terminal-muted sm:text-sm">{label}</dt>
                            </div>
                        ))}
                    </dl>
                    <div className="mt-10">
                        <TutoringAction signedIn={!!user} full={status.full} price={price} endsAt={endsAt} canRenew={canRenew} />
                    </div>
                </section>

                <section className="grid gap-6 border-t border-terminal-border pt-14 md:grid-cols-2">
                    <div className="rounded-3xl bg-terminal-surface p-7 sm:p-9">
                        <h2 className="text-2xl font-semibold tracking-[-0.025em]">What you work on</h2>
                        <ul className="mt-5 space-y-3 text-[15px] leading-7 text-terminal-muted">
                            {TOPICS.map((t) => (
                                <li key={t} className="flex gap-3">
                                    <span aria-hidden="true" className="mt-3 h-1 w-1 shrink-0 rounded-full bg-terminal-emerald" />
                                    {t}
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="rounded-3xl bg-terminal-surface p-7 sm:p-9">
                        <h2 className="text-2xl font-semibold tracking-[-0.025em]">How it works</h2>
                        <ol className="mt-5 space-y-4 text-[15px] leading-7 text-terminal-muted">
                            <li><span className="font-medium text-terminal-text">1. Pay for the month.</span> Checkout accepts Pochi la Biashara (M-Pesa), bank transfer and USDC.</li>
                            <li><span className="font-medium text-terminal-text">2. Book on Google Calendar.</span> Once payment is confirmed, the booking button opens the calendar where you choose your {TUTORING_SESSIONS_PER_WEEK} sessions each week.</li>
                            <li><span className="font-medium text-terminal-text">3. Learn for one month.</span> Your access runs for one calendar month from the day you pay and ends at the end of that month. To continue, renew in the last week.</li>
                        </ol>
                    </div>
                </section>

                <p className="mt-8 max-w-3xl text-sm leading-6 text-terminal-muted">
                    Tutoring is education. It is not investment advice, it does not manage your money, and nothing here promises trading results. Trading carries a risk of loss.
                </p>

                <section className="mt-16 border-t border-terminal-border pt-14">
                    <h2 className="text-2xl font-semibold tracking-[-0.025em]">
                        {status.full && !endsAt ? "Places are full this month" : "Prefer to learn with other traders?"}
                    </h2>
                    <p className="mb-6 mt-2 max-w-xl text-[15px] leading-7 text-terminal-muted">
                        The Killzone Journal is an online class with other traders, ${unlockPrice()} a month. It is open to everyone, whether or not tutoring has places.
                    </p>
                    <KillzoneCard />
                    <div className="mt-8">
                        <Link href="/academy" className="text-sm text-terminal-muted hover:text-terminal-text">
                            ← Back to the Academy
                        </Link>
                    </div>
                </section>
            </div>
        </div>
    );
}
