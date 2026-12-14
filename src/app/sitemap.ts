import type { MetadataRoute } from "next";
import { getPublishedArticles } from "@/lib/research/data";
import { siteOrigin } from "@/lib/seo/site";

const PAGES = [
    "/",
    "/research",
    "/academy",
    "/pricing",
    "/contact",
    "/investments",
    "/investments/approach",
    "/investments/strategies",
    "/investments/risk",
    "/investments/fee-calculator",
    "/tools/position-size",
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
    const { articles } = await getPublishedArticles();
    return [
        ...PAGES.map((path) => ({ url: `${origin}${path === "/" ? "" : path}` })),
        ...articles.map((a) => ({
            url: `${origin}/research/${a.slug}`,
            lastModified: a.publishedAt ? new Date(a.publishedAt) : undefined,
        })),
    ];
}
