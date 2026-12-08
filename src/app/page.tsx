import Link from "next/link";
import PromoBanner from "@/components/promotions/PromoBanner";
import styles from "./homepage.module.css";

export const revalidate = 60;

const principles = [
    {
        number: "01",
        title: "Research before conviction",
        description:
            "We begin with evidence: economic fundamentals, market structure, valuation and the forces shaping capital allocation.",
    },
    {
        number: "02",
        title: "A long-term perspective",
        description:
            "We look beyond short-term market noise to understand structural change, risk and the conditions that create durable value.",
    },
    {
        number: "03",
        title: "Local insight. Global context.",
        description:
            "We connect African markets with global macroeconomic developments, capital flows and investment themes.",
    },
];

const capabilities = [
    {
        number: "01",
        eyebrow: "INVESTMENT PERSPECTIVES",
        title: "Investment research",
        description:
            "Independent analysis of markets, asset classes and investment themes, grounded in evidence and disciplined thinking.",
        href: "/investments",
        link: "Explore our approach",
    },
    {
        number: "02",
        eyebrow: "MARKET INTELLIGENCE",
        title: "Research & analysis",
        description:
            "Clear perspectives on African capital markets, global macroeconomics, policy and the forces moving financial assets.",
        href: "/research",
        link: "Read our research",
    },
    {
        number: "03",
        eyebrow: "PROFESSIONAL DEVELOPMENT",
        title: "Savanna Academy",
        description:
            "Structured financial education designed to strengthen market understanding, analytical ability and investment judgement.",
        href: "/academy",
        link: "Explore the Academy",
    },
];

