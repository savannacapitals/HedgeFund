import Image from "next/image";
import Link from "next/link";
import EnquiryForm from "@/components/investments/EnquiryForm";
import { Disclosures } from "@/components/investments/Disclosures";
import ProposedBadge from "@/components/investments/ProposedBadge";
import ResearchIntegration from "@/components/investments/ResearchIntegration";
import { FUND, GOVERNANCE, KEY_TERMS, PHILOSOPHY, PROCESS_STEPS, RISK_FRAMEWORK, STRATEGIES, STRATEGY_STATUS_LABEL } from "@/lib/investments/content";
import { TEAM, TEAM_NOTE } from "@/lib/team";
import { siteOrigin } from "@/lib/seo/site";
import type { ResearchSummary } from "@/lib/research/format";

const num = (i: number) => String(i + 1).padStart(2, "0");
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

function Heading({ id, eyebrow, title, lead }: { id: string; eyebrow: string; title: string; lead?: string }) {
    return (
        <header>
            <p className="inv-eyebrow">{eyebrow}</p>
            <h2 id={id} className="inv-h2 mt-6 text-terminal-text">{title}</h2>
            {lead && <p className="mt-6 max-w-2xl text-base leading-8 text-terminal-muted sm:text-lg">{lead}</p>}
        </header>
    );
}

const TextLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
    <Link href={href} className="inv-link group inline-flex items-center gap-2">
        {children} <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
    </Link>
);

