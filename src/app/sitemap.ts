import type { MetadataRoute } from "next";
import { getPublishedArticles } from "@/lib/research/data";
import { getPublicCourses } from "@/lib/academy/public";
import { STRATEGIES } from "@/lib/investments/content";
import { GUIDES } from "@/lib/guides/content";
import { siteOrigin } from "@/lib/seo/site";

const PAGES = [
    "/",
    "/research",
    "/markets",
    "/guides",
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
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const origin = siteOrigin();
    const [{ articles }, courses] = await Promise.all([getPublishedArticles(), getPublicCourses()]);
    return [
        ...PAGES.map((path) => ({
            url: `${origin}${path === "/" ? "" : path}`,
            changeFrequency: path === "/" || path === "/research" ? ("daily" as const) : path.startsWith("/legal") ? ("yearly" as const) : ("monthly" as const),
            priority: path === "/" ? 1 : ["/research", "/academy", "/investments"].includes(path) ? 0.9 : path.startsWith("/legal") ? 0.3 : 0.7,
        })),
        ...courses.map((c) => ({ url: `${origin}/academy/courses/${c.slug}`, changeFrequency: "monthly" as const, priority: 0.8 })),
        ...STRATEGIES.map((st) => ({ url: `${origin}/investments/strategies/${st.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
        ...GUIDES.map((g) => ({ url: `${origin}/guides/${g.slug}`, lastModified: new Date(g.published), changeFrequency: "monthly" as const, priority: 0.8 })),
        ...articles.map((a) => ({
            url: `${origin}/research/${a.slug}`,
            lastModified: a.publishedAt ? new Date(a.publishedAt) : undefined,
            changeFrequency: "monthly" as const,
            priority: 0.8,
        })),
    ];
}
