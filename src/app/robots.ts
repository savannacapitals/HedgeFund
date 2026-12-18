import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { siteOrigin } from "@/lib/seo/site";
import { investOrigin, isInvestHostName } from "@/lib/seo/host";

// Public pages are open to search engines and AI assistants. Admin tools and the API are blocked outright.
// Member and sign-in pages are NOT blocked here on purpose: they carry a "noindex" tag, and a crawler can only
// obey that tag if it is allowed to read the page. Blocking them here would let their addresses linger in results.
export default async function robots(): Promise<MetadataRoute.Robots> {
    const invest = isInvestHostName((await headers()).get("host"));
    const origin = invest ? investOrigin() : siteOrigin();
    return {
        rules: [{ userAgent: "*", allow: "/", disallow: invest ? ["/api/", "/auth/"] : ["/admin", "/api/", "/auth/"] }],
        sitemap: `${origin}/sitemap.xml`,
        host: origin,
    };
}
