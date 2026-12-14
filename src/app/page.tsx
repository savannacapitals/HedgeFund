import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import PromoBanner from "@/components/promotions/PromoBanner";
import { preload } from "react-dom";
import NewsletterSignup from "@/components/NewsletterSignup";
import styles from "./homepage.module.css";
import { getPublishedArticles } from "@/lib/research/data";
import { formatDate } from "@/lib/research/format";

export const revalidate = 60;

// Each page sets its own address, so none inherits the home page's by mistake.
export const metadata: Metadata = {
    alternates: { canonical: "/" },
    openGraph: { url: "/", type: "website", siteName: "Savanna Capitals", title: "Savanna Capitals | Financial intelligence, research and trading education" },
};

const principles = [
    {
        title: "Research before conviction",
        description:
            "We begin with evidence: economic fundamentals, market structure, valuation and the forces shaping capital allocation.",
    },
    {
        title: "A long-term perspective",
        description:
            "We look beyond short-term market noise to understand structural change, risk and the conditions that create durable value.",
    },
    {
        title: "Local insight. Global context.",
        description:
            "We connect African markets with global macroeconomic developments, capital flows and investment themes.",
    },
];

const capabilities = [
    {
        title: "Investment research",
        description:
            "Independent analysis of markets, asset classes and investment themes, grounded in evidence and disciplined thinking.",
        href: "/investments",
        link: "Explore our approach",
    },
    {
        title: "Research & analysis",
        description:
            "Clear perspectives on African capital markets, global macroeconomics, policy and the forces moving financial assets.",
        href: "/research",
        link: "Read our research",
    },
    {
        title: "Savanna Academy",
        description:
            "Structured financial education designed to strengthen market understanding, analytical ability and investment judgement.",
        href: "/academy",
        link: "Explore the Academy",
    },
];

const coverage = [
    "African capital markets",
    "Macroeconomic analysis",
    "Global investment themes",
    "Quantitative perspectives",
];