export default function Home() {
    return (
        <div className={styles.home}>
            <PromoBanner />

            <section className={styles.hero}>
                <div className={styles.heroTexture} aria-hidden="true" />
                <div className={styles.heroInner}>
                    <div className={styles.heroCopy}>
                        <div className={styles.eyebrow}>
                            <span className={styles.eyebrowLine} />
                            SAVANNA CAPITALS
                            <span className={styles.eyebrowDivider}>/</span>
                            INDEPENDENT PERSPECTIVE
                        </div>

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
                                <span aria-hidden="true">↗</span>
                            </Link>
                            <Link href="/research" className={styles.secondaryButton}>
                                Explore research
                                <span aria-hidden="true">→</span>
                            </Link>
                        </div>

                        <div className={styles.heroFootnote}>
                            NAIROBI <span>·</span> AFRICA <span>·</span> GLOBAL MARKETS
                        </div>
                    </div>

                    <div className={styles.heroVisual} aria-label="Savanna Capitals editorial market perspective graphic">
                        <div className={styles.visualTopline}>
                            <span>MARKET PERSPECTIVE</span>
                            <span>SC / 001</span>
                        </div>
                        <div className={styles.visualCore}>
                            <div className={styles.visualOrbit} />
                            <div className={styles.visualOrbitInner} />
                            <div className={styles.visualMonogram}>S<span>.</span></div>
                            <div className={styles.visualAxis} />
                            <span className={styles.visualLabelNorth}>AFRICA</span>
                            <span className={styles.visualLabelEast}>GLOBAL</span>
                            <span className={styles.visualLabelSouth}>CAPITAL &amp; IDEAS</span>
                        </div>
                        <div className={styles.visualBottom}>
                            <span>INDEPENDENT THINKING</span>
                            <span>LONG-TERM VIEW</span>
                        </div>
                    </div>
                </div>

                <div className={styles.heroBaseline}>
                    <span>DISCIPLINED THINKING</span>
                    <span className={styles.baselineDot} />
                    <span>RESEARCH-LED</span>
                    <span className={styles.baselineDot} />
                    <span>GLOBALLY INFORMED</span>
                </div>
            </section>

            <section className={styles.introduction}>
                <div className={styles.sectionIndex}>
                    <span>01</span>
                    <span className={styles.indexRule} />
                    OUR PERSPECTIVE
                </div>
                <div className={styles.introContent}>
                    <h2>
                        Better decisions begin with
                        <em> better understanding.</em>
                    </h2>
                    <p>
                        Financial markets are shaped by more than price. They reflect
                        policy, institutions, capital flows and changing economic
                        conditions. Savanna brings these forces into focus through
                        independent research, thoughtful analysis and practical
                        financial education.
                    </p>
                    <Link href="/research" className={styles.textLink}>
                        Discover the Savanna perspective <span aria-hidden="true">↗</span>
                    </Link>
                </div>
            </section>

            <section className={styles.principles}>
                <div className={styles.sectionHeading}>
                    <div>
                        <div className={styles.eyebrow}>
                            <span className={styles.eyebrowLine} />
                            OUR PHILOSOPHY
                        </div>
                        <h2>
                            Clarity in thought.
                            <br />
                            <em>Discipline in action.</em>
                        </h2>
                    </div>
                    <p>
                        A considered approach to financial markets starts with sound
                        research, intellectual discipline and an appreciation of risk.
                    </p>
                </div>

                <div className={styles.principleGrid}>
                    {principles.map((item) => (
                        <article className={styles.principle} key={item.number}>
                            <span className={styles.cardNumber}>{item.number}</span>
                            <h3>{item.title}</h3>
                            <p>{item.description}</p>
                            <span className={styles.cardRule} />
                        </article>
                    ))}
                </div>
            </section>

            <section className={styles.capabilities}>
                <div className={styles.capabilitiesHeader}>
                    <div>
                        <div className={styles.eyebrow}>
                            <span className={styles.eyebrowLine} />
                            OUR WORK
                        </div>
                        <h2>
                            A connected view
                            <br />
                            <em>of financial markets.</em>
                        </h2>
                    </div>
                    <p>
                        Three complementary disciplines. One commitment to informed
                        thinking and a deeper understanding of capital.
                    </p>
                </div>

                <div className={styles.capabilityList}>
                    {capabilities.map((item) => (
                        <article className={styles.capability} key={item.number}>
                            <span className={styles.capabilityNumber}>{item.number}</span>
                            <div className={styles.capabilityMain}>
                                <span className={styles.capabilityEyebrow}>{item.eyebrow}</span>
                                <h3>{item.title}</h3>
                            </div>
                            <p>{item.description}</p>
                            <Link href={item.href} className={styles.capabilityLink} aria-label={`${item.link}: ${item.title}`}>
                                <span aria-hidden="true">↗</span>
                            </Link>
                        </article>
                    ))}
                </div>
            </section>

            <section className={styles.researchFeature}>
                <div className={styles.researchFeatureCopy}>
                    <div className={styles.eyebrow}>
                        <span className={styles.eyebrowLine} />
                        THE RESEARCH DESK
                    </div>
                    <h2>
                        Look beyond
                        <br />
                        the <em>headlines.</em>
                    </h2>
                    <p>
                        Explore perspectives on African capital markets, monetary
                        policy, global macroeconomic developments and the structural
                        shifts influencing investment decisions.
                    </p>
                    <Link href="/research" className={styles.lightButton}>
                        Visit the research desk <span aria-hidden="true">↗</span>
                    </Link>
                </div>
                <div className={styles.researchFeatureAside}>
                    <span className={styles.asideKicker}>AREAS OF COVERAGE</span>
                    <div className={styles.coverageRow}>
                        <span>01</span><strong>African capital markets</strong>
                    </div>
                    <div className={styles.coverageRow}>
                        <span>02</span><strong>Macroeconomic analysis</strong>
                    </div>
                    <div className={styles.coverageRow}>
                        <span>03</span><strong>Global investment themes</strong>
                    </div>
                    <div className={styles.coverageRow}>
                        <span>04</span><strong>Quantitative perspectives</strong>
                    </div>
                    <span className={styles.asideFoot}>AFRICA IN FOCUS. THE WORLD IN VIEW.</span>
                </div>
            </section>

            <section className={styles.academyStrip}>
                <div>
                    <div className={styles.eyebrow}>
                        <span className={styles.eyebrowLine} />
                        SAVANNA ACADEMY
                    </div>
                    <h2>
                        Build knowledge.
                        <br />
                        <em>Strengthen judgement.</em>
                    </h2>
                </div>
                <div className={styles.academyAction}>
                    <p>
                        Practical financial education for people who want to understand
                        markets, investment analysis, quantitative methods and risk.
                    </p>
                    <Link href="/academy" className={styles.primaryButton}>
                        Explore the Academy <span aria-hidden="true">↗</span>
                    </Link>
                </div>
            </section>

            <section className={styles.investorCta}>
                <div className={styles.ctaInner}>
                    <div className={styles.eyebrow}>
                        <span className={styles.eyebrowLine} />
                        START A CONVERSATION
                    </div>
                    <h2>
                        A clearer view
                        <br />
                        starts <em>here.</em>
                    </h2>
                    <p>
                        For investor enquiries, institutional conversations and
                        questions about the Savanna platform, connect with our team.
                    </p>
                    <div className={styles.ctaActions}>
                        <Link href="/investments/investor-relations" className={styles.primaryButton}>
                            Investor relations <span aria-hidden="true">↗</span>
                        </Link>
                        <Link href="/contact" className={styles.ctaTextLink}>
                            Contact Savanna <span aria-hidden="true">→</span>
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
