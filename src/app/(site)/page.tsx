import type { Metadata } from "next";
import Link from "next/link";
import PromoBanner from "@/components/promotions/PromoBanner";
import { preload } from "react-dom";
import NewsletterSignup from "@/components/NewsletterSignup";
import styles from "./homepage.module.css";
import { getPublishedArticles } from "@/lib/research/data";
import { formatDate } from "@/lib/research/format";
import { getIndicators } from "@/lib/markets/data";
import { formatDay, formatValue } from "@/lib/markets/model";
import { TEAM } from "@/lib/team";
import { getPublicCourses } from "@/lib/academy/public";
import { formatPrice } from "@/lib/promotions/pricing";

export const revalidate = 60;

// Each page sets its own address, so none inherits the home page's by mistake.
export const metadata: Metadata = {
    title: { absolute: "Savanna Capitals | Investment research and trading academy, Nairobi" },
    description:
        "Independent investment research on African and global markets, free investing tools, and practical trading and financial markets courses at Savanna Academy. Based in Nairobi, Kenya.",
    alternates: { canonical: "/" },
    openGraph: { url: "/", type: "website", siteName: "Savanna Capitals", title: "Savanna Capitals | Investment research and trading academy, Nairobi" },
};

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
    // The hero picture is a CSS background, which the browser finds late. Ask for it up front.
    preload("/images/nairobi-hero.webp", { as: "image", fetchPriority: "high", media: "(min-width: 821px)" });
    preload("/images/nairobi-hero-sm.webp", { as: "image", fetchPriority: "high", media: "(max-width: 820px)" });

    // Both fall back quietly when there is nothing to show or the database cannot be reached.
    const [{ articles }, allRates, allCourses] = await Promise.all([getPublishedArticles(), getIndicators(), getPublicCourses()]);
    // Free courses first, then the rest in the order the catalogue gives them
    const courses = [...allCourses].sort((a, b) => Number(a.price > 0) - Number(b.price > 0)).slice(0, 3);
    const latest = articles.slice(0, 3);
    const rates = allRates.slice(0, 3);
    const founder = TEAM[0];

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
                            Independent research on Kenyan and African markets,
                            Kenya rates with their sources, free tools and practical
                            courses.
                        </p>

                        <div className={styles.heroActions}>
                            <Link href="/investments" className={styles.primaryButton}>
                                Explore investments
                                <span aria-hidden="true">→</span>
                            </Link>
                            <Link href="/academy" className={styles.secondaryButton}>
                                Explore the Academy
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

            {(rates.length > 0 || latest.length > 0) && (
                <section className={styles.live} aria-label="Latest from Savanna">
                    {rates.length > 0 && (
                        <div className={styles.liveRates}>
                            <h2>Kenya rates</h2>
                            <ul>
                                {rates.map((r) => (
                                    <li key={r.id}>
                                        <span className={styles.liveLabel}>{r.label}</span>
                                        <strong>{formatValue(r.value, r.unit)}</strong>
                                        <span className={styles.liveDate}>as of {formatDay(r.as_of)}</span>
                                    </li>
                                ))}
                            </ul>
                            <Link href="/markets" className={styles.textLink}>
                                All rates and sources
                            </Link>
                        </div>
                    )}
                    {latest[0] && (
                        <Link href={`/research/${encodeURIComponent(latest[0].slug)}`} className={styles.liveResearch}>
                            <span className={styles.latestMeta}>Latest research · {formatDate(latest[0].publishedAt)}</span>
                            <strong>{latest[0].title}</strong>
                            <span className={styles.latestRead}>{latest[0].readingMinutes} min read</span>
                        </Link>
                    )}
                </section>
            )}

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

            {courses.length > 0 && (
                <section className={styles.latest} aria-labelledby="courses-heading">
                    <div className={styles.latestHeader}>
                        <h2 id="courses-heading">Learn at your own pace.</h2>
                        <Link href="/academy" className={styles.textLink}>
                            All courses
                        </Link>
                    </div>
                    <div className={styles.latestGrid}>
                        {courses.map((c) => (
                            <Link href={`/academy/courses/${encodeURIComponent(c.slug)}`} className={styles.latestCard} key={c.id}>
                                <span className={styles.latestMeta}>
                                    {[c.level, c.durationHours ? `${c.durationHours} ${c.durationHours === 1 ? "hour" : "hours"}` : ""].filter(Boolean).join(" · ") || c.category}
                                </span>
                                <h3>{c.title}</h3>
                                {c.description && <p>{c.description}</p>}
                                <span className={`${styles.latestRead} ${styles.priceTag}`}>{c.price > 0 ? formatPrice(c.price, c.currency) : "Free"}</span>
                            </Link>
                        ))}
                    </div>
                </section>
            )}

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
                    <h2 id="tool-heading">Free tools for everyday investors.</h2>
                    <p>Work out what a rate really earns after tax and inflation, or size a trade by the loss you accept. Educational only, using your own numbers.</p>
                </div>
                <div className={styles.toolActions}>
                    <Link href="/tools/real-return" className={styles.primaryButton}>
                        Real return calculator <span aria-hidden="true">→</span>
                    </Link>
                    <Link href="/tools/position-size" className={styles.textLink}>
                        Position size calculator
                    </Link>
                </div>
            </section>

            <section className={styles.about} aria-labelledby="about-heading">
                <h2 id="about-heading">Based in Nairobi, Kenya.</h2>
                <p>Founded by {founder.name}, {founder.role}.</p>
                <Link href="/about" className={styles.textLink}>About us and our editorial standards</Link>
                <Link href="/faq" className={styles.textLink}>Frequently asked questions</Link>
            </section>

            <div className={styles.signup}>
                <NewsletterSignup />
            </div>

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