export default async function Home() {
    // The hero photograph is a CSS background, which the browser finds late. Ask for it up front.
    preload("/images/capital-markets-at-dusk.webp", { as: "image", fetchPriority: "high" });

    // Falls back to the areas of coverage when nothing is published or the database cannot be reached.
    const latest = (await getPublishedArticles()).articles.slice(0, 3);

    return (
        <div className={styles.home}>
            <PromoBanner />

            <section className={styles.hero}>
                <div className={styles.heroTexture} aria-hidden="true" />
                <div className={styles.heroInner}>
                    <div className={styles.heroCopy}>
                        <h1>
                            Capital deserves
                            <br />
                            a <em>clearer</em> perspective.
                        </h1>

                        <p className={styles.heroLead}>
                            Research-led financial intelligence connecting African
                            markets with the global forces shaping investment and
                            economic opportunity.
                        </p>

                        <div className={styles.heroActions}>
                            <Link href="/investments" className={styles.primaryButton}>
                                Our investment approach
                                <span aria-hidden="true">→</span>
                            </Link>
                            <Link href="/research" className={styles.secondaryButton}>
                                Explore research
                            </Link>
                        </div>
                    </div>

                    <div className={styles.heroVisual} aria-label="Savanna Capitals brand mark">
                        <div className={styles.visualCore}>
                            <div className={styles.visualOrbit} />
                            <div className={styles.visualOrbitInner} />
                            <div className={styles.visualMonogram}>S<span>.</span></div>
                        </div>
                    </div>
                </div>
            </section>

            <section className={styles.introduction}>
                <div className={styles.introBg} aria-hidden="true">
                    <Image
                        src="/images/boardroom.webp"
                        alt=""
                        fill
                        sizes="100vw"
                        quality={85}
                        className={styles.introBgImage}
                    />
                    <div className={styles.introBgScrim} />
                </div>
                <div className={styles.introContent}>
                    <h2>Better decisions begin with better understanding.</h2>
                    <p>
                        Financial markets are shaped by more than price. They reflect
                        policy, institutions, capital flows and changing economic
                        conditions. Savanna brings these forces into focus through
                        independent research, thoughtful analysis and practical
                        financial education.
                    </p>
                    <Link href="/research" className={styles.textLink}>
                        Discover the Savanna perspective
                    </Link>
                </div>
            </section>

            <section className={styles.principles}>
                <div className={styles.sectionHeading}>
                    <h2>
                        Clarity in thought.
                        <br />
                        Discipline in action.
                    </h2>
                    <p>
                        A considered approach to financial markets starts with sound
                        research, intellectual discipline and an appreciation of risk.
                    </p>
                </div>

                <div className={styles.principleGrid}>
                    {principles.map((item) => (
                        <article className={`${styles.principle} ${styles.reveal}`} key={item.title}>
                            <h3>{item.title}</h3>
                            <p>{item.description}</p>
                            <span className={styles.cardRule} />
                        </article>
                    ))}
                </div>
            </section>

            <section className={styles.capabilities}>
                <div className={styles.capabilitiesHeader}>
                    <h2>
                        A connected view
                        <br />
                        of financial markets.
                    </h2>
                    <p>
                        Three complementary disciplines. One commitment to informed
                        thinking and a deeper understanding of capital.
                    </p>
                </div>

                <div className={styles.bento}>
                    {capabilities.map((item, i) => (
                        <article className={`${styles.bentoCard} ${styles.reveal} ${i === 0 ? styles.bentoFeature : ""}`} key={item.title}>
                            <h3>{item.title}</h3>
                            <p>{item.description}</p>
                            <Link href={item.href} className={styles.bentoLink}>
                                {item.link} <span aria-hidden="true">→</span>
                            </Link>
                        </article>
                    ))}
                </div>
            </section>

            {latest.length > 0 ? (
                <section className={styles.latest} aria-labelledby="latest-heading">
                    <div className={styles.latestHeader}>
                        <h2 id="latest-heading">Latest research</h2>
                        <Link href="/research" className={styles.textLink}>
                            All research
                        </Link>
                    </div>
                    <div className={styles.latestGrid}>
                        {latest.map((a) => (
                            <Link href={`/research/${encodeURIComponent(a.slug)}`} className={styles.latestCard} key={a.slug}>
                                <span className={styles.latestMeta}>
                                    {a.category} · {formatDate(a.publishedAt)}
                                </span>
                                <h3>{a.title}</h3>
                                {a.summary && <p>{a.summary}</p>}
                                <span className={styles.latestRead}>{a.readingMinutes} min read</span>
                            </Link>
                        ))}
                    </div>
                </section>
            ) : (
                <section className={styles.researchFeature}>
                    <div className={styles.researchFeatureCopy}>
                        <h2>
                            Look beyond
                            <br />
                            the headlines.
                        </h2>
                        <p>
                            Explore perspectives on African capital markets, monetary
                            policy, global macroeconomic developments and the structural
                            shifts influencing investment decisions.
                        </p>
                        <Link href="/research" className={styles.lightButton}>
                            Visit the research desk <span aria-hidden="true">→</span>
                        </Link>
                    </div>
                    <div className={styles.researchFeatureAside}>
                        <span className={styles.asideKicker}>Areas of coverage</span>
                        {coverage.map((item) => (
                            <div className={styles.coverageRow} key={item}>
                                <strong>{item}</strong>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            <section className={styles.tool} aria-labelledby="tool-heading">
                <div>
                    <h2 id="tool-heading">Know your risk before you trade.</h2>
                    <p>A free position size calculator and trading journal. Educational only, using your own numbers.</p>
                </div>
                <Link href="/tools/position-size" className={styles.primaryButton}>
                    Open the calculator <span aria-hidden="true">→</span>
                </Link>
            </section>

            <div className={styles.signup}>
                <NewsletterSignup />
            </div>

            <section className={styles.academyStrip}>
                <div>
                    <h2>
                        Build knowledge.
                        <br />
                        Strengthen judgement.
                    </h2>
                </div>
                <div className={styles.academyAction}>
                    <p>
                        Practical financial education for people who want to understand
                        markets, investment analysis, quantitative methods and risk.
                    </p>
                    <Link href="/academy" className={styles.primaryButton}>
                        Explore the Academy <span aria-hidden="true">→</span>
                    </Link>
                </div>
            </section>

            <section className={styles.investorCta}>
                <div className={styles.ctaInner}>
                    <h2>
                        A clearer view
                        <br />
                        starts here.
                    </h2>
                    <p>
                        For investor enquiries, institutional conversations and
                        questions about the Savanna platform, connect with our team.
                    </p>
                    <div className={styles.ctaActions}>
                        <Link href="/investments/investor-relations" className={styles.primaryButton}>
                            Investor relations <span aria-hidden="true">→</span>
                        </Link>
                        <Link href="/contact" className={styles.ctaTextLink}>
                            Contact Savanna
                        </Link>
                    </div>
                </div>
                <div className={styles.ctaMark} aria-hidden="true">S<span>.</span></div>
            </section>

            <div className={styles.disclaimer}>
                Savanna Capitals provides research, financial education and platform
                resources. Information on this website is general in nature and is
                not investment advice or an offer to invest. Any proposed investment
                products remain subject to applicable approvals and documentation.
            </div>
        </div>
    );
}
