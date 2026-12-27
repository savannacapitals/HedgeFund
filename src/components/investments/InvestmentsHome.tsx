import Link from "next/link";
import EnquiryForm from "@/components/investments/EnquiryForm";
import { Disclosures } from "@/components/investments/Disclosures";
import KeyTerms from "@/components/investments/KeyTerms";
import Tiers from "@/components/investments/Tiers";
import ProposedBadge from "@/components/investments/ProposedBadge";
import ResearchIntegration from "@/components/investments/ResearchIntegration";
import SectionHeader from "@/components/investments/SectionHeader";
import StrategyCard from "@/components/investments/StrategyCard";
import { FUND, GOVERNANCE, PHILOSOPHY, PROCESS_STEPS, RISK_FRAMEWORK, STRATEGIES } from "@/lib/investments/content";
import { getPublishedArticles } from "@/lib/research/data";
import InvestHero from "@/components/investments/site/InvestHero";
import InvestSections from "@/components/investments/site/InvestSections";

const section = "border-t border-terminal-border";
const wrap = "mx-auto max-w-7xl px-6 py-16 lg:py-24";

export default async function InvestmentsHome({ variant = "main" }: { variant?: "main" | "invest" }) {
    const { articles, failed } = await getPublishedArticles();
    const recent = articles.slice(0, 3);
    const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "";

    if (variant === "invest") {
        return (
            <>
                <InvestHero />
                <InvestSections articles={recent} failed={failed} contactEmail={contactEmail} />
            </>
        );
    }

    return (
        <>
            {(
            <>
            <section className="relative" aria-labelledby="hero-title">
                <div className="relative mx-auto grid max-w-7xl gap-12 px-6 pb-16 pt-14 sm:pt-20 lg:grid-cols-12 lg:gap-16 lg:pb-24 lg:pt-24">
                    <div className="lg:col-span-7">
                        <p className="mb-7 flex items-center gap-3 text-sm font-medium text-terminal-emerald">
                            Savanna Capitals · Investments
                        </p>
                        <h1 id="hero-title" className="font-sans font-semibold tracking-[-0.02em] text-[2.6rem] leading-[1.08] text-terminal-text sm:text-6xl lg:text-[4.25rem]">
                            Institutional investment management, built in <span className="text-terminal-emerald">Africa</span>, for the world.
                        </h1>
                        <p className="mt-7 max-w-xl text-base leading-8 text-terminal-muted sm:text-lg">
                            Savanna Capitals offers an actively managed, multi-asset approach to African and global opportunities, with research, risk and accounting integrity at its core.
                        </p>
                        <div className="mt-9 flex flex-wrap gap-3">
                            <a href="#flagship" className="rounded-full bg-terminal-gold px-7 py-3.5 text-sm font-semibold text-terminal-bg hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terminal-gold">
                                The fund
                            </a>
                            <a href="#enquiries" className="rounded-full border border-terminal-border px-7 py-3.5 text-sm font-semibold text-terminal-text hover:border-terminal-text/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terminal-gold">
                                Private enquiries
                            </a>
                        </div>
                    </div>
                    <aside className="lg:col-span-5" aria-label="Fund status">
                        <div className="rounded-2xl border border-terminal-border bg-terminal-surface p-6">
                            <ProposedBadge label="Open to eligible investors" />
                            <p className="mt-4 font-sans font-semibold tracking-[-0.02em] text-2xl leading-snug text-terminal-text">{FUND.name}</p>
                            <p className="mt-3 text-sm leading-6 text-terminal-muted">{FUND.statusNote}</p>
                        </div>
                    </aside>
                </div>
            </section>
            </>
            )}

            {/* 2. Investment philosophy */}
            <section id="philosophy" className={section} aria-labelledby="philosophy-title">
                <div className={wrap}>
                    <SectionHeader id="philosophy-title" eyebrow={PHILOSOPHY.eyebrow} title={PHILOSOPHY.title} lead={PHILOSOPHY.lead} />
                    <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-terminal-border bg-terminal-border sm:grid-cols-2">
                        {PHILOSOPHY.pillars.map((p) => (
                            <div key={p.title} className="bg-terminal-bg p-7">
                                <h3 className="font-sans font-semibold tracking-[-0.02em] text-xl text-terminal-text">{p.title}</h3>
                                <p className="mt-3 text-sm leading-7 text-terminal-muted">{p.body}</p>
                            </div>
                        ))}
                    </div>
                    <p className="mt-6 text-sm">
                        <Link href="/investments/approach" className="font-semibold text-terminal-emerald underline-offset-2 hover:underline">Read our approach →</Link>
                    </p>
                </div>
            </section>

            {/* 3. Flagship fund */}
            <section id="flagship" className={`${section} bg-terminal-surface/40`} aria-labelledby="flagship-title">
                <div className={`${wrap} grid gap-12 lg:grid-cols-12`}>
                    <div className="lg:col-span-5">
                        <SectionHeader id="flagship-title" eyebrow="Flagship fund" title={FUND.name} />
                        <div className="mt-5"><ProposedBadge label="Open to eligible investors" /></div>
                        <p className="mt-6 text-base leading-8 text-terminal-muted">{FUND.description}</p>
                        <p className="mt-4 text-sm leading-7 text-terminal-muted">{FUND.statusNote}</p>
                    </div>
                    <div className="lg:col-span-7">
                        <h3 className="mb-4 text-sm font-medium text-terminal-emerald">Key terms</h3>
                        <KeyTerms />
                    </div>
                </div>
            </section>

            {/* Tiers */}
            <section id="tiers" className={section} aria-labelledby="tiers-title">
                <div className={wrap}>
                    <SectionHeader id="tiers-title" eyebrow="Investment tiers" title="Three ways to invest" lead="Minimums and fees are set by tier. The fund's offering documents take priority over this page." />
                    <Tiers headingId="tiers-title" />
                </div>
            </section>

            {/* 4. Strategies */}
            <section id="strategies" className={section} aria-labelledby="strategies-title">
                <div className={wrap}>
                    <SectionHeader
                        id="strategies-title"
                        eyebrow="Multi-asset strategies"
                        title="Six proposed strategies, one research-led framework."
                        lead="Each strategy below is proposed. None has been approved, and no allocation between them has been set."
                    />
                    <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {STRATEGIES.map((s) => (
                            <li key={s.slug}><StrategyCard strategy={s} /></li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* 5. Investment process */}
            <section id="process" className={`${section} bg-terminal-surface/40`} aria-labelledby="process-title">
                <div className={wrap}>
                    <SectionHeader id="process-title" eyebrow="Investment process" title="From research to reporting, with approvals at each stage." lead="The process below describes how the fund is run." />
                    <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {PROCESS_STEPS.map((s, i) => (
                            <li key={s.title} className="rounded-2xl border border-terminal-border bg-terminal-bg p-6">
                                <span className="text-xs font-semibold text-terminal-emerald">{String(i + 1).padStart(2, "0")}</span>
                                <h3 className="mt-3 font-sans font-semibold tracking-[-0.02em] text-lg text-terminal-text">{s.title}</h3>
                                <p className="mt-2 text-sm leading-6 text-terminal-muted">{s.body}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            {/* 6. Risk management */}
            <section id="risk" className={section} aria-labelledby="risk-title">
                <div className={wrap}>
                    <SectionHeader id="risk-title" eyebrow="Risk management" title="Risk is considered before capital is committed." lead="Limits and policies are to be set in final documentation. The framework below describes the controls the platform is being designed around." />
                    <dl className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-terminal-border bg-terminal-border md:grid-cols-2 lg:grid-cols-3">
                        {RISK_FRAMEWORK.map((r) => (
                            <div key={r.title} className="bg-terminal-bg p-6">
                                <dt className="font-sans font-semibold tracking-[-0.02em] text-lg text-terminal-text">{r.title}</dt>
                                <dd className="mt-2 text-sm leading-6 text-terminal-muted">{r.body}</dd>
                            </div>
                        ))}
                    </dl>
                    <p className="mt-6 text-sm">
                        <Link href="/investments/risk" className="font-semibold text-terminal-emerald underline-offset-2 hover:underline">Principal risks of the fund →</Link>
                    </p>
                </div>
            </section>

            {/* 7. Governance */}
            <section id="governance" className={`${section} bg-terminal-surface/40`} aria-labelledby="governance-title">
                <div className={wrap}>
                    <SectionHeader id="governance-title" eyebrow="Governance and oversight" title="Controls designed in, not added later." />
                    <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {GOVERNANCE.map((g) => (
                            <li key={g.title} className="rounded-2xl border border-terminal-border bg-terminal-bg p-6">
                                <h3 className="font-sans font-semibold tracking-[-0.02em] text-lg text-terminal-text">{g.title}</h3>
                                <p className="mt-2 text-sm leading-6 text-terminal-muted">{g.body}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* 8. Research integration */}
            <section id="research" className={section} aria-labelledby="research-title">
                <div className={wrap}>
                    <SectionHeader id="research-title" eyebrow="Research integration" title="Research is the foundation of the process." lead="Our published research is independent analysis of African and global markets. It is general information, not investment advice, and not a recommendation of the fund." />
                    <div className="mt-12"><ResearchIntegration articles={recent} failed={failed} /></div>
                    <p className="mt-6 text-sm">
                        <Link href="/research" className="font-semibold text-terminal-emerald underline-offset-2 hover:underline">Open the research library →</Link>
                    </p>
                </div>
            </section>

            {/* 9. Private investor enquiries */}
            <section id="enquiries" className={`${section} bg-terminal-surface/40`} aria-labelledby="enquiries-title">
                <div className={`${wrap} grid gap-12 lg:grid-cols-12`}>
                    <div className="lg:col-span-4">
                        <SectionHeader id="enquiries-title" eyebrow="Private investor enquiries" title="Register your interest." lead="For eligible private and sophisticated investors, subject to the applicable legal framework. This is an enquiry, not a subscription." />
                        <p className="mt-6 text-sm">
                            <Link href="/investments/investor-relations" className="font-semibold text-terminal-emerald underline-offset-2 hover:underline">How enquiries are handled →</Link>
                            {" · "}<Link href="/investments/investor-relations#library" className="font-semibold text-terminal-emerald underline-offset-2 hover:underline">Investor documents →</Link>
                        </p>
                    </div>
                    <div className="lg:col-span-8">
                        <EnquiryForm source="investments_page" contactEmail={contactEmail} />
                    </div>
                </div>
            </section>

            {/* 10. Disclosures */}
            <Disclosures />
        </>
    );
}
