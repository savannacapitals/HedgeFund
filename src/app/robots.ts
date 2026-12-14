import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/seo/site";

// Public pages are open to search engines and AI assistants. Admin tools and the API are blocked outright.
// Member and sign-in pages are NOT blocked here on purpose: they carry a "noindex" tag, and a crawler can only
// obey that tag if it is allowed to read the page. Blocking them here would let their addresses linger in results.
export default function robots(): MetadataRoute.Robots {
    const origin = siteOrigin();
    return {
        rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/auth/"] }],
        sitemap: `${origin}/sitemap.xml`,
        host: origin,
    };
}
