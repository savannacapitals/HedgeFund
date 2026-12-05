import { DISPLAY_MEMBERSHIP, freePlatformLimit } from "@/lib/ai/config";
import PromoBanner from "@/components/promotions/PromoBanner";

export const revalidate = 60;

const ArrowUpRight = () => (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
        <path d="M5 15 15 5M6 5h9v9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const ArrowRight = () => (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
        <path d="M3.5 10h13m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const focusAreas = [
    { no: "01", title: "African markets", body: "Understanding the institutions, industries and capital flows shaping the continent." },
    { no: "02", title: "Global macro", body: "Connecting monetary policy, rates, currencies and the global economic cycle." },
    { no: "03", title: "Investment research", body: "Looking beyond headlines through structured analysis and evidence." },
    { no: "04", title: "Financial education", body: "Building the knowledge and judgement required to navigate complex markets." },
];

export default function Home() {
    const freeCount = freePlatformLimit();

    return (
        <div className="institutional-home">
            <PromoBanner />

            <section className="institutional-hero">
                <div className="institutional-hero-grid" aria-hidden="true" />
                <div className="institutional-hero-inner">
                    <div className="institutional-hero-copy">
                        <div className="institutional-eyebrow"><span /> SAVANNA CAPITALS <i> / </i> INVESTMENT PERSPECTIVES</div>
                        <h1>Capital moves.<br /><em>Perspective</em> matters.</h1>
                        <p className="institutional-lede">
                            Independent financial intelligence, investment research and professional education — connecting African opportunity with the global markets.
                        </p>
                        <div className="institutional-actions">
                            <a href="/research" className="institutional-button institutional-button-gold">Explore our research <ArrowUpRight /></a>
                            <a href="/academy" className="institutional-button institutional-button-outline">Discover the Academy <ArrowRight /></a>
                        </div>
                        <div className="institutional-note">DISCIPLINED THINKING <b>·</b> LONG-TERM PERSPECTIVE <b>·</b> GLOBAL CONTEXT</div>
                    </div>

                    <div className="institutional-hero-art" aria-label="Abstract illustration representing global markets and capital flows">
                        <div className="globe-orbit orbit-outer" />
                        <div className="globe-orbit orbit-middle" />
                        <div className="globe-orbit orbit-inner" />
                        <div className="globe-core">
                            <div className="globe-latitude lat-one" />
                            <div className="globe-latitude lat-two" />
                            <div className="globe-longitude long-one" />
                            <div className="globe-longitude long-two" />
                            <span className="globe-mark">S</span>
                        </div>
                        <span className="orbit-caption caption-top">AFRICA</span>
                        <span className="orbit-caption caption-right">GLOBAL MARKETS</span>
                        <span className="orbit-caption caption-bottom">CAPITAL &amp; IDEAS</span>
                        <span className="orbit-point point-one" />
                        <span className="orbit-point point-two" />
                        <span className="orbit-point point-three" />
                    </div>
                </div>
                <div className="institutional-hero-bottom">
                    <span>NAIROBI <b>—</b> GLOBAL OUTLOOK</span>
                    <span>RESEARCH-LED <b>·</b> EVIDENCE-DRIVEN</span>
                </div>
            </section>

            <section className="institutional-intro section-shell">
                <div className="institutional-intro-label">01 <span>/</span> OUR PERSPECTIVE</div>
                <div className="institutional-intro-content">
                    <h2>Understanding the forces behind <em>value.</em></h2>
                    <p>Markets reward clear thinking. We bring together economic context, market research and practical financial learning to help investors and ambitious professionals make sense of an increasingly connected world.</p>
                    <a href="/research" className="institutional-text-link">The Savanna perspective <ArrowUpRight /></a>
                </div>
            </section>

            <section className="institutional-focus">
                <div className="section-shell">
                    <div className="institutional-section-heading">
                        <div>
                            <div className="institutional-eyebrow"><span /> AREAS OF FOCUS</div>
                            <h2>A broader view.<br /><em>A sharper lens.</em></h2>
                        </div>
                        <p>From African capital markets to global macroeconomic themes, explore the ideas and disciplines that inform our work.</p>
                    </div>
                    <div className="institutional-focus-grid">
                        {focusAreas.map((item) => (
                            <a className="institutional-focus-card" href={item.no === "04" ? "/academy" : "/research"} key={item.no}>
                                <div className="institutional-card-top"><span>{item.no}</span><ArrowUpRight /></div>
                                <h3>{item.title}</h3>
                                <p>{item.body}</p>
                                <span className="institutional-card-rule" />
                            </a>
                        ))}
                    </div>
                </div>
            </section>

            <section className="institutional-research section-shell">
                <div className="institutional-research-panel">
                    <div className="institutional-research-copy">
                        <div className="institutional-eyebrow"><span /> RESEARCH &amp; MARKET INTELLIGENCE</div>
                        <h2>Look past the noise.<br /><em>Understand the signal.</em></h2>
                        <p>Explore independent perspectives on the data, policy decisions and structural shifts shaping markets across Africa and around the world.</p>
                        <a href="/research" className="institutional-button institutional-button-gold">View research <ArrowUpRight /></a>
                    </div>
                    <div className="research-index" aria-hidden="true">
                        <div className="research-index-head"><span>RESEARCH THEMES</span><span>SC / 01—04</span></div>
                        {[
                            ["01", "African capital markets"],
                            ["02", "Macroeconomic analysis"],
                            ["03", "Global investment themes"],
                            ["04", "Quantitative perspectives"],
                        ].map(([n, label]) => (
                            <div className="research-index-row" key={n}><span>{n}</span><strong>{label}</strong><ArrowUpRight /></div>
                        ))}
                        <div className="research-index-foot">AFRICA IN FOCUS. THE WORLD IN VIEW.</div>
                    </div>
                </div>
            </section>

            <section className="institutional-academy">
                <div className="section-shell institutional-academy-inner">
                    <div>
                        <div className="institutional-eyebrow"><span /> SAVANNA ACADEMY</div>
                        <h2>Knowledge is a<br /><em>lasting advantage.</em></h2>
                        <p>Structured learning for people who want to understand financial markets, investment analysis, quantitative methods and risk.</p>
                        <a href="/academy" className="institutional-button institutional-button-outline">Explore the Academy <ArrowUpRight /></a>
                    </div>
                    <div className="academy-seal" aria-hidden="true">
                        <div className="academy-seal-ring"><span>LEARN</span><strong>SC</strong><span>INVESTIGATE</span></div>
                        <small>THOUGHT. DISCIPLINE. PROGRESS.</small>
                    </div>
                </div>
            </section>

            <section className="institutional-platform section-shell">
                <div className="institutional-platform-top">
                    <div>
                        <div className="institutional-eyebrow"><span /> BEYOND THE MARKETS</div>
                        <h2>One platform.<br /><em>Connected opportunities.</em></h2>
                    </div>
                    <p>Explore the wider Savanna ecosystem, from professional learning to carefully researched digital work opportunities.</p>
                </div>
                <div className="institutional-platform-grid">
                    <a href="/academy"><span>01 / LEARNING</span><strong>Savanna Academy</strong><p>Build practical financial knowledge and market fluency.</p><ArrowUpRight /></a>
                    <a href="/ai-opportunities"><span>02 / DIGITAL WORK</span><strong>AI Opportunities</strong><p>Research, eligibility checks and guides for online AI work.</p><ArrowUpRight /></a>
                    <a href="/pricing"><span>03 / MEMBERSHIP</span><strong>Access &amp; membership</strong><p>Understand available plans, features and platform access.</p><ArrowUpRight /></a>
                </div>
                <p className="institutional-platform-foot">{freeCount} AI opportunity platform{freeCount === 1 ? "" : "s"} currently available free. Full directory and guides {DISPLAY_MEMBERSHIP} for 30 days.</p>
            </section>

            <section className="institutional-closing">
                <div className="section-shell institutional-closing-inner">
                    <div className="institutional-eyebrow"><span /> THE LONG VIEW</div>
                    <h2>Think clearly.<br /><em>See opportunity differently.</em></h2>
                    <p>Start with research. Build your understanding. Stay curious about what comes next.</p>
                    <a href="/research" className="institutional-button institutional-button-gold">Explore Savanna <ArrowUpRight /></a>
                </div>
            </section>
        </div>
    );
}
