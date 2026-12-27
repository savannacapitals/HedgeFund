import { IR_PUBLIC } from "@/lib/investments/ir/documents";
import type { MetadataRoute } from "next";
import { getPublishedArticles } from "@/lib/research/data";
import { getPublicCourses } from "@/lib/academy/public";
import { STRATEGIES } from "@/lib/investments/content";
import { TEAM } from "@/lib/team";
import { GUIDES } from "@/lib/guides/content";
import { headers } from "next/headers";
import { siteOrigin } from "@/lib/seo/site";
import { investOrigin, investRedirectsEnabled, isInvestHostName } from "@/lib/seo/host";

const INVEST_PAGES = ["/", "/approach", "/strategies", "/risk", "/fee-calculator", "/investor-relations"];

const PAGES = [
    "/",
    "/research",
    "/markets",
    "/guides",
    "/start",
    "/academy",
    "/pricing",
    "/about",
    "/training",
    "/faq",
    "/contact",
    "/investments",
    "/investments/approach",
    "/investments/strategies",
    "/investments/risk",
    "/investments/fee-calculator",
    "/tools/position-size",
    "/tools/real-return",
    "/academy/tutoring",
    "/legal/terms",
    "/legal/privacy",
    "/legal/cookies",
    "/legal/refunds",
    "/legal/disclaimer",
    "/investments/investor-relations",
    ...IR_PUBLIC.map((d) => `/investments/investor-relations/${d.slug}`),
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    // The investments site lists only its own pages, on its own address.
    if (isInvestHostName((await headers()).get("host"))) {
        const base = investOrigin();
        return [
            ...INVEST_PAGES.map((path) => ({ url: `${base}${path === "/" ? "" : path}`, changeFrequency: "monthly" as const, priority: path === "/" ? 1 : 0.8 })),
            ...STRATEGIES.map((st) => ({ url: `${base}/strategies/${st.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
        ];
    }
    const origin = siteOrigin();
    // Once the subdomain is live, the main site stops listing the investment pages (they now redirect there).
    const moved = investRedirectsEnabled();
    const [{ articles }, courses] = await Promise.all([getPublishedArticles(), getPublicCourses()]);
    return [
        ...PAGES.filter((path) => !(moved && path.startsWith("/investments"))).map((path) => ({
            url: `${origin}${path === "/" ? "" : path}`,
            changeFrequency: path === "/" || path === "/research" ? ("daily" as const) : path.startsWith("/legal") ? ("yearly" as const) : ("monthly" as const),
            priority: path === "/" ? 1 : ["/research", "/academy", "/investments"].includes(path) ? 0.9 : path.startsWith("/legal") ? 0.3 : 0.7,
        })),
        ...courses.map((c) => ({ url: `${origin}/academy/courses/${c.slug}`, changeFrequency: "monthly" as const, priority: 0.8 })),
        ...(moved ? [] : STRATEGIES).map((st) => ({ url: `${origin}/investments/strategies/${st.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
        ...TEAM.map((m) => ({ url: `${origin}/team/${m.slug}`, changeFrequency: "monthly" as const, priority: 0.5 })),
        ...GUIDES.map((g) => ({ url: `${origin}/guides/${g.slug}`, lastModified: new Date(g.updated ?? g.published), changeFrequency: "monthly" as const, priority: 0.8 })),
        ...articles.map((a) => ({
            url: `${origin}/research/${a.slug}`,
            lastModified: a.publishedAt ? new Date(a.publishedAt) : undefined,
            changeFrequency: "monthly" as const,
            priority: 0.8,
        })),
    ];
}