/** The investor-journey sections under the hero: what the fund is, how it invests, risk, governance, people, enquiry. */
export default function InvestSections({ articles, failed, contactEmail }: { articles: ResearchSummary[]; failed: boolean; contactEmail: string }) {
    return (
        <>
            {/* Philosophy */}
            <section id="philosophy" className="inv-section" aria-labelledby="philosophy-title">
                <div className="inv-wrap grid gap-14 lg:grid-cols-12 lg:gap-20">
                    <div className="lg:col-span-5">
                        <Heading id="philosophy-title" eyebrow={PHILOSOPHY.eyebrow} title={PHILOSOPHY.title} lead={PHILOSOPHY.lead} />
                        <p className="mt-10 text-sm"><TextLink href="/approach">Read our approach</TextLink></p>
                    </div>
                    <ol className="lg:col-span-7">
                        {PHILOSOPHY.pillars.map((p, i) => (
                            <li key={p.title} className="grid gap-4 border-t border-terminal-border py-8 sm:grid-cols-[4rem_1fr]">
                                <span className="inv-num">{num(i)}</span>
                                <div>
                                    <h3 className="text-xl font-medium tracking-[-0.02em] text-terminal-text">{p.title}</h3>
                                    <p className="mt-3 max-w-xl text-sm leading-7 text-terminal-muted sm:text-base sm:leading-8">{p.body}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            {/* Flagship fund */}
            <section id="flagship" className="inv-section inv-glow" aria-labelledby="flagship-title">
                <div className="inv-wrap grid gap-14 lg:grid-cols-12 lg:gap-20">
                    <div className="lg:col-span-6">
                        <p className="inv-eyebrow">Flagship fund</p>
                        <h2 id="flagship-title" className="inv-h2 mt-6 text-terminal-text">{FUND.name}</h2>
                        <div className="mt-6"><ProposedBadge /></div>
                        <p className="mt-8 max-w-xl text-base leading-8 text-terminal-text/80 sm:text-lg">{FUND.description}</p>
                        <p className="mt-5 max-w-xl text-sm leading-7 text-terminal-muted">{FUND.statusNote}</p>
                    </div>
                    <div className="lg:col-span-6">
                        <h3 className="text-xs font-semibold uppercase tracking-[.16em] text-terminal-muted">Proposed key terms</h3>
                        <dl className="mt-5 divide-y divide-terminal-border border-y border-terminal-border">
                            {KEY_TERMS.map((t) => (
                                <div key={t.label} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
                                    <dt className="text-sm text-terminal-muted">{t.label}</dt>
                                    <dd className={`text-sm leading-6 ${t.settled ? "font-medium text-terminal-text" : "text-terminal-muted"}`}>
                                        {t.value}
                                        {!t.settled && <span className="sr-only"> (not yet determined)</span>}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </div>
            </section>

            {/* Strategies */}
            <section id="strategies" className="inv-section" aria-labelledby="strategies-title">
                <div className="inv-wrap">
                    <Heading id="strategies-title" eyebrow="Multi-asset strategies" title="Six proposed strategies, one research-led framework." lead="Each strategy below is proposed. None has been approved, and no allocation between them has been set." />
                    <ul className="mt-16 grid gap-x-10 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                        {STRATEGIES.map((s, i) => (
                            <li key={s.slug}>
                                <Link href={`/strategies/${s.slug}`} className="inv-card group flex h-full flex-col border-t border-terminal-border py-8">
                                    <span className="flex items-center justify-between text-xs">
                                        <span className="inv-num">{num(i)}</span>
                                        <span className="text-terminal-muted">{STRATEGY_STATUS_LABEL[s.status]}</span>
                                    </span>
                                    <h3 className="mt-6 text-xl font-medium tracking-[-0.02em] text-terminal-text">{s.name}</h3>
                                    <p className="mt-3 flex-1 text-sm leading-7 text-terminal-muted">{s.summary}</p>
                                    <span className="mt-6 text-sm font-medium text-terminal-gold">
                                        Read the proposed strategy <span aria-hidden="true" className="inline-block transition-transform group-hover:translate-x-1">→</span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* Process */}
            <section id="process" className="inv-section inv-band" aria-labelledby="process-title">
                <div className="inv-wrap">
                    <Heading id="process-title" eyebrow="Investment process" title="From research to reporting, with approvals at each stage." lead="The proposed process below describes how the fund is intended to operate once authorised." />
                    <ol className="mt-16 grid gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
                        {PROCESS_STEPS.map((s, i) => (
                            <li key={s.title}>
                                <span className="inv-bignum" aria-hidden="true">{num(i)}</span>
                                <h3 className="mt-4 text-lg font-medium tracking-[-0.02em] text-terminal-text">{s.title}</h3>
                                <p className="mt-2 text-sm leading-7 text-terminal-muted">{s.body}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            {/* Risk */}
            <section id="risk" className="inv-section" aria-labelledby="risk-title">
                <div className="inv-wrap grid gap-14 lg:grid-cols-12 lg:gap-20">
                    <div className="lg:col-span-5">
                        <Heading id="risk-title" eyebrow="Risk management" title="Risk is considered before capital is committed." lead="Limits and policies are to be set in final documentation. The framework describes the controls the platform is being designed around." />
                        <p className="mt-10 text-sm"><TextLink href="/risk">Principal risks of the proposed fund</TextLink></p>
                    </div>
                    <dl className="lg:col-span-7">
                        {RISK_FRAMEWORK.map((r) => (
                            <div key={r.title} className="grid gap-2 border-t border-terminal-border py-6 sm:grid-cols-[13rem_1fr] sm:gap-8">
                                <dt className="font-medium text-terminal-text">{r.title}</dt>
                                <dd className="text-sm leading-7 text-terminal-muted">{r.body}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </section>

            {/* Governance */}
            <section id="governance" className="inv-section inv-band" aria-labelledby="governance-title">
                <div className="inv-wrap">
                    <Heading id="governance-title" eyebrow="Governance and oversight" title="Controls designed in, not added later." />
                    <ul className="mt-16 grid gap-x-10 gap-y-2 md:grid-cols-2 lg:grid-cols-3">
                        {GOVERNANCE.map((g) => (
                            <li key={g.title} className="border-t border-terminal-border py-8">
                                <h3 className="text-lg font-medium tracking-[-0.02em] text-terminal-text">{g.title}</h3>
                                <p className="mt-3 text-sm leading-7 text-terminal-muted">{g.body}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* Leadership */}
            <section id="leadership" className="inv-section" aria-labelledby="team-title">
                <div className="inv-wrap">
                    <Heading id="team-title" eyebrow="Leadership" title="The people behind Savanna Capitals." lead="Investment decisions start with accountable people. We will introduce each team member here as they join." />
                    <ul className="mt-16 space-y-16">
                        {TEAM.map((m) => (
                            <li key={m.name} className="grid gap-10 lg:grid-cols-12 lg:gap-16">
                                <div className="lg:col-span-4">
                                    {m.photo ? (
                                        <div className="inv-portrait">
                                            <Image src={m.photo} alt={`Portrait of ${m.name}`} width={720} height={900} sizes="(min-width: 1024px) 380px, 100vw" className="aspect-[4/5] w-full object-cover" />
                                        </div>
                                    ) : (
                                        <span aria-hidden="true" className="flex aspect-[4/5] w-full items-center justify-center bg-terminal-surface text-6xl font-medium text-terminal-text/60">{initials(m.name)}</span>
                                    )}
                                </div>
                                <div className="lg:col-span-8 lg:pt-4">
                                    <h3 className="text-3xl font-medium tracking-[-0.03em] text-terminal-text sm:text-4xl">{m.name}</h3>
                                    <p className="mt-2 text-sm font-semibold uppercase tracking-[.14em] text-terminal-gold">{m.role}</p>
                                    {m.bio?.map((p, i) => (
                                        <p key={i} className="mt-6 max-w-2xl text-base leading-8 text-terminal-muted">{p}</p>
                                    ))}
                                </div>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-14 border-t border-terminal-border pt-6 text-sm text-terminal-muted">{TEAM_NOTE}</p>
                </div>
            </section>

            {/* Research */}
            <section id="research" className="inv-section inv-band" aria-labelledby="research-title">
                <div className="inv-wrap">
                    <Heading id="research-title" eyebrow="Research integration" title="Research is the foundation of the process." lead="Our published research is independent analysis of African and global markets. It is general information, not investment advice, and not a recommendation of the proposed fund." />
                    <div className="mt-14"><ResearchIntegration articles={articles} failed={failed} /></div>
                    <p className="mt-8 text-sm">
                        <a href={`${siteOrigin()}/research`} className="inv-link group inline-flex items-center gap-2">Open the research library <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span></a>
                    </p>
                </div>
            </section>

            {/* Enquiries */}
            <section id="enquiries" className="inv-section" aria-labelledby="enquiries-title">
                <div className="inv-wrap grid gap-14 lg:grid-cols-12 lg:gap-20">
                    <div className="lg:col-span-4">
                        <Heading id="enquiries-title" eyebrow="Private investor enquiries" title="Register your interest." lead="For eligible private and sophisticated investors, subject to the applicable legal framework. This is an enquiry, not a subscription." />
                        <p className="mt-10 text-sm"><TextLink href="/investor-relations">How enquiries are handled</TextLink></p>
                    </div>
                    <div className="lg:col-span-8">
                        <EnquiryForm source="investments_page" contactEmail={contactEmail} />
                    </div>
                </div>
            </section>

            <Disclosures />
        </>
    );
}
